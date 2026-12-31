/* Where to go next.
   - end of an article: "Explore the archive", a wheel of 7 to 9 articles close to the one just read (same designer,
     texts that speak of each other, same genre, same years). It turns by dragging, with the arrows or the keyboard.
   - home: one suggested article, only for who arrives from Instagram or TikTok (the article of our latest post,
     assets/now.json) or from a link with ?read=slug (that article). Everyone else sees the home as it is.
   Articles dated in the future are never shown. */
(() => {
  const here = document.currentScript ? document.currentScript.src : "/assets/onward.js";
  const get = (f) => fetch(new URL(f, here)).then((r) => r.json());
  const slug = (u) => String(u || "").replace(/^https?:\/\/[^/]+/, "").replace(/^\/|\.html$/g, "").replace(/\/$/, "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const pic = (a) => (a.imgs && a.imgs[0]) || {};

  if (document.body.classList.contains("home")) {
    // archivecoulture.com/?read=slug suggests that article; without it, only who comes from Instagram or TikTok gets a suggestion
    const read = new URLSearchParams(location.search).get("read"), mem = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };
    if (read) mem.set("ac-read", read);
    if (/(^|\.)(instagram|tiktok)\.com$/.test((/^https?:\/\/([^/:]+)/.exec(document.referrer) || [])[1] || "") || /Instagram|musical_ly|Bytedance|TikTok/i.test(navigator.userAgent)) mem.set("ac-social", "1");
    const want = mem.get("ac-read");
    if (!want && !mem.get("ac-social")) return;
    Promise.all([get("archive.json"), get("now.json").catch(() => [])]).then(([all, now]) => {
      const out = all.filter((a) => a.date <= today).sort((a, b) => (a.date < b.date ? 1 : -1)), t = Date.now();
      const post = now.filter((n) => Date.parse(n.at) <= t).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
      let a = want && out.find((x) => slug(x.route) === slug(want) || slug(x.route).endsWith("/" + slug(want)));
      if (!a && post) { a = out.find((x) => slug(x.route) === slug(post.route)); if (out[0] && out[0].date > post.at.slice(0, 10)) a = out[0]; }
      a = a || out[0];
      if (!a) return;
      const l = document.createElement("a");
      l.className = "home-now"; l.href = a.route; l.innerHTML = `<span class="w">Suggested reading</span><span class="t">${esc(a.title)}</span>`;
      document.body.appendChild(l);
    }).catch(() => {});
    return;
  }

  const main = document.querySelector("main.article, main.runway-show"), can = document.querySelector('link[rel="canonical"]');
  if (!main || !can) return;

  /* a new article only has to be in archive.json: what is not written there (genre, years) is read from its title,
     so the suggestions of every page, old and new, bring themselves up to date */
  const fill = (a) => {
    const t = a.title + " " + (a.sub || "");
    if (!a.genre) a.genre = /\/runways\//.test("/" + slug(a.route)) || /\b[SF]\/[SW] \d{4}/.test(t) ? "Runway show" : /graduate/i.test(t) ? "Graduate collection"
      : a.cat === "photography" ? "Photography" : a.cat === "art" ? "Installation" : a.date.slice(0, 4) > "2025" && /editorial|\b20(2[5-9]|3\d)\b/i.test(t) ? "Young designer" : "Designer’s work";
    if (!a.years) { const y = (t.replace(/(20\d\d)\/(\d\d)\b/g, (m, c, d) => c.slice(0, 2) + d).match(/\b(19[5-9]\d|20[0-4]\d)\b/g) || []).map(Number); if (y.length) a.years = [Math.min(...y), Math.max(...y)]; }
    return a;
  };

  /* which articles, and in which order: the closest to the one just read come first */
  function related(all) {
    all.forEach(fill);
    const me = all.find((a) => slug(a.route) === slug(can.href));
    if (!me) return [];
    const text = (a) => (a.title + " " + ((a.paras && a.paras.en) || []).join(" ")), mine = text(me);
    const name = (a) => (a.designer || a.who || (/^\* [^-:]*?: (.+)$/.exec(a.title) || [])[1] || (a.cat === "photography" ? a.title.replace(/^\* /, "") : "")).replace(/,.*$/, "");
    const names = (t, a) => { const n = name(a); return n.length > 5 && t.includes(n); };
    const gap = (a) => !me.years || !a.years ? 99 : Math.max(0, a.years[0] - me.years[1], me.years[0] - a.years[1]);
    const list = all.filter((a) => a !== me && a.date <= today).map((a) => {
      const y = gap(a);
      const n = (me.designer && a.designer === me.designer ? 100 : 0)                 // same designer
        + (names(mine, a) || names(text(a), me) ? 60 : 0)                              // one text speaks of the other
        + (a.genre === me.genre ? 40 : 0)                                              // same genre
        + (y === 0 ? 24 : y <= 3 ? 16 : y <= 6 ? 6 : 0) + (a.cat === me.cat ? 4 : 0);  // same years, same section
      return { a, n };
    }).sort((x, y) => y.n - x.n || (x.a.date < y.a.date ? 1 : -1));
    const strong = list.filter((x) => x.n >= 16).length;
    return list.slice(0, Math.min(9, Math.max(7, strong))).map((x) => x.a);
  }

  get("archive.json").then((all) => {
    const arts = related(all), N = arts.length;
    if (N < 3) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const s = document.createElement("section");
    s.className = "next"; s.setAttribute("aria-label", "Explore the archive"); s.setAttribute("aria-roledescription", "carousel");
    s.innerHTML = `<h2>* Explore the archive</h2><div class="ring">` + arts.map((a) => { const p = pic(a);
      return `<a class="rc" href="${esc(a.route)}" tabindex="-1" draggable="false" aria-label="${esc(a.title)}"><img src="${esc(p.t || p.src || "")}"${p.t && p.src && p.w ? ` srcset="${esc(p.t)} 520w, ${esc(p.src)} ${+p.w}w" sizes="(max-width: 759px) 210px, 300px"` : ""} loading="lazy" decoding="async" draggable="false" alt=""${a.whole ? ' class="whole"' : ""}></a>`; }).join("") +
      `</div><div class="cap" aria-live="polite"><a><span class="t"></span><span class="s"></span></a></div>
      <p class="ctl"><button type="button" aria-label="Previous article">&larr;</button><span class="n"></span><button type="button" aria-label="Next article">&rarr;</button></p>`;
    main.insertAdjacentElement("afterend", s);

    /* a wheel of photographs: the one in front is the closest, the others turn away and fade behind it */
    const ring = s.querySelector(".ring"), cards = [...s.querySelectorAll(".rc")], cap = s.querySelector(".cap a"), [prev, next] = s.querySelectorAll(".ctl button");
    let pos = 0, to = 0, vel = 0, open = calm ? 1 : 0, seen = calm, front = -1, raf = 0, last = 0, drag = null, moved = 0, mx = 0, my = 0, tx = 0, ty = 0;
    const wrap = (d) => ((d % N) + N + N / 2) % N - N / 2, idx = (p) => ((Math.round(p) % N) + N) % N;
    const small = () => innerWidth < 760;
    function draw() {
      const R = small() ? 560 : 900, step = small() ? 23 : 19.5, e = 1 - Math.pow(1 - open, 3);
      cards.forEach((c, i) => {
        const d = wrap(i - pos), ad = Math.abs(d), a = d * step * (0.35 + 0.65 * e), r = a * Math.PI / 180;
        const fade = Math.max(0, Math.min(1, (N / 2 - ad) / 0.9));
        c.style.transform = `translate(-50%, -50%) translate3d(${(Math.sin(r) * R).toFixed(1)}px, 0, ${(Math.cos(r) * R - R - (1 - e) * 700 + Math.max(0, 1 - ad) * 60).toFixed(1)}px) rotateY(${(a * 0.9 + tx * 5).toFixed(2)}deg) rotateX(${(-ty * 3).toFixed(2)}deg)`;
        c.style.opacity = (fade * Math.min(1, e * 1.4)).toFixed(3); c.firstChild.style.opacity = Math.max(0.2, 1 - Math.max(0, ad - 0.4) * 0.2).toFixed(3); c.style.zIndex = 100 - Math.round(ad * 10); c.style.visibility = fade < 0.02 ? "hidden" : "visible";
      });
      const f = idx(pos);
      if (f !== front) {
        front = f; const a = arts[f];
        cards.forEach((c, i) => { c.tabIndex = i === f ? 0 : -1; c.classList.toggle("on", i === f); });
        cap.href = a.route; cap.children[0].textContent = a.title; cap.children[1].textContent = a.genre || "";
        s.querySelector(".n").textContent = String(f + 1).padStart(2, "0") + " / " + String(N).padStart(2, "0");
      }
      cap.style.opacity = (e * Math.max(0, 1 - Math.abs(pos - Math.round(pos)) * 2.4)).toFixed(3);
    }
    function tick(t) {
      const dt = Math.min(0.032, (t - last) / 1000 || 0.016); last = t;
      if (seen && open < 1) open = Math.min(1, open + dt / 1.3);
      if (!drag) { if (calm) { pos = to; vel = 0; } else { vel += ((to - pos) * 62 - vel * 13.5) * dt; pos += vel * dt; } }
      tx += (mx - tx) * Math.min(1, dt * 5); ty += (my - ty) * Math.min(1, dt * 5);
      draw();
      raf = drag || (seen && open < 1) || Math.abs(to - pos) > 0.0008 || Math.abs(vel) > 0.002 || Math.abs(mx - tx) + Math.abs(my - ty) > 0.004 ? requestAnimationFrame(tick) : 0;
      if (!raf) { pos = to; vel = 0; draw(); }
    }
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const turn = (n) => { to = Math.round(to) + n; go(); };
    prev.onclick = () => turn(-1); next.onclick = () => turn(1);
    // the keyboard arrows turn it while it is on screen
    let inView = false;
    addEventListener("keydown", (e) => {
      if (!inView || e.altKey || e.ctrlKey || e.metaKey || !/^Arrow(Left|Right)$/.test(e.key) || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) return;
      if (document.querySelector(".lightbox:not([hidden]), .look-view:not([hidden])")) return;
      e.preventDefault(); e.stopImmediatePropagation(); turn(e.key === "ArrowLeft" ? -1 : 1);
    }, true);
    // drag with the mouse or a finger: it keeps the speed of the hand, then settles on an article
    const unit = () => (small() ? 215 : 300) * (ring.getBoundingClientRect().width / ring.offsetWidth || 1);
    ring.addEventListener("pointerdown", (e) => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, p: pos, t: e.timeStamp, lx: e.clientX, v: 0 }; moved = 0; vel = 0; go(); });
    addEventListener("pointermove", (e) => {
      if (!drag) return;
      moved = Math.max(moved, Math.abs(e.clientX - drag.x)); if (moved > 4) ring.classList.add("held");
      const dt = Math.max(1, e.timeStamp - drag.t); drag.v = drag.v * 0.6 + ((e.clientX - drag.lx) / dt) * 0.4; drag.lx = e.clientX; drag.t = e.timeStamp;
      pos = drag.p - (e.clientX - drag.x) / unit();
    });
    const drop = () => { if (!drag) return; const v = -drag.v * 1000 / unit(); drag = null; ring.classList.remove("held"); if (moved > 4) { to = Math.round(pos + Math.max(-2.4, Math.min(2.4, v * 0.28))); vel = v; } else to = Math.round(pos); go(); };
    addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
    ring.addEventListener("dragstart", (e) => e.preventDefault());
    // a click on the front one opens it, on another one brings it to the front
    cards.forEach((c, i) => c.addEventListener("click", (e) => { if (moved > 4) return e.preventDefault(); const d = Math.round(wrap(i - to)); if (d) { e.preventDefault(); turn(d); } }));
    // two fingers sideways on a trackpad
    let sum = 0, quiet = 0;
    ring.addEventListener("wheel", (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); clearTimeout(quiet); quiet = setTimeout(() => { sum = 0; }, 160); sum += e.deltaX; if (Math.abs(sum) > 60) { turn(Math.sign(sum)); sum = 0; } }, { passive: false });
    // the wheel leans a little towards the cursor
    if (matchMedia("(hover: hover)").matches && !calm) {
      ring.addEventListener("pointermove", (e) => { const r = ring.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; my = (e.clientY - r.top) / r.height * 2 - 1; go(); });
      ring.addEventListener("pointerleave", () => { mx = my = 0; go(); });
    }
    new IntersectionObserver((es) => es.forEach((e) => { inView = e.intersectionRatio > 0.45; if (e.isIntersecting && e.intersectionRatio > 0.2 && !seen) { seen = true; go(); } }), { threshold: [0, 0.2, 0.46, 0.7] }).observe(ring);
    addEventListener("resize", draw);
    draw();
  }).catch(() => {});
})();
