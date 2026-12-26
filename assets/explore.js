/* Explore: drift through the archive.
   Photos and phrases come from the articles (assets/archive.json, written by the build), so a new article joins on its own.
   They pass from right to left, each at its own depth: the near ones pass faster. */
(() => {
  const view = document.querySelector(".exp");
  if (!view) return;
  const stage = view.querySelector(".exp-stage"), ov = view.querySelector(".exp-open");
  const body = ov.querySelector(".exp-body"), goLink = ov.querySelector(".exp-go");
  const hint = document.querySelector(".exp-hint");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lang = () => (document.documentElement.getAttribute("data-lang") === "it" ? "it" : "en");
  const HINTS = {
    en: "Drag to move · scroll to go deeper · click to read",
    it: "Trascina per muoverti · scorri per andare più a fondo · clicca per leggere",
  };
  let DATA = [], items = [], built = false, raf = 0, running = false, last = 0, open = false, hovered = null;
  let camZ = 0, panV = 0, driftReady = false, cruise = 54, leaveT = 0;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  // split at . ! ? only when a new sentence follows (so "www.helmutlang.com" or "S/S 2004." stay whole)
  // …and initials stay with their name ("A.F. Vandevorst" is not the end of a sentence)
  const sentences = (t) => (t.match(/.+?[.!?]+["”’)]*(?=\s+[A-Z“"‘(0-9]|\s*$)/g) || [t]).map((x) => x.trim()).filter(Boolean)
    .reduce((out, s) => { if (out.length && /(^|[\s(“"‘.])[A-Z]\.$/.test(out[out.length - 1])) out[out.length - 1] += " " + s; else out.push(s); return out; }, []);

  function build() {
    stage.textContent = "";
    built = true; driftReady = false;
    const rnd = mulberry32(1996), l = lang();
    const list = [];
    for (const src of DATA) {
      const a = { route: src.route, title: src.title, sub: src.sub, paras: src.paras[l] || src.paras.en };
      src.imgs.forEach((im) => list.push({ kind: "photo", a, im }));
      // a handful of phrases, spread through the article
      const all = [];
      a.paras.forEach((p, pi) => sentences(p).forEach((s) => all.push({ s, pi })));
      const good = all.filter((x) => x.s.length >= 24 && x.s.length <= 120 && /^[A-Z“"‘0-9]/.test(x.s));
      const n = Math.min(matchMedia("(max-width: 639px)").matches ? 3 : 4, good.length);
      for (let k = 0; k < n; k++) { const x = good[Math.floor((k + 0.5) * good.length / n)]; list.push({ kind: "phrase", a, s: x.s, pi: x.pi }); }
    }
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    list.forEach((it) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "exp-item " + it.kind;
      el.dataset.title = it.a.title + (it.a.sub ? " — " + it.a.sub : "");
      if (it.kind === "photo") {
        const im = document.createElement("img");
        const k = 260 / Math.max(it.im.w, it.im.h);
        im.width = Math.round(it.im.w * k); im.height = Math.round(it.im.h * k);
        im.alt = ""; im.decoding = "async"; im.loading = "lazy"; im.draggable = false;
        im.src = it.im.t;
        el.appendChild(im);
        el.setAttribute("aria-label", it.im.alt);
      } else {
        el.textContent = it.s;
      }
      el.tabIndex = -1;
      stage.appendChild(el);
      it.el = el;
    });
    items = list;
  }
  // only what changed is written: fewer style updates per frame, a steadier drift
  const place = (it, x, y, sc, op, z, live) => {
    const el = it.el, c = it.c || (it.c = {});
    op = Math.max(0, Math.min(1, op));
    if (op === 0 && c.op === 0) return;                    // still out of sight: nothing to redraw
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(3)})`;
    const o = op.toFixed(3);
    if (o !== c.o) { el.style.opacity = o; c.o = o; }
    c.op = op;
    if (z !== c.z) { el.style.zIndex = String(z); c.z = z; }
    if (live !== c.live) { el.style.pointerEvents = live ? "auto" : "none"; c.live = live; }
    const ti = live && op > 0.6 ? 0 : -1;
    if (ti !== c.ti) { el.tabIndex = ti; c.ti = ti; }
  };

  // drift: photos and phrases travel in horizontal lanes, right to left. Each lane sits at its own depth (the near ones
  // are bigger and pass faster) and near and far lanes alternate, so things never sit on top of each other.
  // Inside a lane they keep their distance; at the edges of the screen they fade in and out instead of popping.
  let layoutW = 0, layoutH = 0, panY = 0;
  const LANE_Z = [1, 1.5, 1.12, 1.62, 1.25, 1.55];
  function layout(W, H) {
    const small = W < 640, rnd = mulberry32(7);
    const top = 104, usable = Math.max(240, H - top - 100);
    const n = Math.max(3, Math.min(small ? 6 : 5, Math.round(usable / (small ? 122 : 172))));
    const laneH = usable / n;
    const photoK = Math.min(small ? 0.62 : 0.85, (laneH * 1.15) / 260);   // a portrait in a near lane is a little taller than its lane
    const phraseK = small ? 0.84 : 1;
    const lanes = Array.from({ length: n }, (_, i) => ({ Z: LANE_Z[i % LANE_Z.length], y: top + (i + 0.5) * laneH, len: 0, list: [] }));
    // photos and phrases are dealt out to the lanes separately, then woven together inside each lane,
    // so phrases are spread evenly between the photos: never two phrases in a row, never a long run of photos
    const photos = items.filter((it) => it.kind === "photo"), phrases = items.filter((it) => it.kind !== "photo");
    photos.forEach((it, i) => lanes[i % n].list.push(it));
    phrases.forEach((it, i) => lanes[(i + Math.floor(n / 2)) % n].ph = (lanes[(i + Math.floor(n / 2)) % n].ph || []).concat(it));
    for (const lane of lanes) {
      const ph = lane.ph || [], ps = lane.list, total = ps.length + ph.length, seq = [];
      let pi = 0, qi = 0;
      for (let k = 0; k < total; k++) {
        // put the next phrase where its even share falls; photos fill the rest
        const due = ph.length && qi < ph.length && Math.floor(((qi + 0.5) * total) / ph.length) <= k;
        if ((due || pi >= ps.length) && qi < ph.length) seq.push(ph[qi++]); else seq.push(ps[pi++]);
      }
      lane.list = [];
      for (const it of seq) {
        // phrases keep the same size in every lane, so the far ones can still be read
        const k = it.kind === "photo" ? photoK : phraseK * lane.Z;
        const w = (it.kind === "photo" ? it.el.querySelector("img").width : it.el.offsetWidth) * k;
        const h = (it.kind === "photo" ? it.el.querySelector("img").height : it.el.offsetHeight) * k;
        const gap = (small ? 36 : 60) + rnd() * (small ? 110 : 150);
        lane.list.push({ it, k, w, h, at: lane.len + w / 2 });
        lane.len += w + gap;
      }
    }
    for (const lane of lanes) {
      const P = Math.max(lane.len, (W + 400) * (lane.Z + 1.5) + 400);   // long enough to never show the same thing twice
      const start = rnd() * P;
      for (const o of lane.list) {
        const room = Math.max(0, laneH * (o.it.kind === "photo" ? 0.9 : 0.8) - o.h / lane.Z);   // small vertical play, inside the lane (screen px)
        o.it.g = { Z: lane.Z, P, k: o.k, w: o.w, X: start + o.at - W, Y: (lane.y - H / 2 + (rnd() - 0.5) * room) * lane.Z };
      }
    }
    layoutW = W; layoutH = H; panY = 0;
  }
  function driftFrame(dt) {
    const W = stage.clientWidth, H = stage.clientHeight, cx = W / 2, cy = H / 2;
    const iT = intro ? introClock() : 0;
    if (!driftReady || Math.abs(W - layoutW) > 120 || Math.abs(H - layoutH) > 220) { layout(W, H); driftReady = true; }
    if (!open) {
      if (!drag) panV *= Math.pow(0.08, dt);
      // over a photo or a phrase everything around it slows down, gently (it never stops), and picks up again when you leave
      const target = hovered ? 20 : 54;   // slower, never still
      cruise += (target - cruise) * (1 - Math.exp(-dt / (hovered ? 0.24 : 0.55)));
      const v = (cruise + (drag ? 0 : panV)) * (intro ? (intro.swap === Infinity ? 0 : easeIO((iT - intro.swap) / 1.6)) : 1);
      for (const it of items) it.g.X -= v * dt;
    }
    for (const it of items) {
      const g = it.g, d = g.Z - camZ;
      if (d < 0.2) { place(it, -9999, -9999, 0.01, 0, 0, false); continue; }
      const s = 1 / d, hw = (g.w * s) / 2;
      // keep X inside one period, starting just past the left edge: whatever leaves on the left comes back far off on the right
      const X0 = (-hw - 24 - cx) / s;
      g.X = X0 + ((((g.X - X0) % g.P) + g.P) % g.P);
      const x = cx + g.X * s, y = cy + (g.Y + panY) * s;
      const near = Math.max(0, Math.min(1, 1 - (d - 1) / 2));
      const edge = Math.max(0, Math.min(1, Math.min(x + hw, W - (x - hw)) / 90));   // fade in from the right, out to the left
      const op = (d < 0.5 ? (d - 0.2) / 0.3 : 0.45 + 0.55 * near) * edge;
      if (intro) introPlace(it, x, y, s * g.k, op, Math.round(near * 1000), s > 0.45 && edge > 0.5, W, H, iT);
      else place(it, x, y, s * g.k, op, Math.round(near * 1000), s > 0.45 && edge > 0.5);
    }

  }


  // intro, after form.community's "f": the asterisk of the Instagram covers (Inter Display) is on the page as soon as
  // Explore opens, drawn as a loose grain of tiny photographs from the archive. It holds for a moment, alive, then
  // slowly comes apart: each grain glides, on a soft curve, to the place and size of its photograph in the drift,
  // while the rest sift down and fade. Drawn on a canvas, so it stays smooth on phones; at the end the real photos
  // take over exactly where the grains landed. Once per tab (never with reduced motion); ?intro forces it.
  const AST = [[424,652],[581,652],[567,960],[827,793],[905,929],[630,1070],[905,1211],[827,1349],[567,1182],[581,1490],[424,1490],[439,1182],[179,1349],[100,1211],[375,1070],[100,929],[179,793],[439,960]];
  const HOLD = 2.3, TRAVEL = 2.4, STAGGER = 1.3;
  let intro = null;
  const glyphH = (W, H) => Math.min(W * (W < 640 ? 0.78 : 0.56), H * 0.56);
  const easeIO = (x) => { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const easeS = (x) => { x = Math.max(0, Math.min(1, x)); return 0.5 - 0.5 * Math.cos(Math.PI * x); };
  (function introStart() {
    const force = /[?&]intro\b/.test(location.search);
    if (!force && reduceMotion) return;
    try { if (!force && sessionStorage.getItem("ac-intro")) return; sessionStorage.setItem("ac-intro", "1"); } catch (e) {}
    const cv = document.createElement("canvas");
    cv.className = "exp-intro-cv"; cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;z-index:2;pointer-events:none;transition:opacity .7s ease";
    view.appendChild(cv);
    const ctx = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    const W = stage.clientWidth || innerWidth, H = stage.clientHeight || innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the asterisk outline, and a loose, even grain of points inside it (no grid, so the edges stay clean)
    const gh = glyphH(W, H), k = gh / 838, poly = AST.map(([x, y]) => [W / 2 + (x - 502.5) * k, H / 2 - (y - 1071) * k]);
    const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    let area = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]); area = Math.abs(area / 2);
    const size = Math.max(6, gh * (W < 640 ? 0.03 : 0.026));
    const want = Math.min(W < 640 ? 360 : 620, Math.round((area * 0.62) / (size * size)));
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const rnd = mulberry32(2027), P = [], minD = size * 0.92, cell = new Map(), key = (i, j) => i * 100003 + j;
    for (let tries = 0; tries < want * 60 && P.length < want; tries++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0);
      if (!inside(x, y)) continue;
      const ci = Math.floor(x / minD), cj = Math.floor(y / minD);
      let near = false;
      for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1 && !near; b++) {
        const q = cell.get(key(ci + a, cj + b)); if (q && Math.abs(q.x - x) < minD && Math.abs(q.y - y) < minD) near = true;
      }
      if (near) continue;
      const pt = { x, y, ph: rnd() * 6.28, f: 0.7 + rnd() * 0.6, d: rnd(), img: null, tg: null, seen: 0 };
      cell.set(key(ci, cj), pt); P.push(pt);
    }
    intro = { cv, ctx, W, H, size, P, t0: performance.now(), rel: Infinity, swap: Infinity, done: false, atlT: 0 };
    // all the grains come from one small image (assets/explore-atlas.webp, one 40 px tile per photo), so the
    // asterisk is complete from the first frame instead of filling in photo by photo
    const atl = new Image(); atl.decoding = "async"; atl.src = "/assets/explore-atlas.webp";
    Promise.all([fetch("/assets/explore-atlas.json").then((r) => r.json()), atl.decode ? atl.decode() : new Promise((r) => (atl.onload = r))])
      .then(([m]) => {
        if (!intro) return;
        intro.atl = atl; intro.am = m; intro.atlT = (performance.now() - intro.t0) / 1000;
        const r2 = mulberry32(11); P.forEach((p) => { p.ai = Math.floor(r2() * m.srcs.length); });
      })
      .catch(() => { if (intro) intro.atlFail = true; });
    const skip = () => { if (intro && intro.rel === Infinity && intro.ready) intro.rel = Math.max(0.3, (performance.now() - intro.t0) / 1000); };
    view.addEventListener("pointerdown", skip, { once: true });
    requestAnimationFrame(introDraw);
  })();
  // once the archive is in: give every grain a photograph, and the first ones the photographs of the drift
  function setupIntro() {
    if (!intro) return;
    const photos = items.filter((it) => it.kind === "photo");
    if (!photos.length || !intro.P.length) { intro.cv.remove(); intro.done = true; intro = null; view.classList.remove("exp-intro"); return; }
    const bySrc = new Map(photos.map((it) => [it.el.querySelector("img").getAttribute("src"), it]));
    const used = new Set(), rnd = mulberry32(7), spare = photos.slice().sort(() => rnd() - 0.5);
    intro.P.forEach((p) => {
      let it = intro.am && p.ai != null ? bySrc.get(intro.am.srcs[p.ai]) : null;
      if (it && used.has(it)) it = null;
      if (!it && !intro.am) { while (spare.length && used.has(spare[spare.length - 1])) spare.pop(); it = spare.pop() || null; }
      if (it) used.add(it);
      p.it = it; p.img = it ? it.el.querySelector("img") : null;
    });
    intro.ready = true; intro.readyT = (performance.now() - intro.t0) / 1000;
  }
  function introClock() { return (performance.now() - intro.t0) / 1000; }
  function introDraw(now) {
    if (!intro || intro.done) return;
    const I = intro, t = (now - I.t0) / 1000, { ctx, W, H, size, P } = I;
    // the release waits for the photos (most of them) and never comes later than 5 s
    if (I.rel === Infinity && I.ready && ((t > I.atlT + HOLD && (I.atl || I.atlFail)) || t > 4.5)) {
      I.rel = t;
      // only the photographs that will land on screen are fetched now
      P.forEach((p) => { if (p.img && p.it.tg && p.it.tg.op > 0.2) p.img.loading = "eager"; });
    }
    const atlA = I.atl ? Math.min(1, (t - I.atlT) / 0.35) : 0;
    ctx.clearRect(0, 0, W, H);
    let moving = 0;
    const A = I.atl, M = I.am, T = M ? M.t : 0;
    for (const p of P) {
      const ok = p.img && p.img.complete && p.img.naturalWidth;
      // alive while it holds: each grain breathes on its own, by a pixel or two (starting once the page has loaded,
      // so the loading underneath never shows as a hitch)
      const br = I.readyT ? 1.4 * easeS((t - I.readyT) / 0.8) : 0;
      const bx = p.x + Math.sin(t * 1.1 * p.f + p.ph) * br, by = p.y + Math.cos(t * 0.9 * p.f + p.ph) * br;
      const tg = p.it && p.it.tg && p.it.tg.op > 0.2 ? p.it.tg : null;
      const start = I.rel + ((p.y - I.H * 0.2) / I.H) * STAGGER * 0.7 + p.d * STAGGER * 0.5;
      const q = easeS((t - start) / TRAVEL);
      if (q < 1) moving++;
      let x, y, w, h, a;
      if (tg) {
        // a soft curve towards its photograph, growing from a grain into the whole picture
        const bend = Math.sin(Math.PI * q) * size * 3 * (p.d - 0.5);
        x = bx + (tg.x - bx) * q - bend; y = by + (tg.y - by) * q + Math.abs(bend) * 0.5;
        w = size + (tg.w - size) * q; h = size + (tg.h - size) * q; a = 1;
      } else {
        // the others sift down and fade, slowly
        x = bx + (p.d - 0.5) * size * 4 * q; y = by + size * (3 + p.f * 5) * q;
        w = h = size * (1 - 0.3 * q); a = 1 - easeS(q * 1.15);
      }
      if (a <= 0.01) continue;
      // the tile from the atlas, then (for the photos that land) the photograph itself takes over on the way
      const ph = tg && ok ? easeS((q - 0.1) / 0.45) : 0;
      if (A && p.ai != null && ph < 1) {
        ctx.globalAlpha = a * atlA;
        ctx.drawImage(A, (p.ai % M.cols) * T, Math.floor(p.ai / M.cols) * T, T, T, x - w / 2, y - h / 2, w, h);
      } else if (!A && ph < 1 && I.atlFail && ok) {
        const iw = p.img.naturalWidth, ih = p.img.naturalHeight, m = Math.min(iw, ih);
        ctx.globalAlpha = a; ctx.drawImage(p.img, (iw - m) / 2, (ih - m) / 2, m, m, x - w / 2, y - h / 2, w, h);
      }
      if (ph > 0) {
        const iw = p.img.naturalWidth, ih = p.img.naturalHeight, m = Math.min(iw, ih);
        const sw = m + (iw - m) * q, sh = m + (ih - m) * q;
        ctx.globalAlpha = a * ph; ctx.drawImage(p.img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x - w / 2, y - h / 2, w, h);
      }
    }
    ctx.globalAlpha = 1;
    // when every grain has landed, the real photographs take over and the canvas fades away
    if (I.rel !== Infinity && moving === 0 && I.swap === Infinity) { I.swap = t; I.cv.style.opacity = "0"; }
    if (t > I.swap + 1.7) { I.done = true; I.cv.remove(); intro = null; view.classList.remove("exp-intro"); return; }
    requestAnimationFrame(introDraw);
  }
  // while the intro runs, the drift is laid out but held still and hidden; it remembers where each photo will be
  function introPlace(it, x, y, sc, op, z, live, W, H, t) {
    if (it.kind === "photo") { const im = it.el.querySelector("img"); it.tg = { x, y, w: im.width * sc, h: im.height * sc, op }; }
    const k = intro.swap === Infinity ? 0 : easeIO((t - intro.swap) / 0.6);
    place(it, x, y, sc, op * k, z, live && k > 0.95);
  }

  function fullOf(it) {
    if (!it.full) it.full = new Promise((ok) => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => ok(im)); im.onerror = () => ok(null); im.src = it.im.src; });
    return it.full;
  }
  // hovering slows everything down, so it is easy to catch, and starts loading the sharp photo
  stage.addEventListener("pointerover", (e) => {
    const t = e.target.closest(".exp-item");
    if (t && e.pointerType === "mouse") { clearTimeout(leaveT); hovered = t; }
    if (t && t.classList.contains("photo")) fullOf(items.find((x) => x.el === t));
  });
  stage.addEventListener("pointerout", (e) => {
    if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".exp-item")) return;
    clearTimeout(leaveT);
    leaveT = setTimeout(() => { if (!stage.querySelector(".exp-item:hover")) hovered = null; }, 220);
  });
  stage.addEventListener("focusin", (e) => { hovered = e.target.closest(".exp-item"); });
  stage.addEventListener("focusout", () => { hovered = null; });

  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000) * (reduceMotion ? 0.25 : 1); last = now;
    if (!open) driftFrame(dt);   // while a photo or phrase is open the archive behind it stands still: nothing to redraw under the blur
    if (running) raf = requestAnimationFrame(frame);
  }
  function start() { if (!built) { build(); setupIntro(); } if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); } }

  const setHint = () => { if (hint) hint.textContent = HINTS[lang()]; };
  stage.dataset.mode = "drift"; setHint();
  document.addEventListener("ac:lang", () => { setHint(); if (built && !cur) { build(); } });

  /* ---------- moving, flying, clicking ---------- */
  let drag = null, pinch = null, moved = 0;
  const pts = new Map();
  stage.addEventListener("pointerdown", (e) => {
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: camZ }; drag = null; return; }
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), target: e.target.closest(".exp-item") };
    moved = 0;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()], f = Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d;
      camZ = Math.max(-1.5, Math.min(0.85, pinch.c + Math.log(f) * 0.9));
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
    moved += Math.abs(dx) + Math.abs(dy);
    // move the whole field: near things follow your finger, far ones lag behind
    for (const it of items) it.g.X += dx * (1 - camZ);
    panY = Math.max(-stage.clientHeight * 0.18, Math.min(stage.clientHeight * 0.18, panY + dy * (1 - camZ) * 0.4));
    panV = -(dx * (1 - camZ)) / dt * 0.5;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!drag) return;
    const target = drag.target;
    drag = null;
    if (moved < 8 && target) openItem(items.find((x) => x.el === target));
  };
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);
  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    camZ = Math.max(-1.5, Math.min(0.85, camZ - e.deltaY * 0.0011));     // scroll: go deeper into the field
  }, { passive: false });
  stage.addEventListener("keydown", (e) => {
    const t = e.target.closest(".exp-item");
    if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openItem(items.find((x) => x.el === t)); }
  });

  /* ---------- opening a photo or a phrase: it comes towards you, the archive blurs behind it ---------- */
  const veil = ov.querySelector(".exp-veil"), group = ov.querySelector(".exp-group"), media = ov.querySelector(".exp-media");
  const titleEl = ov.querySelector(".exp-title");
  let cur = null, busy = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const box = (el) => el.getBoundingClientRect();
  const at = (r, bw, bh) => `translate(${r.left}px, ${r.top}px) scale(${r.width / bw}, ${r.height / bh})`;
  const atCenter = (r, bw, bh, s) => `translate(${r.left + r.width / 2 - (bw * s) / 2}px, ${r.top + r.height / 2 - (bh * s) / 2}px) scale(${s})`;
  const EASE = "cubic-bezier(.2,.75,.15,1)";
  const DUR = reduceMotion ? 1 : 1;

  function introOf(a) {
    let t = "";
    for (const s of sentences(a.paras[0] || "")) { if (t && (t + " " + s).length > 320) break; t += (t ? " " : "") + s; }
    return t;
  }
  function fill(it) {
    group.className = "exp-group is-" + it.kind;
    titleEl.textContent = it.a.title;
    if (it.a.sub) { const sm = document.createElement("small"); sm.textContent = it.a.sub; titleEl.appendChild(sm); }
    body.textContent = ""; media.textContent = "";
    media.hidden = it.kind !== "photo";
    const add = (parent, text, cls) => { if (!text) return null; const sp = document.createElement("span"); sp.className = cls; sp.textContent = text; parent.appendChild(sp); return sp; };
    if (it.kind === "photo") {
      const p = document.createElement("p"); p.className = "exp-text"; add(p, introOf(it.a), "soft"); body.appendChild(p);
    } else {
      // the paragraph with the phrase, with a little of what comes before and after: only the phrase is sharp
      const paras = it.a.paras, pi = it.pi;
      const before = pi > 0 ? sentences(paras[pi - 1]).slice(-2).join(" ") : "";
      const after = pi < paras.length - 1 ? sentences(paras[pi + 1]).slice(0, 2).join(" ") : "";
      const own = paras[pi], i = Math.max(0, own.indexOf(it.s));
      if (before) { const p = document.createElement("p"); p.className = "exp-text"; p.setAttribute("aria-hidden", "true"); add(p, "… " + before, "blur"); body.appendChild(p); }
      const p = document.createElement("p"); p.className = "exp-text";
      add(p, own.slice(0, i), "blur"); add(p, it.s, "sharp"); add(p, own.slice(i + it.s.length), "blur");
      body.appendChild(p);
      if (after) { const q = document.createElement("p"); q.className = "exp-text"; q.setAttribute("aria-hidden", "true"); add(q, after + " …", "blur"); body.appendChild(q); }
    }
    goLink.href = it.a.route;
  }

  async function openItem(it) {
    if (!it || busy || cur) return;
    busy = true; open = true; cur = it;
    let sharpSrc = null;   // never keep the click waiting: if the sharp photo isn't ready it slips in when it arrives
    if (it.kind === "photo") { const im = await Promise.race([fullOf(it), wait(90)]); if (im) sharpSrc = im.src; }
    fill(it);
    ov.hidden = false; ov.classList.remove("shown"); group.classList.remove("tilted");
    ov.querySelector(".exp-scene").scrollTop = 0;
    const W = innerWidth, H = innerHeight, wide = W >= 760;
    let fly, frames, big = null;
    if (it.kind === "photo") {
      const small = it.el.querySelector("img");
      const k = Math.min((wide ? Math.min(W * 0.5, 720) : W - 32) / it.im.w, (wide ? H * 0.74 : H * 0.46) / it.im.h);
      const tw = Math.round(it.im.w * k), th = Math.round(it.im.h * k);
      big = document.createElement("img");
      big.alt = it.im.alt; big.width = tw; big.height = th; big.src = sharpSrc || small.currentSrc || small.src;
      big.style.opacity = "0";
      media.appendChild(big);
      if (!sharpSrc) fullOf(it).then((im) => { if (im) big.src = im.src; });
      const from = box(small), to = box(big);
      fly = document.createElement("img");
      fly.src = big.src; fly.width = tw; fly.height = th;
      frames = [{ transform: at(from, tw, th) }, { transform: at(to, tw, th) }];
    } else {
      const sharp = body.querySelector(".sharp");
      sharp.style.opacity = "0";
      const from = box(it.el), to = box(sharp);
      const bw = it.el.offsetWidth, bh = it.el.offsetHeight;
      fly = it.el.cloneNode(true);
      const s = parseFloat(getComputedStyle(sharp).fontSize) / parseFloat(getComputedStyle(it.el).fontSize);
      frames = [{ transform: at(from, bw, bh), opacity: 1 }, { opacity: 1, offset: 0.62 }, { transform: atCenter(to, bw, bh, s), opacity: 0 }];
      sharp.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: reduceMotion ? 0 : 520, fill: "forwards" }).finished.then(() => { sharp.style.opacity = ""; }, () => {});
    }
    fly.className = it.kind === "photo" ? "exp-fly" : "exp-fly exp-item phrase";
    fly.removeAttribute("style");
    if (it.kind !== "photo") fly.style.width = it.el.offsetWidth + "px";
    ov.appendChild(fly);
    it.el.style.visibility = "hidden";
    stage.classList.add("dim");
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out", fill: "both" });
    await fly.animate(frames, { duration: reduceMotion ? 1 : 850 * DUR, easing: EASE, fill: "forwards" }).finished.catch(() => {});
    if (big) big.style.opacity = "";
    fly.remove();
    stage.classList.add("blurred");
    ov.classList.add("shown");
    if (!reduceMotion) group.classList.add("tilted");
    busy = false;
    goLink.focus({ preventScroll: true });
  }

  async function closeItem() {
    if (!cur || busy) return;
    busy = true;
    const it = cur;
    stage.classList.remove("blurred");   // under the veil, the archive comes back into focus first, then forward
    ov.classList.remove("shown");
    group.classList.add("closing"); group.classList.remove("tilted");
    await wait(reduceMotion ? 0 : 380);
    group.classList.remove("closing");
    let fly, frames;
    if (it.kind === "photo") {
      const big = media.querySelector("img"), small = it.el.querySelector("img");
      const from = box(big), to = box(small), tw = big.width, th = big.height;
      fly = document.createElement("img");
      fly.src = big.currentSrc || big.src; fly.width = tw; fly.height = th;
      big.style.opacity = "0";
      frames = [{ transform: at(from, tw, th) }, { transform: at(to, tw, th) }];
    } else {
      const sharp = body.querySelector(".sharp");
      const from = box(sharp), to = box(it.el), bw = it.el.offsetWidth, bh = it.el.offsetHeight;
      const s = parseFloat(getComputedStyle(sharp).fontSize) / parseFloat(getComputedStyle(it.el).fontSize);
      fly = it.el.cloneNode(true);
      sharp.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
      frames = [{ transform: atCenter(from, bw, bh, s), opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: at(to, bw, bh), opacity: 1 }];
    }
    fly.className = it.kind === "photo" ? "exp-fly" : "exp-fly exp-item phrase";
    fly.removeAttribute("style");
    fly.style.visibility = "visible";
    if (it.kind !== "photo") fly.style.width = it.el.offsetWidth + "px";
    ov.appendChild(fly);
    stage.classList.remove("dim");
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: "ease-in", fill: "both" });
    await fly.animate(frames, { duration: reduceMotion ? 1 : 750, easing: EASE, fill: "forwards" }).finished.catch(() => {});
    it.el.style.visibility = "";
    fly.remove();
    ov.hidden = true;
    cur = null; open = false; busy = false;
    it.el.focus({ preventScroll: true });
  }

  // the open photo or passage leans a little towards the pointer
  ov.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || reduceMotion) return;
    group.style.setProperty("--mx", ((e.clientX / innerWidth) - 0.5).toFixed(3));
    group.style.setProperty("--my", ((e.clientY / innerHeight) - 0.5).toFixed(3));
  });
  ov.addEventListener("click", (e) => {
    if (e.target.closest(".exp-close") || !e.target.closest(".exp-copy, .exp-media img")) closeItem();
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && cur) closeItem(); });

  fetch("/assets/archive.json").then((r) => r.json()).then((d) => { DATA = d; start(); }).catch(() => {
    if (hint) hint.textContent = lang() === "it" ? "Archivio non disponibile." : "The archive could not be loaded.";
    if (intro) { intro.cv.remove(); intro.done = true; intro = null; view.classList.remove("exp-intro"); }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); } else if (built) start();
  });
})();
