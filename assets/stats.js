/* Private stats page: reads window.STATS (put in the page by netlify/functions/stats.mjs) and draws it.
   No cookies, nothing personal: only the day and time, where a visit came from, the campaign and the page.
   The "when" chart is a 3D landscape drawn with three.js (assets/vendor/three.min.js, MIT), loaded only on this page. */
(async () => {
  const D = window.STATS, root = document.getElementById("st");
  if (!D || !root) return;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NAMES = Object.assign({ chatgpt: "ChatGPT" }, D.names || {});
  const sname = (s) => NAMES[s] || s;
  const GROUP = (s) => /^(instagram|ig-)/.test(s) ? "Instagram" : /^tiktok/.test(s) ? "TikTok" : /^(google|other-search)$/.test(s) ? "Search engines"
    : /^(ai|chatgpt)$/.test(s) ? "AI assistants" : s === "direct" ? "Direct" : "Other sites";
  const fmtN = (n) => Math.round(n).toLocaleString("en-GB");
  const pct = (n, t) => Math.round(n * 100 / Math.max(1, t));
  const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], WDL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const dshort = (d) => d.slice(8, 10) + "." + d.slice(5, 7);
  const wdOf = (d) => (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7;
  const dlong = (d) => WDL[wdOf(d)] + " " + dshort(d);
  const cap = (w) => String(w || "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* never a white page: a list that does not arrive in 5 seconds is left out, and an error is written on the page */
  const get = (f) => fetch(f, { signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined });
  addEventListener("unhandledrejection", (e) => { if (root.hasAttribute("aria-busy")) root.innerHTML = '<p class="lede">* Something went wrong: ' + esc(e.reason && e.reason.message || e.reason) + '. <a href="">Try again</a></p>'; });

  /* titles and pictures come from the site itself */
  let arch = [];
  try { arch = await (await get("/assets/archive.json")).json(); } catch (e) {}
  const byRoute = {}; arch.forEach((a) => { byRoute["/" + a.route.replace(/^\//, "").replace(/\.html$/, "")] = a; });
  /* biographies and runways: name and picture come from their list pages */
  const bio = {};
  await Promise.all(["designers.html", "photographers.html", "runways.html"].map(async (f) => { try {
    new DOMParser().parseFromString(await (await get("/" + f)).text(), "text/html").querySelectorAll("a[href][data-peek]").forEach((a) => {
      const r = "/" + a.getAttribute("href").replace(/^\//, "").replace(/\.html$/, "").split(/[?#]/)[0];
      const im = a.querySelector("img.row-thumb"); bio[r] = (im && im.getAttribute("src")) || a.dataset.peek; });
  } catch (e) {} }));
  /* this device is ours: from now on its visits are not counted (site.js reads the same mark) */
  const ME = { get: () => { try { return localStorage.getItem("ac-me") !== "0"; } catch (e) { return false; } }, set: (v) => { try { localStorage.setItem("ac-me", v ? "1" : "0"); } catch (e) {} } };
  if (ME.get()) ME.set(true);
  const kinds = { archive: "Article", designers: "Designer", photographers: "Photographer", runways: "Runway", available: "Available" };
  const page = (p) => {
    const a = byRoute[p];
    if (a) return { title: a.title.replace(/^\*\s*/, ""), kind: kinds[p.split("/")[1]] || "Article", img: a.imgs && a.imgs[0] && (a.imgs[0].t || a.imgs[0].src) };
    const parts = String(p || "/").split("/").filter(Boolean);
    if (!parts.length) return { title: "Home", kind: "Page" };      // "/", but also an address written "" or "//"
    if (parts.length === 1) return { title: cap(parts[0]), kind: "Page" };
    return { title: parts.slice(1).map(cap).join(" — "), kind: kinds[parts[0]] || cap(parts[0]), img: bio[p] || bio["/" + parts.slice(0, 2).join("/").replace(/-(interview|portfolio|projects|gallery)$/, "")] };
  };

  /* totals */
  const days = D.perDay, N = days.length;
  const A = days.reduce((s, d) => s + d.a, 0), V = days.reduce((s, d) => s + d.v, 0);
  const tdy = days[N - 1] || { a: 0, v: 0 }, yst = days[N - 2] || { a: 0 };
  const delta = (now, before) => before ? Math.round((now - before) * 100 / before) : null;
  const dA = D.prev ? delta(A, D.prev.a) : null, dV = D.prev ? delta(V, D.prev.v) : null;
  const srcs = Object.entries(D.sources).sort((a, b) => b[1] - a[1]);
  const groups = {}; srcs.forEach(([s, n]) => { groups[GROUP(s)] = (groups[GROUP(s)] || 0) + n; });
  const gList = Object.entries(groups).sort((a, b) => b[1] - a[1]);
  const pages = Object.entries(D.pages).map(([p, v]) => ({ p, ...v, ...page(p) }));
  const reads = pages.filter((x) => x.p !== "/" && x.kind !== "Page").sort((a, b) => b.v - a.v);
  const camps = Object.entries(D.campaigns).map(([k, n]) => { const [c, s] = k.split("|"); return { k, c, s, n }; }).sort((a, b) => b.n - a.n);
  const heatTot = D.heat.flat().reduce((s, n) => s + n, 0);
  let best = null;
  D.heat.forEach((row, w) => { for (let h = 0; h < 24; h += 3) { const n = row[h] + row[h + 1] + row[h + 2]; if (!best || n > best.n) best = { w, h, n }; } });
  if (!best || heatTot < 60 || best.n < 6) best = null;
  const hh = (h) => String(h % 24).padStart(2, "0") + ":00";
  const wTot = D.heat.map((r) => r.reduce((s, n) => s + n, 0)), bestDay = wTot.indexOf(Math.max(...wTot));
  const hTot = Array.from({ length: 24 }, (_, h) => D.heat.reduce((s, r) => s + r[h], 0));
  const peakDay = days.reduce((m, d) => (d.a > (m ? m.a : -1) ? d : m), null);

  /* the sentence */
  const period = D.days === 7 ? "week" : D.days === 30 ? "30 days" : D.days === 90 ? "three months" : "year";
  let lede = A ? `In the last ${period}, <b>${fmtN(A)}</b> visits came to the site from outside` : `No visits from outside in the last ${period} yet`;
  if (A && dA !== null) lede += dA >= 0 ? `, ${dA}% more than the ${period} before` : `, ${-dA}% fewer than the ${period} before`;
  if (A) lede += ".";
  if (gList.length) lede += ` Most came from <b>${esc(gList[0][0])}</b>`;
  if (reads[0]) lede += `, and the most read page was <b>${esc(reads[0].title)}</b>.`;
  else if (gList.length) lede += ".";
  if (best) lede += ` People come most on ${WDL[best.w]}s between ${hh(best.h)} and ${hh(best.h + 3)}.`;

  const range = [7, 30, 90, 365].map((n) => `<a href="?days=${n}"${n === D.days ? ' aria-current="page"' : ""}>${n === 365 ? "1 year" : n + " days"}</a>`).join("");
  const now = new Date(D.now).toLocaleTimeString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  const kd = (d) => d === null ? `<span class="d mut">no earlier period to compare</span>` : `<span class="d ${d < 0 ? "dn" : "upc"}">${d >= 0 ? "▲" : "▼"} ${Math.abs(d)}% <span class="mut">vs the ${period} before</span></span>`;

  /* small line inside each number box */
  const spark = (pts, w = 160, h = 34, fill = true) => {
    const m = Math.max(1, ...pts), n = pts.length;
    const xy = pts.map((v, i) => [(n > 1 ? i * w / (n - 1) : w / 2), h - 2 - v * (h - 6) / m]);
    const line = xy.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${fill ? `<path class="ar" d="${line} L${w} ${h} L0 ${h} Z"/>` : ""}<path class="ln" d="${line}"/></svg>`;
  };

  /* ---------- day by day: area for visits from outside, bars for pages, dashed 7-day average ---------- */
  const W = 1000, H = 300, P = { l: 44, r: 12, t: 26, b: 28 };
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const maxY = Math.max(4, ...days.map((d) => d.v));
  const nice = (m) => { const p = Math.pow(10, Math.floor(Math.log10(m))); return Math.ceil(m / p / (m / p > 5 ? 2 : 1)) * p * (m / p > 5 ? 2 : 1); };
  const top = nice(maxY);
  const X = (i) => P.l + (N > 1 ? i * iw / (N - 1) : iw / 2), Y = (v) => P.t + ih - v * ih / top;
  const bw = Math.max(1, iw / Math.max(N, 1) * 0.62);
  const avg = days.map((_, i) => { const s = days.slice(Math.max(0, i - 6), i + 1); return s.reduce((t, d) => t + d.a, 0) / s.length; });
  const curve = (vals) => vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  const grid = [0, .25, .5, .75, 1].map((k) => `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(top * k)}" y2="${Y(top * k)}"/><text x="${P.l - 8}" y="${Y(top * k) + 3}" text-anchor="end">${fmtN(top * k)}</text>`).join("");
  const ticksAt = N <= 10 ? days.map((_, i) => i) : [0, .2, .4, .6, .8, 1].map((k) => Math.round(k * (N - 1)));
  const xt = [...new Set(ticksAt)].map((i) => `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${dshort(days[i].d)}</text>`).join("");
  const pbars = days.map((d, i) => `<rect class="pv" x="${(X(i) - bw / 2).toFixed(1)}" y="${Y(d.v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Y(0) - Y(d.v)).toFixed(1)}"/>`).join("");
  const marks = days.map((d, i) => Object.keys(d.c).length ? `<text class="mk" x="${X(i)}" y="${Y(d.v) - 6}" text-anchor="middle">*</text>` : "").join("");
  const areaD = curve(days.map((d) => d.a)) + ` L${X(N - 1)} ${Y(0)} L${X(0)} ${Y(0)} Z`;
  const pk = peakDay && peakDay.a ? days.indexOf(peakDay) : -1;
  const peakLbl = pk >= 0 ? `<g class="peak"><circle cx="${X(pk)}" cy="${Y(peakDay.a)}" r="3.5"/><text x="${X(pk)}" y="${Y(peakDay.a) - 10}" text-anchor="${pk > N * .8 ? "end" : pk < N * .2 ? "start" : "middle"}">peak · ${fmtN(peakDay.a)}</text></g>` : "";
  const chartSVG = `<svg class="dd" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Visits day by day">
    <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
    <g class="grid">${grid}</g>${pbars}<path class="area" d="${areaD}"/><path class="vis" d="${curve(days.map((d) => d.a))}"/><path class="avg" d="${curve(avg)}"/>${marks}${peakLbl}
    <g class="xt">${xt}</g><line class="cross" x1="0" x2="0" y1="${P.t}" y2="${Y(0)}"/><circle class="dot" r="4" cx="-10" cy="-10"/></svg>`;

  /* weekday rhythm (average visits per weekday over the period) */
  const wdSum = Array(7).fill(0), wdCnt = Array(7).fill(0);
  days.forEach((d) => { const w = wdOf(d.d); wdSum[w] += d.a; wdCnt[w]++; });
  const wdAvg = wdSum.map((s, i) => wdCnt[i] ? s / wdCnt[i] : 0), wdMax = Math.max(1, ...wdAvg);
  const rhythm = wdAvg.map((v, i) => `<div class="wd${v === wdMax && v > 0 ? " wtop" : ""}"><span class="b"><i style="--h:${(v * 100 / wdMax).toFixed(1)}%"></i></span><span class="l">${WD[i]}</span><span class="v">${v.toFixed(1)}</span></div>`).join("");

  /* ---------- where from: ring + list ---------- */
  const GCOL = { Instagram: "#000", TikTok: "#444", "Search engines": "#777", Direct: "#a6a6a6", "AI assistants": "#c9c9c9", "Other sites": "#e2e2e2" };
  let acc = 0;
  const R = 70, C = 2 * Math.PI * R;
  const ring = gList.map(([g, n]) => {
    const len = n / Math.max(1, A) * C, seg = `<circle class="seg" r="${R}" cx="90" cy="90" stroke="${GCOL[g] || "#888"}" stroke-dasharray="${Math.max(0, len - 1.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" data-g="${esc(g)}"><title>${esc(g)} · ${fmtN(n)} (${pct(n, A)}%)</title></circle>`;
    acc += len; return seg;
  }).join("");
  const ringSVG = `<svg class="ring" viewBox="0 0 180 180" role="img" aria-label="Where visits come from"><circle r="${R}" cx="90" cy="90" class="bg"/>${ring}<text x="90" y="86" text-anchor="middle" class="rn">${fmtN(A)}</text><text x="90" y="104" text-anchor="middle" class="rl">VISITS</text></svg>`;
  const maxS = Math.max(1, ...srcs.map((s) => s[1]));
  const srcList = gList.map(([g, gn]) => {
    const inside = srcs.filter(([s]) => GROUP(s) === g);
    return `<li class="grp"><span class="sw" style="background:${GCOL[g] || "#888"}"></span>${esc(g)}<span class="gn">${fmtN(gn)} · ${pct(gn, A)}%</span></li>` + (inside.length > 1 || (inside[0] && sname(inside[0][0]) !== g) ? inside.map(([s, n]) =>
      `<li class="sub"><div class="row"><span>${esc(sname(s).replace(/^(Instagram|TikTok) · /, ""))}</span><span>${fmtN(n)}</span></div><div class="bar"><b data-w="${n * 100 / maxS}"></b></div></li>`).join("") : "");
  }).join("") || '<li class="empty">Nothing yet.</li>';

  /* ---------- when: 3D landscape, with a flat grid as the alternative ---------- */
  const maxH = Math.max(1, ...D.heat.flat());
  let heat = '<span></span>' + Array.from({ length: 24 }, (_, h) => `<span class="h">${h % 3 ? "" : String(h).padStart(2, "0")}</span>`).join("");
  D.heat.forEach((row, w) => {
    heat += `<span class="w">${WD[w]}</span>` + row.map((n, h) => `<span class="c${n ? "" : " z"}${best && best.w === w && h >= best.h && h < best.h + 3 ? " best" : ""}" data-o="${n ? (0.12 + 0.88 * n / maxH).toFixed(2) : 1}" title="${WDL[w]} ${hh(h)} — ${n}"></span>`).join("");
  });
  const hMax = Math.max(1, ...hTot);
  const hourStrip = hTot.map((n, h) => `<i style="--h:${(n * 100 / hMax).toFixed(1)}%" title="${hh(h)} — ${n}"></i>`).join("");
  const callout = best ? `<div class="callout"><span class="k">Best moment</span><b>${WDL[best.w]}, ${hh(best.h)}–${hh(best.h + 3)}</b><span class="mut">Busiest day overall: ${WDL[bestDay]}. Posts and stories that go out shortly before these hours meet the most people.</span></div>`
    : `<div class="callout"><span class="k">Best moment</span><span class="mut">Not enough visits yet to name one (${heatTot} so far). Try 30 or 90 days.</span></div>`;

  /* ---------- what they read: ranked rows ---------- */
  const maxR = Math.max(1, ...reads.slice(0, 10).map((r) => r.v));
  const rank = reads.slice(0, 10).map((r, i) => `<a class="rr" href="${esc(r.p)}"><span class="rk">${String(i + 1).padStart(2, "0")}</span><span class="th">${r.img ? `<img src="${esc(r.img.replace(/^\//, ""))}" alt="" loading="lazy">` : ""}</span><span class="tt"><span class="t">${esc(r.title)}</span><span class="k mut">${esc(r.kind)} · ${pct(r.e, r.v)}% arrived straight here</span><span class="bar"><b data-w="${r.v * 100 / maxR}"></b></span></span><span class="vn">${fmtN(r.v)}<small>views</small></span></a>`).join("") || '<p class="empty">Nothing yet.</p>';

  /* ---------- how long they stay ---------- */
  const R0 = D.reads || {}, all = Object.values(R0).flat();
  const med = (l) => { const s = l.map((x) => x[0]).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const mmss = (s) => s < 60 ? s + " s" : Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0");
  const share = (l, f) => pct(l.filter(f).length, l.length);
  const stay = Object.entries(R0).map(([p, l]) => ({ ...page(p), p, l })).filter((x) => x.kind !== "Page").sort((a, b) => b.l.length - a.l.length).slice(0, 10);
  const stayTop = Math.max(1, ...stay.map((x) => med(x.l)));
  const stayHTML = all.length ? `<div class="kpis stay"><div class="kpi"><span class="l up mut">Usual time on a page</span><span class="n">${mmss(med(all))}</span></div><div class="kpi"><span class="l up mut">Leave within 10 seconds</span><span class="n">${share(all, (x) => x[0] < 10)}%</span></div><div class="kpi"><span class="l up mut">Read an article to the end</span><span class="n">${share(stay.flatMap((x) => x.l), (x) => x[1] >= 100)}%</span></div></div>
   <div class="rank">${stay.map((r, i) => `<a class="rr" href="${esc(r.p)}"><span class="rk">${String(i + 1).padStart(2, "0")}</span><span class="th">${r.img ? `<img src="${esc(r.img.replace(/^\//, ""))}" alt="" loading="lazy">` : ""}</span><span class="tt"><span class="t">${esc(r.title)}</span><span class="k mut">${esc(r.kind)} · ${share(r.l, (x) => x[1] >= 100)}% read to the end</span><span class="bar"><b data-w="${med(r.l) * 100 / stayTop}"></b></span></span><span class="vn">${mmss(med(r.l))}</span></a>`).join("")}</div>`
   : '<p class="empty">Nothing yet: it starts counting from the day this went online.</p>';

  /* ---------- stories, posts, bio ---------- */
  const campList = camps.map((c) => {
    const pts = days.map((d) => d.c[c.k] || 0), first = days.find((d) => d.c[c.k]);
    return `<div class="camp"><span class="t">${esc(c.c ? "* " + c.c : sname(c.s))}<small class="mut">${esc(sname(c.s))}${first ? " · from " + dshort(first.d) : ""}</small></span>${spark(pts, 220, 30, false)}<span class="n">${fmtN(c.n)}</span></div>`;
  }).join("") || '<p class="empty">No links with a campaign yet. Story links like archivecoulture.com/request?utm_source=ig-story&amp;utm_campaign=request show up here.</p>';

  const table = pages.sort((a, b) => b.v - a.v).map((x) => {
    const t = Object.entries(x.s).sort((a, b) => b[1] - a[1])[0];
    return `<tr><td><a href="${esc(x.p)}">${esc(x.title)}</a><small>${esc(x.p)}</small></td><td class="n">${fmtN(x.v)}</td><td class="n">${fmtN(x.e)}</td><td class="n">${t ? esc(sname(t[0])) : '<span class="mut">inside the site</span>'}</td></tr>`;
  }).join("") || '<tr><td colspan="4" class="empty">Nothing yet.</td></tr>';

  const kpi = (n, l, extra, pts, dec) => `<div class="kpi"><span class="l up mut">${l}</span><span class="n" data-n="${n}"${dec ? ' data-dec="1"' : ""}>0</span>${extra}${pts ? spark(pts) : ""}</div>`;

  root.innerHTML = `
<header class="top"><h1>* Stats <span>— Archive Coulture</span></h1><nav class="range" aria-label="Period">${range}</nav><span class="upd up mut"><i class="dot"></i>Updated ${now}</span></header>
<p class="lede">${lede}</p>
<div class="kpis">
 ${kpi(A, "Visits from outside", kd(dA), days.map((d) => d.a))}
 ${kpi(V, "Pages viewed", kd(dV), days.map((d) => d.v))}
 ${kpi(A ? (V / A).toFixed(1) : 0, "Pages per visit", `<span class="d mut">how deep people go</span>`, days.map((d) => d.a ? d.v / d.a : 0), 1)}
 ${kpi(tdy.a, "Today", `<span class="d mut">yesterday ${fmtN(yst.a)}</span>`, null)}
</div>
<section class="rv"><div class="sh"><h2>Day by day</h2><p>Move along the chart to read each day</p></div>
 <div class="chart" id="chart">${chartSVG}<div class="tip" id="tip"></div></div>
 <div class="legend"><span><i class="lg-a"></i>Visits from outside</span><span><i class="lg-p"></i>Pages viewed</span><span><i class="lg-m"></i>7-day average</span><span>* a story, post or bio link brought visits that day</span></div>
 <div class="rhythm"><span class="up mut">Average visits per weekday</span><div class="wds">${rhythm}</div></div>
</section>
<div class="two">
 <section class="rv"><div class="sh"><h2>Where people come from</h2><p>${fmtN(A)} visits from outside</p></div><div class="from">${ringSVG}<ul class="bars">${srcList}</ul></div></section>
 <section class="rv"><div class="sh"><h2>When they come</h2><div class="tg" role="group" aria-label="View"><button type="button" data-v="3d" aria-pressed="true">3D</button><button type="button" data-v="grid" aria-pressed="false">Grid</button></div></div>
  <div class="when"><div class="w3d" id="w3d"><div class="tip3" id="tip3"></div><span class="hint mut">drag to turn · hover a bar</span></div><div class="heat" hidden>${heat}</div></div>
  <div class="hours"><span class="up mut">All days together, hour by hour (Rome time)</span><div class="hs">${hourStrip}</div><div class="hx"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>
  ${callout}</section>
</div>
<section class="rv"><div class="sh"><h2>What they read</h2><p>Top ${Math.min(10, reads.length)} pages by views</p></div><div class="rank">${rank}</div></section>
<section class="rv"><div class="sh"><h2>How long they stay</h2><p>Time in view, and how much of the text they reach</p></div>${stayHTML}</section>
<section class="rv"><div class="sh"><h2>Stories, posts, bio</h2><p>Visits from each tagged link, day by day</p></div><div class="camps">${campList}</div></section>
<details><summary class="up">All pages, one by one</summary><table class="pt"><tr><th>Page</th><th class="n">Views</th><th class="n">Arrived here first</th><th class="n">Main source</th></tr>${table}</table></details>
<p class="me"><span id="me-t"></span> <button type="button" id="me-b"></button></p>
<footer>Europe/Rome time · counted only on archivecoulture.com · no cookies, no personal data · “from outside” = arrivals, not clicks inside the site</footer>`;
  root.removeAttribute("aria-busy");
  const meT = document.getElementById("me-t"), meB = document.getElementById("me-b");
  const meShow = () => { const on = ME.get(); meT.textContent = on ? "* Your visits from this device are not counted." : "* Your visits from this device are counted."; meB.textContent = on ? "Count them" : "Do not count them"; };
  meB.addEventListener("click", () => { ME.set(!ME.get()); meShow(); }); meShow();

  /* numbers count up, sections come in when they reach the screen */
  root.querySelectorAll(".kpi .n[data-n]").forEach((el) => {
    const to = +el.dataset.n, dec = +el.dataset.dec || 0, show = (v) => { el.textContent = dec ? v.toFixed(dec) : fmtN(v); };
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
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } }), { threshold: 0.12 });
    root.querySelectorAll(".rv").forEach((s) => io.observe(s));
  } else root.querySelectorAll(".rv").forEach(reveal);

  /* the day under the finger */
  const chart = document.getElementById("chart"), tip = document.getElementById("tip"), svg = chart.querySelector("svg.dd");
  const cross = svg.querySelector(".cross"), dot = svg.querySelector(".dot");
  const showDay = (e) => {
    if (!N) return;
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width;
    const i = Math.max(0, Math.min(N - 1, Math.round((x - P.l) / (iw / Math.max(1, N - 1)))));
    const d = days[i];
    cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.style.opacity = 1;
    dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(d.a)); dot.style.opacity = 1;
    const cs = Object.entries(d.c).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [c, s] = k.split("|"); return `${esc(c ? "* " + c : sname(s))} · ${n}`; });
    tip.innerHTML = `<span class="up">${dlong(d.d)}</span><b>${fmtN(d.a)}</b> from outside<br>${fmtN(d.v)} pages viewed${cs.length ? "<br><span class=\"mut\">" + cs.join("<br>") + "</span>" : ""}`;
    tip.classList.add("on");
    const px = X(i) * r.width / W, cw = chart.clientWidth;
    tip.style.transform = `translate(${Math.max(0, Math.min(cw - tip.offsetWidth, px - tip.offsetWidth / 2))}px, 0)`;
  };
  chart.addEventListener("pointermove", showDay);
  chart.addEventListener("pointerdown", showDay);
  chart.addEventListener("pointerleave", () => { tip.classList.remove("on"); cross.style.opacity = 0; dot.style.opacity = 0; });

  /* 3D / Grid switch */
  const w3d = document.getElementById("w3d"), flat = root.querySelector(".heat");
  root.querySelectorAll(".tg button").forEach((b) => b.addEventListener("click", () => {
    root.querySelectorAll(".tg button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    const g = b.dataset.v === "grid";
    w3d.hidden = g; flat.hidden = !g;
    if (g) flat.querySelectorAll(".c").forEach((c) => { c.style.opacity = c.dataset.o; });
  }));

  /* ---------- the 3D landscape: one column per hour, one row per weekday ---------- */
  const load = () => new Promise((ok, ko) => { if (window.THREE) return ok(); const s = document.createElement("script"); s.src = "assets/vendor/three.min.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  try { await load(); } catch (e) { w3d.hidden = true; flat.hidden = false; root.querySelector(".tg").hidden = true; return; }
  const T = window.THREE;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(32, 1, 0.1, 200);
  const ren = new T.WebGLRenderer({ antialias: true, alpha: true });
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  w3d.prepend(ren.domElement);
  scene.add(new T.AmbientLight(0xffffff, 0.75));
  const sun = new T.DirectionalLight(0xffffff, 0.9); sun.position.set(-8, 14, 10); scene.add(sun);
  const back = new T.DirectionalLight(0xffffff, 0.25); back.position.set(10, 6, -8); scene.add(back);
  const G = new T.Group(); scene.add(G);
  const S = 1, GAP = 0.18, HMAX = 6;
  const bars = [];
  const floor = new T.Mesh(new T.PlaneGeometry(24 * (S + GAP) + 1, 7 * (S + GAP) + 1), new T.MeshBasicMaterial({ color: 0xf4f4f4 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01; G.add(floor);
  const geo = new T.BoxGeometry(S, 1, S); geo.translate(0, 0.5, 0);
  D.heat.forEach((row, w) => row.forEach((n, h) => {
    const k = n / maxH;
    const shade = n ? Math.round(225 - 225 * Math.pow(k, 0.7)) : 236;
    const isBest = best && best.w === w && h >= best.h && h < best.h + 3;
    const m = new T.MeshLambertMaterial({ color: new T.Color(`rgb(${shade},${shade},${shade})`) });
    const b = new T.Mesh(geo, m);
    b.position.set((h - 11.5) * (S + GAP), 0, (w - 3) * (S + GAP));
    b.userData = { n, w, h, k, target: n ? 0.12 + k * HMAX : 0.04 };
    b.scale.y = reduce ? b.userData.target : 0.001;
    if (isBest) { const e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(S + 0.06, 1, S + 0.06).translate(0, 0.5, 0)), new T.LineBasicMaterial({ color: 0x000000 })); b.add(e); }
    G.add(b); bars.push(b);
  }));
  /* labels on the floor: weekdays on the left, hours along the front */
  const label = (txt, x, z, size = 0.95, op = 0.9) => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64;
    const g = c.getContext("2d"); g.fillStyle = `rgba(0,0,0,${op})`; g.font = "400 34px JetBrains Mono, monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 128, 32);
    const sp = new T.Mesh(new T.PlaneGeometry(size * 4, size), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true }));
    sp.rotation.x = -Math.PI / 2; sp.position.set(x, 0.01, z); G.add(sp);
  };
  WD.forEach((d, w) => label(d.toUpperCase(), -12 * (S + GAP) - 2.4, (w - 3) * (S + GAP)));
  for (let h = 0; h < 24; h += 3) label(String(h).padStart(2, "0"), (h - 11.5) * (S + GAP), 3.5 * (S + GAP) + 1.3);

  let rotY = -0.42, rotX = 0.66, dragging = false, lx = 0, ly = 0, idle = 0;
  const place = () => {
    const r = 39;
    cam.position.set(Math.sin(rotY) * Math.cos(rotX) * r, Math.sin(rotX) * r, Math.cos(rotY) * Math.cos(rotX) * r);
    cam.lookAt(-0.6, 0.2, 0.6);
  };
  const resize = () => {
    const w = w3d.clientWidth, h = Math.max(260, Math.round(w * 0.62));
    ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  resize(); place(); addEventListener("resize", resize);
  const el = ren.domElement;
  el.addEventListener("pointerdown", (e) => { dragging = true; lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointerup", () => { dragging = false; idle = 0; });
  const ray = new T.Raycaster(), mouse = new T.Vector2(), tip3 = document.getElementById("tip3");
  let hot = null;
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    if (dragging) {
      rotY -= (e.clientX - lx) * 0.008; rotX = Math.max(0.18, Math.min(1.35, rotX + (e.clientY - ly) * 0.006));
      lx = e.clientX; ly = e.clientY; place(); idle = 0; return;
    }
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, cam);
    const hit = ray.intersectObjects(bars, false)[0];
    if (hot && (!hit || hit.object !== hot)) { hot.material.emissive && hot.material.emissive.setHex(0x000000); hot = null; }
    if (hit) {
      hot = hit.object; hot.material.emissive.setHex(0x333333);
      const u = hot.userData;
      tip3.innerHTML = `<span class="up">${WDL[u.w]}, ${hh(u.h)}</span><b>${u.n}</b> visits`;
      tip3.style.transform = `translate(${Math.min(r.width - 150, e.clientX - r.left + 14)}px, ${Math.max(0, e.clientY - r.top - 50)}px)`;
      tip3.classList.add("on");
    } else tip3.classList.remove("on");
  });
  el.addEventListener("pointerleave", () => { tip3.classList.remove("on"); if (hot) { hot.material.emissive.setHex(0x000000); hot = null; } });

  let grown = reduce, t0 = 0, visible = false;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible && !t0) t0 = performance.now(); }, { threshold: 0.2 }).observe(w3d);
  const loop = (t) => {
    if (visible && !w3d.hidden) {
      if (!grown && t0) {
        let done = true;
        bars.forEach((b, i) => {
          const k = Math.max(0, Math.min(1, (t - t0 - (b.userData.h * 25 + b.userData.w * 40)) / 900));
          b.scale.y = Math.max(0.001, b.userData.target * (1 - Math.pow(1 - k, 3)));
          if (k < 1) done = false;
        });
        grown = done;
      }
      if (!dragging && !reduce && ++idle > 120) { rotY += 0.0012; place(); }
      ren.render(scene, cam);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
