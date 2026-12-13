/* Private stats page: reads window.STATS (put in the page by netlify/functions/stats.mjs) and draws it.
   No cookies, nothing personal: only the day and time, where a visit came from, the campaign and the page. */
(async () => {
  const D = window.STATS, root = document.getElementById("st");
  if (!D || !root) return;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NAMES = Object.assign({ chatgpt: "ChatGPT" }, D.names || {});
  const sname = (s) => NAMES[s] || s;
  const GROUP = (s) => /^(instagram|ig-)/.test(s) ? "Instagram" : /^tiktok/.test(s) ? "TikTok" : /^(google|other-search)$/.test(s) ? "Search engines"
    : /^(ai|chatgpt)$/.test(s) ? "AI assistants" : s === "direct" ? "Direct" : "Other sites";
  const fmtN = (n) => n.toLocaleString("en-GB");
  const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], WDL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const dshort = (d) => d.slice(8, 10) + "." + d.slice(5, 7);
  const dlong = (d) => WD[(new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7] + " " + dshort(d);
  const cap = (w) => w.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  /* titles and pictures come from the site itself */
  let arch = [];
  try { arch = await (await fetch("assets/archive.json", { cache: "force-cache" })).json(); } catch (e) {}
  const byRoute = {}; arch.forEach((a) => { byRoute[a.route] = a; });
  const kinds = { archive: "Article", designers: "Designer", photographers: "Photographer", runways: "Runway", available: "Available" };
  const page = (p) => {
    const a = byRoute[p];
    if (a) return { title: a.title.replace(/^\*\s*/, ""), kind: kinds[p.split("/")[1]] || "Article", img: a.imgs && a.imgs[0] && (a.imgs[0].t || a.imgs[0].src) };
    if (p === "/") return { title: "Home", kind: "Page" };
    const parts = p.split("/").filter(Boolean);
    if (parts.length === 1) return { title: cap(parts[0]), kind: "Page" };
    return { title: parts.slice(1).map(cap).join(" — "), kind: kinds[parts[0]] || cap(parts[0]) };
  };

  /* totals */
  const days = D.perDay, A = days.reduce((s, d) => s + d.a, 0), V = days.reduce((s, d) => s + d.v, 0);
  const tdy = days[days.length - 1] || { a: 0, v: 0 }, yst = days[days.length - 2] || { a: 0 };
  const delta = (now, before) => before ? Math.round((now - before) * 100 / before) : null;
  const dA = D.prev ? delta(A, D.prev.a) : null, dV = D.prev ? delta(V, D.prev.v) : null;
  const srcs = Object.entries(D.sources).sort((a, b) => b[1] - a[1]);
  const groups = {}; srcs.forEach(([s, n]) => { groups[GROUP(s)] = (groups[GROUP(s)] || 0) + n; });
  const gList = Object.entries(groups).sort((a, b) => b[1] - a[1]);
  const pages = Object.entries(D.pages).map(([p, v]) => ({ p, ...v, ...page(p) }));
  const reads = pages.filter((x) => x.p !== "/" && x.kind !== "Page").sort((a, b) => b.v - a.v);
  const camps = Object.entries(D.campaigns).map(([k, n]) => { const [c, s] = k.split("|"); return { k, c, s, n }; }).sort((a, b) => b.n - a.n);
  /* best moment: blocks of three hours (00–03, 03–06 …), and only once there are enough visits to mean something */
  const heatTot = D.heat.flat().reduce((s, n) => s + n, 0);
  let best = null;
  D.heat.forEach((row, w) => { for (let h = 0; h < 24; h += 3) { const n = row[h] + row[h + 1] + row[h + 2]; if (!best || n > best.n) best = { w, h, n }; } });
  if (!best || heatTot < 60 || best.n < 6) best = null;
  const hh = (h) => String(h % 24).padStart(2, "0") + ":00";
  const wTot = D.heat.map((r) => r.reduce((s, n) => s + n, 0)), bestDay = wTot.indexOf(Math.max(...wTot));

  /* the sentence: what happened, in words */
  const period = D.days === 7 ? "week" : D.days === 30 ? "30 days" : D.days === 90 ? "three months" : "year";
  let lede = A ? `In the last ${period}, <b>${fmtN(A)}</b> visits came to the site from outside` : `No visits from outside in the last ${period} yet`;
  if (A && dA !== null) lede += dA >= 0 ? `, ${dA}% more than the ${period} before` : `, ${-dA}% fewer than the ${period} before`;
  if (A) lede += ".";
  if (gList.length) lede += ` Most came from <b>${esc(gList[0][0])}</b>${srcs[0] && GROUP(srcs[0][0]) === gList[0][0] && srcs[0][0] !== gList[0][0].toLowerCase() ? " (" + esc(sname(srcs[0][0]).replace(/^Instagram · |^TikTok · /, "")) + ")" : ""}`;
  if (reads[0]) lede += `, and the most read page was <b>${esc(reads[0].title)}</b>.`;
  else if (gList.length) lede += ".";
  if (best) lede += ` People come most on ${WDL[best.w]}s between ${hh(best.h)} and ${hh(best.h + 3)}.`;

  const range = [7, 30, 90, 365].map((n) => `<a href="?days=${n}"${n === D.days ? ' aria-current="page"' : ""}>${n === 365 ? "1 year" : n + " days"}</a>`).join("");
  const now = new Date(D.now).toLocaleTimeString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  const kd = (d) => d === null ? "" : `<span class="d${d < 0 ? " dn" : ""}">${d >= 0 ? "↑" : "↓"} ${Math.abs(d)}% vs the ${period} before</span>`;

  /* day by day */
  const maxV = Math.max(1, ...days.map((d) => d.v));
  const many = days.length > 45;
  const cols = days.map((d, i) => {
    const cn = Object.keys(d.c).length;
    return `<div class="col" data-i="${i}"><i style="height:${d.v * 100 / maxV}%;transition-delay:${i * (many ? 3 : 14)}ms"></i><b style="height:${d.a * 100 / maxV}%;transition-delay:${120 + i * (many ? 3 : 14)}ms"></b>${cn ? `<span class="mk" style="bottom:calc(${d.v * 100 / maxV}% + 6px)">*</span>` : ""}</div>`;
  }).join("");
  const tick = (i) => days[i] ? dshort(days[i].d) : "";
  const axis = [0, Math.floor(days.length / 4), Math.floor(days.length / 2), Math.floor(days.length * 3 / 4), days.length - 1].map(tick).map((t) => `<span>${t}</span>`).join("");

  /* where from, grouped */
  const maxS = Math.max(1, ...srcs.map((s) => s[1]));
  const bars = gList.map(([g, gn]) => {
    const inside = srcs.filter(([s]) => GROUP(s) === g);
    return `<li class="grp">${esc(g)} · ${fmtN(gn)} <em>${Math.round(gn * 100 / Math.max(1, A))}%</em></li>` + inside.map(([s, n]) =>
      `<li><div class="row"><span>${esc(sname(s))}</span><span>${fmtN(n)}<em>${Math.round(n * 100 / Math.max(1, A))}%</em></span></div><div class="bar"><b data-w="${n * 100 / maxS}"></b></div></li>`).join("");
  }).join("") || '<li class="empty">Nothing yet.</li>';

  /* when */
  const maxH = Math.max(1, ...D.heat.flat());
  let heat = '<span></span>' + Array.from({ length: 24 }, (_, h) => `<span class="h">${h}</span>`).join("");
  D.heat.forEach((row, w) => {
    heat += `<span class="w">${WD[w]}</span>` + row.map((n, h) => `<span class="c${n ? "" : " z"}${best && best.w === w && h >= best.h && h < best.h + 3 ? " best" : ""}" data-o="${n ? (0.12 + 0.88 * n / maxH).toFixed(2) : 1}" style="transition-delay:${(w * 24 + h) * 4}ms" title="${WDL[w]} ${String(h).padStart(2, "0")}:00 — ${n}"></span>`).join("");
  });
  const callout = best ? `<div class="callout"><b>Best moment: ${WDL[best.w]}, ${hh(best.h)}–${hh(best.h + 3)}.</b><br>The busiest day overall is ${WDL[bestDay]}. Posts and stories that go out shortly before these hours meet the most people.</div>`
    : `<div class="callout">Not enough visits yet to name a best moment (${heatTot} so far). Try 30 or 90 days, or come back next week.</div>`;

  /* what they read */
  const maxR = Math.max(1, ...reads.slice(0, 8).map((r) => r.v));
  const cards = reads.slice(0, 8).map((r, i) => `<a class="card" href="${esc(r.p)}" style="transition-delay:${i * 70}ms"><div class="ph">${r.img ? `<img src="${esc(r.img)}" alt="" loading="lazy">` : ""}<span class="rk">${String(i + 1).padStart(2, "0")}</span>${r.img ? "" : `<span class="nm">${esc(r.kind)}</span>`}</div><h3>${esc(r.title)}</h3><div class="v">${fmtN(r.v)} views · ${fmtN(r.e)} opened it first</div><div class="bar"><b data-w="${r.v * 100 / maxR}"></b></div></a>`).join("") || '<p class="empty">Nothing yet.</p>';

  /* stories, posts, bio */
  const spark = (k) => {
    const pts = days.map((d) => d.c[k] || 0), m = Math.max(1, ...pts), n = pts.length;
    return `<svg viewBox="0 0 140 28" preserveAspectRatio="none"><path d="${pts.map((v, i) => (i ? "L" : "M") + (n > 1 ? i * 140 / (n - 1) : 70).toFixed(1) + " " + (27 - v * 25 / m).toFixed(1)).join(" ")}"/></svg>`;
  };
  const campList = camps.map((c) => {
    const first = days.find((d) => d.c[c.k]);
    return `<div class="camp"><span class="t">${esc(c.c ? "* " + c.c : sname(c.s))}</span><span class="s">${esc(sname(c.s))}${first ? " · from " + dshort(first.d) : ""}</span>${spark(c.k)}<span class="n">${fmtN(c.n)}</span></div>`;
  }).join("") || '<p class="empty">No links with a campaign yet. Story links like archivecoulture.com/request?utm_source=ig-story&amp;utm_campaign=request show up here.</p>';

  const table = pages.sort((a, b) => b.v - a.v).map((x) => {
    const top = Object.entries(x.s).sort((a, b) => b[1] - a[1])[0];
    return `<tr><td><a href="${esc(x.p)}">${esc(x.title)}</a><small>${esc(x.p)}</small></td><td class="n">${fmtN(x.v)}</td><td class="n">${fmtN(x.e)}</td><td class="n">${top ? esc(sname(top[0])) : '<span class="mut">inside the site</span>'}</td></tr>`;
  }).join("") || '<tr><td colspan="4" class="empty">Nothing yet.</td></tr>';

  root.innerHTML = `
<header class="top"><h1>* Stats <span>— Archive Coulture</span></h1><nav class="range" aria-label="Period">${range}</nav><span class="upd up mut"><i class="dot"></i>Updated ${now}</span></header>
<p class="lede">${lede}</p>
<div class="kpis">
 <div class="kpi"><span class="n" data-n="${A}">0</span><span class="l up mut">Visits from outside</span>${kd(dA)}</div>
 <div class="kpi"><span class="n" data-n="${V}">0</span><span class="l up mut">Pages viewed</span>${kd(dV)}</div>
 <div class="kpi"><span class="n" data-n="${A ? (V / A).toFixed(1) : 0}" data-dec="1">0</span><span class="l up mut">Pages per visit</span></div>
 <div class="kpi"><span class="n" data-n="${tdy.a}">0</span><span class="l up mut">Today</span><span class="d dn">yesterday ${fmtN(yst.a)}</span></div>
</div>
<section class="rv"><div class="sh"><h2>Day by day</h2><p>Touch or hover a day</p></div>
 <div class="chart" id="chart">${cols}<div class="tip" id="tip"></div></div>
 <div class="axis">${axis}</div>
 <div class="legend"><span><i style="background:#000"></i>Visits from outside</span><span><i style="background:#e6e6e6"></i>Pages viewed</span><span>* a story, post or bio link brought visits that day</span></div>
</section>
<div class="two">
 <section class="rv"><div class="sh"><h2>Where people come from</h2><p>${fmtN(A)} visits</p></div><ul class="bars">${bars}</ul></section>
 <section class="rv"><div class="sh"><h2>When they come</h2><p>Day and hour, Rome time</p></div><div class="heat">${heat}</div>${callout}</section>
</div>
<section class="rv"><div class="sh"><h2>What they read</h2><p>Most viewed pages</p></div><div class="read">${cards}</div></section>
<section class="rv"><div class="sh"><h2>Stories, posts, bio</h2><p>Visits from each tagged link</p></div><div class="camps">${campList}</div></section>
<details><summary class="up">All pages, one by one</summary><table class="pt"><tr><th>Page</th><th class="n">Views</th><th class="n">Opened first</th><th class="n">Main source</th></tr>${table}</table></details>
<footer>Europe/Rome time · counted only on archivecoulture.com · no cookies, no personal data · “from outside” = arrivals, not clicks inside the site</footer>`;
  root.removeAttribute("aria-busy");

  /* motion: numbers count up, sections come in when they reach the screen */
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.querySelectorAll(".kpi .n").forEach((el) => {
    const to = +el.dataset.n, dec = +el.dataset.dec || 0, show = (v) => { el.textContent = dec ? v.toFixed(dec) : fmtN(Math.round(v)); };
    if (reduce) return show(to);
    const t0 = performance.now(), run = (t) => { const k = Math.min(1, (t - t0) / 1400); show(to * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(run); };
    requestAnimationFrame(run);
  });
  const reveal = (sec) => {
    sec.classList.add("in");
    sec.querySelectorAll("[data-w]").forEach((b) => { b.style.width = Math.max(1.5, +b.dataset.w) + "%"; });
    sec.querySelectorAll(".heat .c").forEach((c) => { c.style.opacity = c.dataset.o; });
  };
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } }), { threshold: 0.15 });
    root.querySelectorAll(".rv").forEach((s) => io.observe(s));
  } else root.querySelectorAll(".rv").forEach(reveal);

  /* the day under the finger */
  const chart = document.getElementById("chart"), tip = document.getElementById("tip");
  const show = (col) => {
    chart.querySelectorAll(".col.on").forEach((c) => c.classList.remove("on"));
    if (!col) { tip.classList.remove("on"); return; }
    col.classList.add("on");
    const d = days[+col.dataset.i];
    const cs = Object.entries(d.c).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [c, s] = k.split("|"); return `${esc(c ? "* " + c : sname(s))} ${n}`; });
    tip.innerHTML = `<span class="up">${dlong(d.d)}</span><br>${fmtN(d.a)} from outside · ${fmtN(d.v)} pages${cs.length ? "<br>" + cs.join("<br>") : ""}`;
    const r = chart.getBoundingClientRect(), c = col.getBoundingClientRect();
    tip.classList.add("on");
    const x = c.left - r.left + c.width / 2 - tip.offsetWidth / 2;
    tip.style.transform = `translateX(${Math.max(0, Math.min(r.width - tip.offsetWidth, x))}px)`;
  };
  chart.addEventListener("pointermove", (e) => show(e.target.closest(".col")));
  chart.addEventListener("pointerleave", () => show(null));
})();
