/* Explore — Index: the whole archive as a field of photographs, out of focus.
   The photograph under the pointer comes into focus, grows and leans towards it, with its title on top;
   when the pointer leaves the field everything comes back into focus. A click opens the article.
   Drift (explore.js) stays one click away. */
(() => {
  const view = document.querySelector(".exp");
  const field = document.querySelector(".exi");
  if (!view || !field) return;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const grid = field.querySelector(".exi-grid");
  const btns = document.querySelectorAll(".exp-modes [data-mode]");
  let built = false, tiles = [], hot = null, raf = 0;

  function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function build(data) {
    const rnd = mulberry32(19);
    const list = [];
    for (const a of data) {
      if (!a.imgs || !a.imgs.length) continue;
      const pick = [a.imgs[0]];
      if (a.imgs.length > 3) pick.push(a.imgs[Math.floor(a.imgs.length / 2)]);
      for (const im of pick) list.push({ a, im });
    }
    // mixed, but never two photographs of the same article side by side
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    // two photographs of the same article stay at least five places apart
    const out = [];
    while (list.length) {
      let k = list.findIndex((x) => !out.slice(-5).some((y) => y.a === x.a));
      if (k < 0) k = 0;
      out.push(list.splice(k, 1)[0]);
    }
    list.push(...out);
    const frag = document.createDocumentFragment();
    list.forEach(({ a, im }, i) => {
      const li = document.createElement("li");
      li.className = "exi-cell";
      li.style.setProperty("--dx", ((rnd() - 0.5) * 34).toFixed(1) + "%");
      li.style.setProperty("--dy", Math.round(rnd() * 70) + "px");
      li.style.setProperty("--w", (58 + Math.round(rnd() * 26)) + "%");
      const link = document.createElement("a");
      link.className = "exi-tile";
      link.href = a.route;
      const img = document.createElement("img");
      img.src = im.t || im.src; img.alt = im.alt || ""; img.loading = i < 12 ? "eager" : "lazy"; img.decoding = "async";
      if (im.w && im.h) { img.width = 520; img.height = Math.round(520 * im.h / im.w); }
      const t = document.createElement("span");
      t.className = "exi-title";
      t.textContent = (a.title || "").replace(/^\*\s*/, "") + (a.sub ? " — " + a.sub : "");
      link.append(img, t);
      li.appendChild(link);
      frag.appendChild(li);
      tiles.push({ li, link, x: 0, y: 0, tx: 0, ty: 0 });
    });
    grid.appendChild(frag);
    if (!reduceMotion) tiles.forEach((t, i) => t.link.animate(
      [{ opacity: 0, filter: "blur(28px)", transform: "translateY(18px)" }, { opacity: 1, filter: "blur(0px)", transform: "none" }],
      { duration: 1100, delay: 120 + Math.min(i, 24) * 55, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }));
    built = true;
  }

  // focus: the field is soft while the pointer is inside it, the tile under the pointer is sharp
  function setHot(t) {
    if (hot === t) return;
    if (hot) { hot.link.classList.remove("on"); hot.tx = hot.ty = 0; }
    hot = t;
    if (hot) hot.link.classList.add("on");
    loop();
  }
  function loop() {
    if (raf) return;
    const step = () => {
      raf = 0; let moving = false;
      for (const t of tiles) {
        t.x += (t.tx - t.x) * 0.14; t.y += (t.ty - t.y) * 0.14;
        if (Math.abs(t.tx - t.x) > 0.1 || Math.abs(t.ty - t.y) > 0.1) moving = true;
        t.link.style.setProperty("--fx", t.x.toFixed(1) + "px");
        t.link.style.setProperty("--fy", t.y.toFixed(1) + "px");
      }
      if (moving) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  if (fine) {
    grid.addEventListener("pointermove", (e) => {
      field.classList.add("soft");
      const link = e.target.closest(".exi-tile");
      const t = link ? tiles.find((x) => x.link === link) : null;
      setHot(t);
      if (t && !reduceMotion) {
        const r = t.li.getBoundingClientRect();
        t.tx = (e.clientX - (r.left + r.width / 2)) * 0.18;
        t.ty = (e.clientY - (r.top + r.height / 2)) * 0.18;
        loop();
      }
    });
    grid.addEventListener("pointerleave", () => { field.classList.remove("soft"); setHot(null); });
  }

  // opening: the others fade, the chosen one grows, then the article
  grid.addEventListener("click", (e) => {
    const link = e.target.closest(".exi-tile");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || reduceMotion) return;
    e.preventDefault();
    field.classList.add("leaving");
    link.classList.add("chosen");
    setTimeout(() => { location.href = link.href; }, 520);
  });
  addEventListener("pageshow", () => { field.classList.remove("leaving"); grid.querySelectorAll(".chosen").forEach((x) => x.classList.remove("chosen")); });

  function mode(m) {
    const idx = m !== "drift";
    document.body.classList.toggle("exi-on", idx);
    field.hidden = !idx;
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === (idx ? "index" : "drift"))));
    if (!idx && window.ACDrift) window.ACDrift();
    try { history.replaceState(null, "", idx ? location.pathname : "#drift"); } catch (e) {}
  }
  btns.forEach((b) => b.addEventListener("click", () => mode(b.dataset.mode)));
  mode(location.hash === "#drift" ? "drift" : "index");

  // if the archive cannot be read, Drift takes over so the page is never empty
  fetch("/assets/archive.json").then((r) => r.json()).then(build).catch(() => mode("drift"));
})();
