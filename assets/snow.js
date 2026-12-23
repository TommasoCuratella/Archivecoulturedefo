/* Seasonal: small asterisks falling like snow on the "enter the archive" screen, on the home (logo) and over the top of the Archive page.
   Temporary: it switches itself off after UNTIL; to remove it for good, delete this file and its <script> tags
   (index.html, archive.html). It stays off for visitors who ask for reduced motion. */
(() => {
  const UNTIL = new Date("2027-01-07T00:00:00");
  if (new Date() >= UNTIL) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const mono = getComputedStyle(document.documentElement).getPropertyValue("--mono").trim() || "monospace";

  function snow(host, getHeight, opts) {
    const cv = document.createElement("canvas");
    cv.className = "snow";
    cv.setAttribute("aria-hidden", "true");
    host.appendChild(cv);
    const ctx = cv.getContext("2d");
    let w = 0, h = 0, flakes = [], last = 0, raf = 0;

    const make = (top) => ({
      x: Math.random() * w,
      y: top ? Math.random() * h : -20 - Math.random() * 40,
      s: 8 + Math.random() * 7,                 // size in px
      v: 14 + Math.random() * 22,               // fall speed, px per second
      a: 0.25 + Math.random() * 0.5,            // opacity
      p: Math.random() * Math.PI * 2,           // sway phase
      r: Math.random() * Math.PI,               // rotation
      vr: (Math.random() - 0.5) * 0.6,
    });

    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = host === document.body ? document.documentElement.clientWidth : host.clientWidth;
      h = getHeight();
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cv.style.width = w + "px"; cv.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(opts.max, Math.round((w * h) / opts.density));
      while (flakes.length < n) flakes.push(make(true));
      flakes.length = n;
    }

    function frame(t) {
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#8a8a8a";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const f of flakes) {
        f.y += f.v * dt;
        f.p += dt * 0.8;
        f.r += f.vr * dt;
        const x = f.x + Math.sin(f.p) * 10;
        if (f.y > h + 20) Object.assign(f, make(false));
        // fade out towards the bottom edge of the band, so the snow never ends on a hard line
        const fade = opts.fade ? Math.max(0, Math.min(1, (h - f.y) / (h * 0.35))) : 1;
        ctx.globalAlpha = f.a * fade;
        ctx.font = `300 ${f.s}px ${mono}`;
        ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.r); ctx.fillText("*", 0, 0); ctx.restore();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }

    size();
    addEventListener("resize", size);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { cancelAnimationFrame(raf); last = 0; }
      else raf = requestAnimationFrame(frame);
    });
    raf = requestAnimationFrame(frame);
    return { size, stop: () => { cancelAnimationFrame(raf); cv.remove(); } };
  }

  // the "enter the archive" screen: snow over the whole screen, behind the words
  const gate = document.getElementById("gate");
  if (gate && !gate.hidden) {
    const s = snow(gate, () => gate.clientHeight, { density: 9000, max: 140, fade: false });
    new MutationObserver(() => { if (!gate.isConnected || gate.classList.contains("gone")) s.stop(); })
      .observe(gate, { attributes: true });
  }

  // home, the page with the Archive Coulture logo: snow over the whole screen
  if (document.body.classList.contains("home")) {
    const s = snow(document.body, () => innerHeight, { density: 9000, max: 140, fade: false });
    s.size();
  }

  // Archive: only over the top of the page, from the top down to the search and filters
  const tools = document.querySelector("main.index .tools");
  if (tools && /\/archive(\.html)?\/?$/.test(location.pathname)) {
    const bandH = () => Math.round(tools.getBoundingClientRect().bottom + scrollY + 24);
    const s = snow(document.body, bandH, { density: 7000, max: 110, fade: true });
    s.size();
  }
})();
