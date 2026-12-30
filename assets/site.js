/* Archive Coulture — shared behaviour for every page. No libraries. */
(() => {
  const doc = document.documentElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const zoom = () => parseFloat(getComputedStyle(doc).zoom) || 1;   // > 1 on wide screens (see site.css)

  /* ---------- IT / EN for the whole site (remembered per visitor) ---------- */
  const lang = () => (doc.getAttribute("data-lang") === "it" ? "it" : "en");
  function setLang(l) {
    doc.lang = l;
    if (l === "it") doc.setAttribute("data-lang", "it"); else doc.removeAttribute("data-lang");
    $$("[data-set-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setLang === l)));
    $$("[data-ph-en]").forEach((el) => { el.placeholder = el.dataset["ph" + (l === "it" ? "It" : "En")]; });
    $$("[data-aria-it]").forEach((el) => {
      if (!el.dataset.ariaEn) el.dataset.ariaEn = el.getAttribute("aria-label") || "";
      el.setAttribute("aria-label", l === "it" ? el.dataset.ariaIt : el.dataset.ariaEn);
    });
    try { localStorage.setItem("ac-lang", l); } catch (e) {}
    document.dispatchEvent(new CustomEvent("ac:lang", { detail: l }));
  }
  $$("[data-set-lang]").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.setLang)));
  // English only for now: the Italian texts stay in the pages, hidden. To bring Italian back,
  // change ENGLISH_ONLY to false (and remove the matching block at the top of site.css)
  const ENGLISH_ONLY = true;
  setLang(ENGLISH_ONLY ? "en" : lang());
  window.AC = { lang, reduceMotion };

  /* ---------- menu (phones) ---------- */
  const menu = $("#menu"), menuBtn = $(".menu-btn");
  if (menu && menuBtn) {
    $$("li", menu).forEach((li, i) => li.style.setProperty("--i", i));
    const setOpen = (open) => {
      menu.hidden = !open;
      menuBtn.setAttribute("aria-expanded", String(open));
      document.body.classList.toggle("menu-open", open);
      menuBtn.innerHTML = open ? '<span data-l="en">Close</span><span data-l="it" lang="it">Chiudi</span>' : "Menu";
      if (open) $("a", menu).focus({ preventScroll: true });
    };
    menuBtn.addEventListener("click", () => setOpen(menu.hidden));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { setOpen(false); menuBtn.focus(); } });
    matchMedia("(min-width: 760px)").addEventListener("change", (m) => { if (m.matches) setOpen(false); });
  }

  /* ---------- clock ---------- */
  const clocks = $$(".clock");
  if (clocks.length) {
    const p2 = (n) => String(n).padStart(2, "0");
    const tick = () => {
      const d = new Date();
      const t = `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()} — ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
      clocks.forEach((c) => { c.textContent = t; });
    };
    tick(); setInterval(tick, 1000);
  }

  /* ---------- back: return where you came from inside the site, otherwise to the parent page ---------- */
  // every page notes itself in this tab, so Back knows a site page came before it
  // even when the browser sends no referrer (in-app browsers, privacy settings)
  let cameFromSite = false;
  try {
    const cur = sessionStorage.getItem("ac-cur");
    cameFromSite = !!cur && cur !== location.pathname;
    sessionStorage.setItem("ac-cur", location.pathname);
  } catch (err) {}
  $$("[data-back]").forEach((a) => a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    let inside = cameFromSite;
    try { inside = inside || (document.referrer && new URL(document.referrer).origin === location.origin && new URL(document.referrer).pathname !== location.pathname); } catch (err) {}
    if (inside && history.length > 1) { e.preventDefault(); history.back(); }
  }));


  /* a page opened from a link always starts at the top (some browsers, and in-app previews, keep the old scroll);
     going back still returns where you were */
  try {
    const nav = performance.getEntriesByType("navigation")[0];
    if (!location.hash && (!nav || nav.type === "navigate")) {
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      const top = () => window.scrollTo(0, 0);
      top(); requestAnimationFrame(top);
      addEventListener("load", () => { top(); setTimeout(() => { history.scrollRestoration = "auto"; }, 300); }, { once: true });
    }
  } catch (e) {}
  /* ---------- lightbox: a photo opens large; arrows, swipe, Esc ---------- */
  const lb = $(".lightbox");
  let openLightbox = () => {};
  if (lb) {
    const big = $("img", lb), count = $(".lb-count", lb), prev = $(".lb-prev", lb), next = $(".lb-next", lb), close = $(".lb-close", lb);
    let set = [], k = 0, opener = null;
    const show = () => {
      const im = set[k];
      big.src = im.currentSrc || im.src; big.alt = im.alt || "";
      count.textContent = set.length > 1 ? String(k + 1).padStart(2, "0") + " / " + String(set.length).padStart(2, "0") : "";
      prev.hidden = next.hidden = set.length < 2;
    };
    openLightbox = (imgs, n) => {
      set = imgs; k = n; opener = document.activeElement; show();
      const from = set[k].getBoundingClientRect();
      lb.classList.add("fade"); lb.hidden = false;
      document.body.style.overflow = "hidden";
      close.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        lb.classList.remove("fade");
        const to = big.getBoundingClientRect();
        if (reduceMotion || !to.width || !from.width) return;
        // the photo grows from where it sits on the page
        big.animate([
          { transform: `translate(${(from.left + from.width / 2 - (to.left + to.width / 2)) / zoom()}px, ${(from.top + from.height / 2 - (to.top + to.height / 2)) / zoom()}px) scale(${from.width / to.width})` },
          { transform: "none" },
        ], { duration: 420, easing: "cubic-bezier(.23, 1, .32, 1)" });
      });
    };
    const shut = () => {
      lb.classList.add("fade");
      setTimeout(() => { lb.hidden = true; lb.classList.remove("fade"); big.removeAttribute("src"); document.body.style.overflow = ""; if (opener && opener.focus) opener.focus({ preventScroll: true }); }, 200);
    };
    const step = (d) => { k = (k + d + set.length) % set.length; show(); };
    lb.addEventListener("click", (e) => { if (e.target === lb || close.contains(e.target)) shut(); });
    big.addEventListener("click", () => { if (set.length > 1) step(1); else shut(); });
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    window.addEventListener("keydown", (e) => {
      if (lb.hidden) return;
      if (e.key === "Escape") shut();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Tab") { // keep focus inside
        const f = [close, prev, next].filter((b) => !b.hidden);
        const i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        return;
      } else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    let sx = null;
    lb.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40 && set.length > 1) step(dx < 0 ? 1 : -1);
    });
  }
  // interview pages: IT / EN changes the language of the interview only, not of the site; it opens in the original language
  document.querySelectorAll(".interview-page").forEach((pg) => {
    const btns = [...pg.querySelectorAll("[data-qa-set]")];
    btns.forEach((b) => b.addEventListener("click", () => {
      pg.setAttribute("data-qa-lang", b.dataset.qaSet);
      btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
  });
  window.ACOpenLightbox = (imgs, n) => openLightbox(imgs, n);   // used by the Available pages
  // a gallery page (the shooting): every photograph opens in the lightbox
  document.querySelectorAll("[data-gallery]").forEach((g) => {
    const imgs = [...g.querySelectorAll("img")];
    imgs.forEach((im, n) => im.addEventListener("click", () => openLightbox(imgs, n)));
    addEventListener("load", () => setTimeout(() => imgs.forEach((im) => { im.loading = "eager"; }), 200), { once: true });
  });
  // "Full lookbook": opens the article's photographs in the lightbox, from the first
  document.querySelectorAll("[data-lookbook]").forEach((a) => a.addEventListener("click", (e) => {
    if (window.ACOpenLook) { e.preventDefault(); window.ACOpenLook(0); return; }
    const imgs = [...document.querySelectorAll(".strip .ph img")];
    if (!imgs.length) return;
    e.preventDefault(); openLightbox(imgs, 0);
  }));


  /* ---------- a film opens large, with its sound; Esc or a click outside closes it ---------- */
  const SOUND = (on) => on ? '<span data-l="en">Sound on</span><span data-l="it" lang="it">Audio acceso</span>' : '<span data-l="en">Sound off</span><span data-l="it" lang="it">Audio spento</span>';
  // a YouTube clip opened on the page, large, from a given second to another (data-yt, data-yt-start, data-yt-end);
  // the link itself still leads to YouTube at the right minute if the player can't open
  function openClip(a) {
    const id = a.dataset.yt, s = parseInt(a.dataset.ytStart || "0", 10), e = parseInt(a.dataset.ytEnd || "0", 10);
    const box = document.createElement("div");
    box.className = "film clip fade";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", a.textContent.trim() || "Video");
    const q = "autoplay=1&rel=0&playsinline=1&modestbranding=1" + (s ? "&start=" + s : "") + (e ? "&end=" + e : "");
    box.innerHTML = '<div class="clip-frame"><iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + "?" + q + '" title="' + (a.textContent.trim() || "Video").replace(/"/g, "") + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>'
      + '<button type="button" class="film-close"><span data-l="en">Close</span><span data-l="it" lang="it">Chiudi</span></button>'
      + '<a class="clip-out" href="' + a.href + '" target="_blank" rel="noopener">YouTube &nearr;</a>';
    const cls = $(".film-close", box);
    document.body.appendChild(box);
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => box.classList.remove("fade"));
    cls.focus({ preventScroll: true });
    const shut = () => {
      box.classList.add("fade");
      removeEventListener("keydown", key, true);
      setTimeout(() => { box.remove(); document.body.style.overflow = ""; a.focus({ preventScroll: true }); }, 220);
    };
    const key = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); shut(); } };
    addEventListener("keydown", key, true);
    box.addEventListener("click", (ev) => { if (ev.target === box || cls.contains(ev.target)) shut(); });
  }
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest("a[data-yt]");
    if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
    ev.preventDefault(); openClip(a);
  });

  // a film from a link (Tapes, a runway's "Video of the runway"): it opens large and clean, like the films in the articles —
  // Close, the sound, and a hairline under the film that shows where you are (click it to jump); a click on the film pauses it.
  // Under it, a way on to the article or the show (data-page); the link itself still leads to the file
  function openLongFilm(a) {
    const box = document.createElement("div");
    box.className = "film film-long fade";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", a.getAttribute("aria-label") || "Film");
    const pg = a.dataset.page && a.dataset.page !== location.pathname ? a.dataset.page : "";
    box.innerHTML = '<div class="fl-wrap"><video playsinline preload="auto"></video>'
      + '<div class="fl-bar" role="slider" aria-label="Position" tabindex="0"><span class="fl-fill"></span></div>'
      + '<div class="fl-row"><span class="fl-time">0:00</span>'
      + (pg ? '<a class="fl-page" href="' + pg + '"' + (/^https?:/.test(pg) ? ' target="_blank" rel="noopener"' : '') + '>' + (a.dataset.pageLabel || "") + ' &rarr;</a>' : "") + '</div></div>'
      + '<button type="button" class="film-close"><span data-l="en">Close</span><span data-l="it" lang="it">Chiudi</span></button>'
      + '<button type="button" class="vid-sound film-sound" aria-pressed="true">' + SOUND(true) + '</button>';
    const v = $("video", box), cls = $(".film-close", box), snd = $(".film-sound", box);
    const bar = $(".fl-bar", box), fill = $(".fl-fill", box), time = $(".fl-time", box);
    // the film as large as the screen allows, whatever its shape (old 4:3 tapes, 16:9, portrait).
    // It takes its size straight away from the poster (or 16:9), so it never opens small while the file is still loading
    const wrap = $(".fl-wrap", box);
    let ratio = 16 / 9;
    const fit = () => {
      if (v.videoWidth) ratio = v.videoWidth / v.videoHeight;
      const small = innerWidth < 760, maxW = innerWidth / zoom() - (small ? 0 : 140), maxH = innerHeight / zoom() - (small ? 190 : 170);
      wrap.style.width = Math.round(Math.min(maxW, maxH * ratio)) + "px";
      v.style.aspectRatio = String(ratio);
    };
    v.addEventListener("loadedmetadata", fit);
    addEventListener("resize", fit);
    if (a.dataset.poster) {
      v.poster = a.dataset.poster;
      const pi = new Image();
      pi.onload = () => { if (!v.videoWidth && pi.naturalWidth) { ratio = pi.naturalWidth / pi.naturalHeight; fit(); } };
      pi.src = a.dataset.poster;
    }
    v.preload = "auto";
    v.src = a.getAttribute("href");
    fit();
    document.body.appendChild(box);
    document.body.style.overflow = "hidden";
    v.muted = false;
    const mute = () => { v.muted = true; snd.setAttribute("aria-pressed", "false"); snd.innerHTML = SOUND(false); };
    v.play().catch(() => { mute(); v.play().catch(() => {}); });
    // some phones refuse to start a film with sound: if it has not started after a moment, it starts without sound
    let held = false;
    setTimeout(() => { if (v.paused && !held && box.isConnected) { mute(); v.play().catch(() => {}); } }, 1200);
    requestAnimationFrame(() => box.classList.remove("fade"));
    cls.focus({ preventScroll: true });
    const mmss = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
    // moving along the film: the line and the time follow the hand at once, the picture catches up as soon as it can.
    // Only the last point asked for counts, so going back and forth never piles up requests
    let want = null, drag = false;
    const show = (t) => {
      fill.style.transform = "scaleX(" + Math.min(1, t / v.duration).toFixed(4) + ")";
      time.textContent = mmss(t) + " / " + mmss(v.duration);
    };
    const loaded = (t) => { for (let i = 0; i < v.buffered.length; i++) if (t >= v.buffered.start(i) && t <= v.buffered.end(i)) return true; return false; };
    const send = () => {
      if (want === null || v.seeking) return;
      const t = want; want = null;
      // a part not downloaded yet: the nearest whole picture is enough, it arrives much sooner than the exact one
      if (v.fastSeek && (drag || !loaded(t)) && Math.abs(t - v.currentTime) > 12) v.fastSeek(t); else v.currentTime = t;
    };
    const go = (t) => { if (!v.duration) return; want = Math.max(0, Math.min(v.duration - .1, t)); show(want); send(); };
    v.addEventListener("seeking", () => bar.classList.add("wait"));
    v.addEventListener("seeked", () => { if (want !== null) send(); else { bar.classList.remove("wait"); if (!drag) show(v.currentTime); } });
    v.addEventListener("timeupdate", () => { if (v.duration && !drag && !v.seeking && want === null) show(v.currentTime); });
    const at = (e) => { const r = bar.getBoundingClientRect(); go((e.clientX - r.left) / r.width * v.duration); };
    bar.addEventListener("pointerdown", (e) => { if (e.button) return; drag = true; try { bar.setPointerCapture(e.pointerId); } catch (x) {} at(e); });
    bar.addEventListener("pointermove", (e) => { if (drag) at(e); });
    const drop = () => { drag = false; };
    bar.addEventListener("pointerup", drop); bar.addEventListener("pointercancel", drop);
    bar.addEventListener("keydown", (e) => {
      const from = want !== null ? want : v.currentTime;
      if (e.key === "ArrowRight") go(from + 10); else if (e.key === "ArrowLeft") go(from - 10); else return; e.preventDefault();
    });
    v.addEventListener("click", () => { held = true; v.paused ? v.play() : v.pause(); });
    snd.addEventListener("click", () => { v.muted = !v.muted; snd.setAttribute("aria-pressed", String(!v.muted)); snd.innerHTML = SOUND(!v.muted); });
    const shut = () => {
      box.classList.add("fade");
      removeEventListener("keydown", key, true);
      removeEventListener("resize", fit);
      setTimeout(() => { v.pause(); v.removeAttribute("src"); v.load(); box.remove(); document.body.style.overflow = ""; a.focus({ preventScroll: true }); }, 220);
    };
    const key = (e) => {
      if (e.key === "Escape") { e.preventDefault(); shut(); }
      else if (e.key === " " && e.target === document.body || e.key === " " && box.contains(e.target) && e.target.tagName !== "BUTTON") { e.preventDefault(); v.paused ? v.play() : v.pause(); }
    };
    addEventListener("keydown", key, true);
    box.addEventListener("click", (e) => { if (e.target === box || cls.contains(e.target)) shut(); });
  }
  // a link to Tapes with #film-id (e.g. "See the runway" on a piece in Available) opens that film straight away
  if (location.hash.length > 1) {
    const fa = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (fa && fa.matches("a[data-film]")) setTimeout(() => openLongFilm(fa), 300);
  }
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest("a[data-film]");
    if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
    ev.preventDefault(); openLongFilm(a);
  });

  function openFilm(small) {
    const box = document.createElement("div");
    box.className = "film fade";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", small.getAttribute("aria-label") || "Film");
    box.innerHTML = '<video loop playsinline></video>'
      + '<button type="button" class="film-close"><span data-l="en">Close</span><span data-l="it" lang="it">Chiudi</span></button>'
      + '<button type="button" class="vid-sound film-sound" aria-pressed="true">' + SOUND(true) + '</button>';
    const v = $("video", box), snd = $(".film-sound", box), cls = $(".film-close", box);
    v.src = small.currentSrc || small.src; v.poster = small.poster;
    try { v.currentTime = small.currentTime || 0; } catch (e) {}
    v.muted = false;
    small.muted = true;
    const inlineBtn = small.parentElement.querySelector(".vid-sound");
    if (inlineBtn) { inlineBtn.setAttribute("aria-pressed", "false"); inlineBtn.innerHTML = SOUND(false); }
    document.body.appendChild(box);
    document.body.style.overflow = "hidden";
    v.play().catch(() => { v.muted = true; snd.setAttribute("aria-pressed", "false"); snd.innerHTML = SOUND(false); v.play().catch(() => {}); });
    requestAnimationFrame(() => box.classList.remove("fade"));
    cls.focus({ preventScroll: true });
    const shut = () => {
      box.classList.add("fade");
      removeEventListener("keydown", key, true);
      setTimeout(() => { v.pause(); box.remove(); document.body.style.overflow = ""; small.focus && small.focus({ preventScroll: true }); }, 220);
    };
    const key = (e) => { if (e.key === "Escape") { e.preventDefault(); shut(); } };
    addEventListener("keydown", key, true);
    box.addEventListener("click", (e) => { if (e.target === box || e.target === cls || cls.contains(e.target)) shut(); });
    snd.addEventListener("click", () => { v.muted = !v.muted; snd.setAttribute("aria-pressed", String(!v.muted)); snd.innerHTML = SOUND(!v.muted); });
    v.addEventListener("click", () => { v.muted = !v.muted; snd.setAttribute("aria-pressed", String(!v.muted)); snd.innerHTML = SOUND(!v.muted); });
  }

  /* ---------- article photographs: column on desktop, swipe strip on phones ---------- */
  $$("[data-strip]").forEach((strip) => {
    const figs = $$(".ph", strip), imgs = figs.map((f) => $("img", f)).filter(Boolean);   // a film in the strip is not a photo
    // the photographs further down load as soon as the page is ready, so they are already there when you scroll to them.
    // one at a time, in order: a dozen large photographs asked for at once stall each other on a phone connection
    const chase = (im) => {                       // a photograph that did not arrive is asked for again, at most twice
      const n = Number(im.dataset.tries || 0);
      if (n >= 2) return;
      im.dataset.tries = String(n + 1);
      im.src = im.getAttribute("src").split("?")[0] + "?r=" + Date.now();
    };
    imgs.forEach((im) => im.addEventListener("error", () => chase(im)));
    const eager = () => setTimeout(() => {
      const rest = imgs.filter((im) => im.loading === "lazy");
      const next = () => {
        const im = rest.shift();
        if (!im) return;
        if (im.complete && im.naturalWidth) return next();
        const on = () => { im.removeEventListener("load", on); im.removeEventListener("error", on); next(); };
        im.addEventListener("load", on); im.addEventListener("error", on);
        im.loading = "eager";
        if (im.complete) on();
      };
      next(); next();                             // two in flight, so one slow photograph does not hold up the rest
    }, 200);
    if (document.readyState === "complete") eager(); else addEventListener("load", eager, { once: true });
    addEventListener("load", () => imgs.forEach((im) => { if (im.complete && !im.naturalWidth) chase(im); }), { once: true });
    imgs.forEach((im, n) => {
      im.addEventListener("click", () => { if (im.dataset.look && window.ACOpenLook) window.ACOpenLook(Number(im.dataset.look)); else openLightbox(imgs, n); });
    });
    // a film plays silently on a loop; clicking it (or its label) turns the sound on and off
    $$(".vid", strip).forEach((fig) => {
      const v = $("video", fig), btn = $(".vid-sound", fig);
      const label = () => {
        btn.setAttribute("aria-pressed", String(!v.muted));
        btn.innerHTML = v.muted ? '<span data-l="en">Sound off</span><span data-l="it" lang="it">Audio spento</span>' : '<span data-l="en">Sound on</span><span data-l="it" lang="it">Audio acceso</span>';
      };
      const toggle = () => { v.muted = !v.muted; if (v.paused) v.play().catch(() => {}); label(); };
      v.addEventListener("click", () => openFilm(v));
      btn.addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
      v.play().catch(() => {});
      label();
    });
    strip.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const n = Math.max(0, Math.round(strip.scrollLeft / (figs[0].offsetWidth + 8))); openLightbox(imgs, Math.min(n, imgs.length - 1)); }
    });
    // arrive as they come into view (already visible ones are left alone)
    if ("IntersectionObserver" in window && !reduceMotion) {
      const io = new IntersectionObserver((entries) => entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.remove("wait"); io.unobserve(en.target); }
      }), { rootMargin: "0px 0px -6% 0px", threshold: 0.01 });
      const vh = innerHeight, vw = innerWidth;
      figs.forEach((f, i) => {
        const r = f.getBoundingClientRect();
        if (i > 0 && (r.top > vh * 0.9 || r.left > vw * 0.9)) { f.classList.add("wait"); io.observe(f); }
      });
    }
    // phones: which photo is in view
    const count = strip.parentElement.querySelector(".strip-count b");
    if (count) {
      let raf = 0;
      strip.addEventListener("scroll", () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const w = figs[0].offsetWidth + 8;
          const n = Math.min(figs.length, Math.round(strip.scrollLeft / w) + 1);
          count.textContent = String(n).padStart(2, "0");
        });
      }, { passive: true });
    }
  });

  /* ---------- the text column stays in view while the photographs scroll ---------- */
  const side = $("[data-side]");
  if (side) {
    const fit = () => { side.style.setProperty("--stick", Math.min(0, doc.clientHeight - side.offsetHeight) + "px"); };
    fit();
    addEventListener("resize", fit);
    document.addEventListener("ac:lang", fit);
    if (document.fonts) document.fonts.ready.then(fit);
  }

  /* ---------- carousel pages (Helmut Lang Ads, designers) ---------- */
  $$("[data-show]").forEach((show) => {
    const track = $(".track", show), slides = $$(".slide", show);
    const imgs = slides.map((s) => $("img", s));
    // each photo takes its size from its width/height before it loads (see site.css), so Safari never leaves it at zero
    imgs.forEach((im) => {
      const w = Number(im.getAttribute("width")), h = Number(im.getAttribute("height"));
      if (w && h) { im.style.aspectRatio = w + " / " + h; im.style.setProperty("--r", String(h / w)); im.style.setProperty("--h", h + "px"); }
    });
    const single = slides.length < 2;
    const cur = $(".cur", show), playBtn = $(".play", show);
    const SLIDE_MS = 4500;
    let i = 0, last = performance.now(), paused = reduceMotion;
    // on phones only the current photo is shown (see site.css); on larger screens the strip moves with transform
    const phone = matchMedia("(max-width: 759px)");
    const place = () => {
      if (phone.matches) { track.style.transform = ""; return; }
      const sl = slides[i];
      track.style.transform = "translateX(" + Math.round(show.clientWidth / 2 - (sl.offsetLeft + sl.offsetWidth / 2)) + "px)";
    };
    const mark = () => {
      slides.forEach((sl, n) => { sl.classList.toggle("on", n === i); sl.setAttribute("aria-hidden", String(n !== i)); });
      if (cur) cur.textContent = String(i + 1).padStart(2, "0");
    };
    const go = (k) => {
      i = (k + slides.length) % slides.length;
      mark(); retry(imgs[i]); place(); last = performance.now();
    };
    const setPaused = (p) => {
      paused = p; last = performance.now();
      if (!playBtn) return;
      playBtn.setAttribute("aria-pressed", String(p));
      playBtn.innerHTML = p ? '<span data-l="en">Play</span><span data-l="it" lang="it">Avvia</span>' : '<span data-l="en">Pause</span><span data-l="it" lang="it">Pausa</span>';
    };
    if (!single) {
      $(".prev", show).addEventListener("click", () => { go(i - 1); setPaused(true); });
      $(".next", show).addEventListener("click", () => { go(i + 1); setPaused(true); });
      playBtn.addEventListener("click", () => setPaused(!paused));
      setPaused(paused);
    }
    // a film in the strip opens as a film (the document click handler), the photos open in the lightbox
    slides.forEach((sl, n) => sl.addEventListener("click", (ev) => {
      const film = sl.querySelector("a[data-film]");
      if (n !== i) { if (film) { ev.preventDefault(); ev.stopPropagation(); } go(n); setPaused(true); }
      else if (film) setPaused(true);
      else openLightbox(imgs, n);
    }));
    // iPhone Safari never loads "lazy" photos that sit off-screen inside the moving track: load them all now,
    // and if one fails, ask for it again when it comes into view
    // a photo that did not arrive is asked for again at a fresh address (Safari keeps a failed answer for the same one), at most twice
    const again = (im) => {
      const n = Number(im.dataset.tries || 0);
      if (n >= 2) return;
      im.dataset.tries = String(n + 1);
      im.src = im.getAttribute("src").split("?")[0] + "?r=" + Date.now();
    };
    imgs.forEach((im) => { im.loading = "eager"; im.addEventListener("load", place); im.addEventListener("error", () => again(im)); });
    const retry = (im) => { if (im && im.complete && !im.naturalWidth) again(im); };
    addEventListener("load", () => { imgs.forEach(retry); place(); }, { once: true });
    addEventListener("resize", place);
    let sx = null;
    show.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    show.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40) { go(i + (dx < 0 ? 1 : -1)); setPaused(true); }
    });
    window.addEventListener("keydown", (e) => {
      if (single || /INPUT|TEXTAREA/.test(e.target.tagName) || (lb && !lb.hidden)) return;
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
    });
    // [n] in the text shows that image
    $$(".story .ref").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      go(Number(a.dataset.slide) - 1); setPaused(true);
      scrollTo({ top: Math.max(0, show.getBoundingClientRect().top + scrollY - 20), behavior: reduceMotion ? "auto" : "smooth" });
    }));
    go(0);
    if (!single) setInterval(() => {
      if (paused || document.hidden || (lb && !lb.hidden)) { last = performance.now(); return; }
      const r = show.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) { last = performance.now(); return; }
      if (performance.now() - last > SLIDE_MS) go(i + 1);
    }, 250);
  });

  /* ---------- designer timelines: a dot opens its details, one at a time ---------- */
  $$(".htl").forEach((t) => {
    const btns = $$(".htl-line button", t), infos = $$(".htl-info", t), hint = $(".htl-hint", t);
    btns.forEach((b) => b.addEventListener("click", () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      btns.forEach((x) => x.setAttribute("aria-expanded", String(open && x === b)));
      infos.forEach((x) => { x.hidden = !(open && x.dataset.i === b.dataset.i); });
      if (hint) hint.hidden = open;
    }));
  });

  /* ---------- archive: search (titles and the full text of every article), sort, category ---------- */
  const rowsEl = $("#rows");
  if (rowsEl) {
    const input = $("#q"), none = $(".none"), countEl = $(".count");
    const norm = (t) => (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const rows = $$(".row", rowsEl).map((li) => ({ li, text: norm(li.textContent + " " + li.dataset.title) }));
    rows.forEach((r, i) => r.li.style.setProperty("--i", i));
    // the staggered entrance is for opening the page: once you start clicking, the filtered list shows at once
    document.addEventListener("click", () => rowsEl.classList.add("quick"), { once: true, capture: true });
    const total = rows.filter((r) => !r.li.dataset.only).length;
    let cat = "all", full = null, onlyDesigner = "";
    const rf = { brand: "", year: "" };                     // Runways: by brand, by year of the show, or both together
    const rfOf = (li) => ({ brand: (li.dataset.title || "").split(" - ")[0].trim(), year: String(parseInt(li.dataset.order, 10) || "") });
    const loadFull = () => {
      if (full) return full;
      full = fetch("/assets/archive.json").then((r) => r.json()).then((data) => {
        for (const a of data) {
          const r = rows.find((x) => x.li.dataset.route === a.route);
          if (r) r.text += " " + norm([a.title, a.sub, ...a.paras.en, ...a.paras.it].join(" "));
        }
      }).catch(() => {});
      return full;
    };
    function filter() {
      const words = norm(input.value).split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const r of rows) {
        // from a designer's page: only that designer's own articles (by their credits), not every text that names them
        const byDesigner = onlyDesigner && norm(input.value).trim() === onlyDesigner;
        const inCat = (!r.li.dataset.only || r.li.dataset.only === cat)   // data-only: a show listed in Runways alone (its article is already in the list)
          && (cat === "all" || r.li.dataset.cat === cat || (cat === "runway" && r.li.dataset.sub === "runway"));
        const v = cat === "runway" ? rfOf(r.li) : null;
        const inShow = !v || ((!rf.brand || v.brand === rf.brand) && (!rf.year || v.year === rf.year));
        const ok = inCat && inShow && (byDesigner ? norm(r.li.dataset.designer) === onlyDesigner : words.every((w) => r.text.includes(w)));
        r.ok = ok; if (ok) shown++;
      }
      none.hidden = shown > 0;
      // "no results — propose it": the search goes with you to the Propose page
      const pl = $("a[data-propose]", none);
      if (pl) { pl.dataset.base = pl.dataset.base || pl.getAttribute("href"); const v = input.value.trim(); pl.href = pl.dataset.base + (v ? "?q=" + encodeURIComponent(v) : ""); }
      countEl.textContent = words.length || cat !== "all"
        ? (lang() === "it" ? `${shown} di ${total}` : `${shown} of ${total}`) : "";
      // a new search or category starts again from the first page
      if (!keepPage) page = 1;
      keepPage = false;
      paginate();
    }
    // pages: at most PER articles at a time, in the order on screen; the number buttons sit under the list
    const PER = 15, pager = $(".pager");
    let page = 1, keepPage = false;
    try { page = Math.max(1, parseInt(new URLSearchParams(location.search).get("page"), 10) || 1); keepPage = page > 1; } catch (e) {}
    function paginate() {
      const okRows = $$(".row", rowsEl).filter((li) => rows.find((r) => r.li === li).ok !== false);
      const pages = Math.max(1, Math.ceil(okRows.length / PER));
      page = Math.min(page, pages);
      const from = (page - 1) * PER, to = from + PER;
      rows.forEach((r) => { r.li.hidden = true; });
      okRows.forEach((li, n) => { li.hidden = n < from || n >= to; });
      if (pager) {
        pager.hidden = pages < 2;
        pager.innerHTML = pages < 2 ? "" :
          '<span class="seg-l"><span data-l="en">Page</span><span data-l="it" lang="it">Pagina</span></span> ' +
          Array.from({ length: pages }, (_, n) => `<button type="button" data-page="${n + 1}" aria-pressed="${n + 1 === page}">${String(n + 1).padStart(2, "0")}</button>`).join(" / ");
      }
      try {
        const u = new URL(location.href);
        if (page > 1) u.searchParams.set("page", page); else u.searchParams.delete("page");
        history.replaceState(history.state, "", u.pathname + u.search + u.hash);
      } catch (e) {}
      document.dispatchEvent(new Event("ac:rows"));
    }
    if (pager) pager.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-page]");
      if (!b) return;
      page = Number(b.dataset.page); paginate();
      const top = rowsEl.getBoundingClientRect().top + scrollY - 120;
      if (scrollY > top) scrollTo({ top, behavior: "auto" });
    });
    // the other pages are fetched quietly once this one is ready, so changing page shows its photos at once:
    // the small thumbnails on phones, the large preview on computers
    const warm = () => {
      const big = matchMedia("(hover: hover) and (min-width: 960px)").matches;
      $$(".row", rowsEl).forEach((li) => {
        const t = $(".row-thumb", li), a = $("a[data-peek]", li);
        if (!big && t) { t.loading = "eager"; }
        if (big && a) { const im = new Image(); im.decoding = "async"; im.src = a.dataset.peek; }
      });
    };
    addEventListener("load", () => (window.requestIdleCallback || setTimeout)(warm, { timeout: 1500 }), { once: true });
    // Runways on their own read as a timeline: by the year and season of the show (data-order, 1998.1 = S/S 1998,
    // 2002.2 = F/W 2002), oldest first. Leaving Runways brings back the order chosen with Sort
    let sortMode = "date";
    const orig = new Map(rows.map((r, i) => [r.li, i]));   // ties keep the page's own order
    function sort(mode) {
      if (mode) sortMode = mode;
      const byShow = cat === "runway";
      const lis = $$(".row", rowsEl);
      lis.sort((a, b) => (byShow
        ? (parseFloat(a.dataset.order) || 9999) - (parseFloat(b.dataset.order) || 9999)
        : sortMode === "az"
        ? a.dataset.title.localeCompare(b.dataset.title, "en", { sensitivity: "base" })
        : b.dataset.date.localeCompare(a.dataset.date)) || orig.get(a) - orig.get(b));
      lis.forEach((li) => rowsEl.appendChild(li));
      $$("[data-sort]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sort === sortMode)));
      page = 1; paginate();
    }
    input.addEventListener("focus", loadFull, { once: true });
    input.addEventListener("input", () => { filter(); loadFull().then(filter); });
    input.addEventListener("keydown", (e) => { if (e.key === "Escape") { input.value = ""; filter(); } });
    $$("[data-sort]").forEach((b) => b.addEventListener("click", () => sort(b.dataset.sort)));
    // categories stay folded away: they appear only when "Category" is clicked.
    // First level: All / Fashion / Art / Designers → / Photographers →. Fashion opens its own line (All / Fashion / Runways);
    // All brings the first level back; Runways adds "Filter by Brand / Year"
    const catBtns = $$("button[data-cat]"), catToggle = $(".seg-toggle"), catOpts = $("#cats"), catCur = $(".seg-cur");
    const lvRoot = $('.cat-lv[data-lv="root"]'), lvFashion = $('.cat-lv[data-lv="fashion"]'), catBrand = $(".cat-brand");
    const inFashion = () => cat === "fashion" || cat === "runway";
    // the lists are read from the shows on the page, so a new show brings its own brand and year.
    // A choice with no show for the other filter stays visible but cannot be picked
    const shows = rows.filter((r) => r.li.dataset.sub === "runway").map((r) => rfOf(r.li));
    const paintRf = (open) => {
      if (!catBrand) return;
      ["brand", "year"].forEach((k) => {
        const other = k === "brand" ? "year" : "brand", box = $("#rf-" + k), t = $(`.rf-t[data-rf="${k}"]`), n = $(".rf-n", t);
        n.dataset.base = n.dataset.base || n.innerHTML;
        n.innerHTML = rf[k] || n.dataset.base;
        t.classList.toggle("on", !!rf[k]);
        t.setAttribute("aria-expanded", String(open === k));
        box.hidden = open !== k;
        const all = [...new Set(shows.map((x) => x[k]).filter(Boolean))].sort();
        box.innerHTML = ['<button type="button" data-v="" aria-pressed="' + !rf[k] + '"><span data-l="en">All</span><span data-l="it" lang="it">Tutti</span></button>',
          ...all.map((v) => `<button type="button" data-v="${v}" aria-pressed="${v === rf[k]}"${shows.some((x) => x[k] === v && (!rf[other] || x[other] === rf[other])) ? "" : " disabled"}>${v}</button>`)].join(" / ");
      });
      $(".rf-clear", catBrand).hidden = !(rf.brand || rf.year);
    };
    if (catBrand) catBrand.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.rf) { paintRf(b.getAttribute("aria-expanded") === "true" ? "" : b.dataset.rf); return; }
      const back = b.classList.contains("rf-clear") ? "brand" : b.closest(".rf-opts").id.slice(3);
      if (b.classList.contains("rf-clear")) rf.brand = rf.year = ""; else rf[back] = b.dataset.v;
      paintRf(""); filter();
      $(`.rf-t[data-rf="${back}"]`).focus({ preventScroll: true });
    });
    const setLevel = () => {
      if (lvRoot && lvFashion) { lvRoot.hidden = inFashion(); lvFashion.hidden = !inFashion(); }
      if (catBrand) { catBrand.hidden = cat !== "runway"; if (cat !== "runway") { rf.brand = rf.year = ""; } paintRf(""); }
      catBtns.forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.cat === cat)));
    };
    const setCats = (open) => {
      if (!catToggle) return;
      catToggle.setAttribute("aria-expanded", String(open));
      catOpts.hidden = !open;
      catCur.hidden = open || cat === "all";
      const on = catBtns.find((x) => x.dataset.cat === cat);
      if (on) catCur.innerHTML = cat === "runway" ? catBtns.find((x) => x.dataset.cat === "fashion").innerHTML + " / " + on.innerHTML : on.innerHTML;
    };
    if (catToggle) {
      catToggle.addEventListener("click", () => setCats(catOpts.hidden));
      catOpts.addEventListener("keydown", (e) => { if (e.key === "Escape") { setCats(false); catToggle.focus(); } });
    }
    catBtns.forEach((b) => b.addEventListener("click", () => {
      const was = cat;
      cat = b.dataset.cat;
      if ((was === "runway") !== (cat === "runway")) sort();
      setLevel(); filter();
      // Fashion and Runways keep the menu open (their own line, and the brand index link), and so does All on the
      // Fashion line (it brings the first line back); the others close it
      if (!inFashion() && !b.closest('[data-lv="fashion"]')) setCats(false);
    }));
    document.addEventListener("ac:lang", filter);
    // arriving from a designer's page (archive?designer=Hedi+Slimane): the name is in the search bar and the list shows
    // that designer's articles; archive?q=… is a plain search
    let q0 = "", d0 = "";
    try { const sp = new URLSearchParams(location.search); q0 = sp.get("q") || ""; d0 = sp.get("designer") || ""; } catch (e) {}
    if (d0) { input.value = d0; onlyDesigner = norm(d0).trim(); filter(); }
    else if (q0) { input.value = q0; filter(); loadFull().then(() => { keepPage = true; filter(); }); }
    else filter();
  }

  /* ---------- runways, one show: a look opens large with its close-ups under it (they open large too);
     "Run the show" plays every photo in order, 1, 1.1, 2, 2.1 … ---------- */
  const looksEl = $("[data-looks]"), lv = $(".look-view");
  if (looksEl && lv) {
    const btns = $$(".look-open", looksEl), big = $(".lv-big", lv), pair = $(".lv-pair", lv);
    const cnt = $(".lv-count", lv), prev = $(".lv-prev", lv), next = $(".lv-next", lv), close = $(".lv-close", lv), play = $(".lv-play", lv);
    const desc = $(".lv-desc", lv);
    const looks = btns.map((b) => [b.dataset.full].concat(b.dataset.details ? b.dataset.details.split("|") : []));
    const seq = []; looks.forEach((l, i) => l.forEach((_, j) => seq.push([i, j])));   // every photo, in order
    const SHOW_MS = 2600;
    let k = 0, part = 0, opener = null, timer = 0;
    const PLAY = '<span data-l="en">Run the show</span><span data-l="it" lang="it">Fai sfilare</span>';
    const PAUSE = '<span data-l="en">Pause</span><span data-l="it" lang="it">Pausa</span>';
    // the looks around the one on screen are fetched and decoded ahead, so fast arrows never wait on the network;
    // the big photo only changes once the new one is ready, and a newer request always wins over an older one
    const ready = new Map();
    const fetchImg = (u) => {
      if (!ready.has(u)) { const im = new Image(); im.src = u; ready.set(u, (im.decode ? im.decode() : new Promise((ok) => { im.onload = ok; })).catch(() => {})); }
      return ready.get(u);
    };
    const around = () => { for (const d of [1, -1, 2, -2, 3]) { const l = looks[(k + d + looks.length) % looks.length]; l.forEach(fetchImg); } };
    let want = 0;
    const setBig = (u) => {
      const t = ++want;
      fetchImg(u).then(() => { if (t === want) big.src = u; });
      if (!big.getAttribute("src")) big.src = u;
    };
    const show = () => {
      const l = looks[k]; part = Math.min(part, l.length - 1);
      setBig(l[part]); around();
      big.alt = $("img", btns[k]).alt + (part ? " — close-up" : "");
      // the photos of this look, under the big one: the full look, then its close-ups
      if (l.length > 1) {
        pair.innerHTML = l.map((src, j) => `<button type="button" class="lv-thumb" data-j="${j}" aria-pressed="${j === part}" aria-label="${j ? "Close-up " + j : "Full look"}"><img src="${src}" alt=""></button>`).join("");
        pair.hidden = false;
      } else { pair.innerHTML = ""; pair.hidden = true; }
      cnt.textContent = String(k + 1).padStart(2, "0") + " / " + String(looks.length).padStart(2, "0");
      prev.hidden = next.hidden = looks.length < 2;
      if (desc) { const d = document.querySelector(`.lv-descs [data-desc="${btns[k].dataset.desc}"]`); desc.innerHTML = d ? d.innerHTML : ""; desc.scrollTop = 0; }
    };
    const stop = () => { clearInterval(timer); timer = 0; play.innerHTML = PLAY; play.setAttribute("aria-pressed", "false"); };
    const advance = () => {
      let at = seq.findIndex(([i, j]) => i === k && j === part);
      if (at >= seq.length - 1) { stop(); return; }   // the show ends on the last photo
      [k, part] = seq[at + 1]; show();
    };
    const start = () => { clearInterval(timer); timer = setInterval(advance, SHOW_MS); play.innerHTML = PAUSE; play.setAttribute("aria-pressed", "true"); };
    const open = (i, run) => {
      k = i; part = 0; opener = document.activeElement; show();
      lv.classList.add("fade"); lv.hidden = false; document.body.style.overflow = "hidden";
      document.body.classList.add("lv-on");
      close.focus({ preventScroll: true });
      requestAnimationFrame(() => lv.classList.remove("fade"));
      if (run && !reduceMotion) start(); else stop();
    };
    const shut = () => {
      stop(); lv.classList.add("fade"); document.body.classList.remove("lv-on");
      setTimeout(() => { lv.hidden = true; lv.classList.remove("fade"); big.removeAttribute("src"); document.body.style.overflow = ""; if (opener && opener.focus) opener.focus({ preventScroll: true }); }, 200);
    };
    const step = (d) => { stop(); k = (k + d + looks.length) % looks.length; part = 0; show(); };
    btns.forEach((b, i) => b.addEventListener("click", () => open(i, false)));
    $$("[data-run]").forEach((b) => b.addEventListener("click", () => open(0, true)));
    window.ACOpenLook = (i, j) => { open(Math.max(0, Math.min(i, looks.length - 1)), false); if (j) { part = Math.min(j, looks[k].length - 1); show(); } };
    // a lookbook page: every photo in a grid opens its look (front or back) in the viewer
    $$("[data-open-look]").forEach((b) => b.addEventListener("click", () => window.ACOpenLook(Number(b.dataset.openLook), Number(b.dataset.openPart || 0))));
    play.addEventListener("click", () => (timer ? stop() : start()));
    pair.addEventListener("click", (e) => { const t = e.target.closest(".lv-thumb"); if (t) { stop(); part = Number(t.dataset.j); show(); } });
    // clicking the big photo goes on to the next one: the close-ups of the look, then the next look
    big.addEventListener("click", () => { stop(); if (part < looks[k].length - 1) { part++; show(); } else step(1); });
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    close.addEventListener("click", shut);
    lv.addEventListener("click", (e) => { if (e.target === lv || e.target.classList.contains("lv-stage")) shut(); });
    window.addEventListener("keydown", (e) => {
      if (lv.hidden) return;
      if (e.key === "Escape") shut();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowDown") { stop(); part = Math.min(part + 1, looks[k].length - 1); show(); }
      else if (e.key === "ArrowUp") { stop(); part = Math.max(part - 1, 0); show(); }
      else if (e.key === " ") { timer ? stop() : start(); }
      else return;
      e.preventDefault();
    });
    let sx = null;
    lv.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    lv.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40 && looks.length > 1) step(dx < 0 ? 1 : -1);
    });
  }

  /* ---------- runways, one brand: filter the shows by designer, season and year ---------- */
  const rwList = $("[data-runways]");
  if (rwList) {
    const rws = $$(".row", rwList), sel = { designer: "", season: "", year: "" };
    const none = $(".none"), countEl = $(".count");
    const apply = () => {
      let shown = 0;
      for (const li of rws) {
        const ok = (!sel.designer || li.dataset.designer === sel.designer) && (!sel.season || li.dataset.season === sel.season) && (!sel.year || li.dataset.year === sel.year);
        li.hidden = !ok; if (ok) shown++;
      }
      none.hidden = shown > 0;
      const any = sel.designer || sel.season || sel.year;
      countEl.textContent = any ? (lang() === "it" ? `${shown} di ${rws.length}` : `${shown} of ${rws.length}`) : "";
      document.dispatchEvent(new Event("ac:rows"));
    };
    $$("button[data-f]").forEach((b) => b.addEventListener("click", () => {
      sel[b.dataset.f] = b.dataset.v;
      $$(`button[data-f="${b.dataset.f}"]`).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      apply();
    }));
    document.addEventListener("ac:lang", apply);
  }

  /* ---------- indexes: the photograph of the entry in focus sits on the right.
     At rest it shows the first entry; on hover it changes and follows the pointer, then settles back ---------- */
  const peek = $(".peek");
  const links = $$("[data-peek]");
  if (peek && links.length && matchMedia("(hover: hover) and (min-width: 960px)").matches) {
    const pic = $("img", peek);
    const list = links[0].closest(".letters") || links[0].closest(".rows") || links[0].parentElement;   // the whole index (Designers has one list per letter)
    let y = 0, ty = 0, raf = 0, current = null;
    const loop = () => {
      y += (ty - y) * (reduceMotion ? 1 : 0.14);
      peek.style.setProperty("--y", y.toFixed(1) + "px");
      raf = Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    const restY = () => Math.max(70, list.getBoundingClientRect().top / zoom() + 5);
    const aim = (cy) => {
      const h = peek.offsetHeight || 300;
      ty = cy === null ? restY() : Math.max(70, Math.min(doc.clientHeight - h - 50, cy / zoom() - h / 2));
      if (!raf) raf = requestAnimationFrame(loop);
    };
    // every photograph is fetched and decoded ahead, one after the other, so changing entry is instant
    const ready = new Map();
    const preload = (src) => {
      if (ready.has(src)) return ready.get(src);
      const im = new Image(); im.decoding = "async"; im.src = src;
      const p = (im.decode ? im.decode() : new Promise((ok) => { im.onload = ok; })).catch(() => {});
      ready.set(src, p); return p;
    };
    const queue = links.map((a) => a.dataset.peek);
    const next = () => { const s = queue.shift(); if (s) preload(s).then(() => setTimeout(next, 30)); };
    (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(next);
    let ask = 0;
    const showOf = (a) => {
      if (current === a) return;
      current = a;
      const w = +a.dataset.peekW || 4, h = +a.dataset.peekH || 5, src = a.dataset.peek, n = ++ask;
      const put = () => {
        if (n !== ask) return;                     // the pointer has already moved on: keep only the latest
        pic.width = 400; pic.height = Math.round(400 * h / w);
        pic.src = src; pic.alt = "";
        if (!reduceMotion) pic.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 140, easing: "ease-out" });
      };
      put();                                       // straight away (instant if ready); and again once decoded, if still wanted
      preload(src).then(put);
    };
    // rest: the first entry, at the height of the list
    showOf(links[0]);
    y = ty = restY(); peek.style.setProperty("--y", y + "px");
    requestAnimationFrame(() => peek.classList.add("on"));
    // follow the entry under the pointer on every move (fast moves skip enter events), and while the page scrolls under a still pointer
    let px = -1, py = -1, inside = false, sraf = 0;
    const under = () => { const el = inside && document.elementFromPoint(px, py); const a = el && el.closest && el.closest("[data-peek]"); if (a && list.contains(a)) { showOf(a); aim(py); } };
    list.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      px = e.clientX; py = e.clientY; inside = true;
      const a = e.target.closest && e.target.closest("[data-peek]");
      if (a) { showOf(a); aim(e.clientY); }
    });
    addEventListener("scroll", () => { if (inside && !sraf) sraf = requestAnimationFrame(() => { sraf = 0; under(); }); }, { passive: true });
    links.forEach((a) => a.addEventListener("focus", () => { showOf(a); aim(a.getBoundingClientRect().top + 8); }));
    list.addEventListener("pointerleave", () => { inside = false; aim(null); });
    addEventListener("resize", () => aim(null));
    // the first visible entry after a search or a change of order
    document.addEventListener("ac:rows", () => { const f = $$("[data-peek]").find((a) => !a.closest(".row").hidden); if (f) showOf(f); peek.classList.toggle("on", !!f); aim(null); });
  }
})();

// Visit counter (our own, netlify/functions/hit.mjs): one tiny request per page view, no cookies, nothing personal.
// It counts only on the real domain, never on drafts or previews. Results: archivecoulture.com/stats
(() => {
  try {
    if (!/(^|\.)archivecoulture\.com$/.test(location.hostname)) return;
    // our own phones and computers are left out: opening /stats once on a device marks it
    try { if (localStorage.getItem("ac-me") === "1") return; } catch (e) {}
    const q = new URLSearchParams(location.search);
    const data = JSON.stringify({ p: location.pathname, r: document.referrer, s: q.get("utm_source") || "", c: q.get("utm_campaign") || "" });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/hit", data))) fetch("/api/hit", { method: "POST", body: data, keepalive: true }).catch(() => {});
    // once counted, the link tags are removed from the address bar, so shared links stay clean
    if (q.has("utm_source") || q.has("utm_campaign")) {
      ["utm_source", "utm_medium", "utm_campaign"].forEach((k) => q.delete(k));
      history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
    }
    // how long the page stayed in view and how far down the text was read: sent once, when the visitor leaves
    const text = document.querySelector(".story"); let secs = 0, far = 0, sent = false;
    const look = () => { const r = text ? text.getBoundingClientRect() : null, d = document.documentElement;
      const k = r && r.height ? (innerHeight - r.top) / r.height : (scrollY + innerHeight) / d.scrollHeight;
      far = Math.max(far, Math.min(1, Math.max(0, k))); };
    addEventListener("scroll", look, { passive: true }); look();
    setInterval(() => { if (!document.hidden) secs++; }, 1000);
    const leave = () => { if (sent || !navigator.sendBeacon) return; sent = true;
      navigator.sendBeacon("/api/hit", JSON.stringify({ t: "read", p: location.pathname, n: Math.min(secs, 1800), d: Math.floor(far * 4) * 25 })); };
    addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); });
  } catch (e) {}
})();

/* ---------- articles with several presentations: the tabs above the photographs choose which one is shown ---------- */
(function () {
  const nav = document.querySelector("[data-pres-nav]");
  if (!nav) return;
  const tabs = [...nav.querySelectorAll("[data-pres]")], panes = [...document.querySelectorAll(".pres[id]")];
  const cap = nav.querySelector(".pres-cap"), gal = nav.closest(".art-gallery");
  const show = (id, jump) => {
    const pane = panes.find((p) => p.id === id);
    if (!pane) return;
    panes.forEach((p) => { p.hidden = p !== pane; });
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.pres === id)));
    if (cap) cap.innerHTML = pane.dataset.cap || "";
    pane.querySelectorAll("img").forEach((im) => { im.loading = "eager"; });
    const strip = pane.querySelector("[data-strip]"); if (strip) strip.scrollLeft = 0;
    if (jump && gal) {
      const y = gal.getBoundingClientRect().top + scrollY;
      if (jump === "always" || scrollY > y) scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    if (jump && history.replaceState) history.replaceState(history.state, "", location.pathname + location.search + "#" + id);
  };
  tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.pres, true)));
  document.querySelectorAll("[data-pres-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); show(a.dataset.presGo, "always"); }));
  const first = location.hash.slice(1);
  show(panes.some((p) => p.id === first) ? first : panes[0].id, false);
})();

/* end of every article: is there a show we should document? */
(() => {
  const main = document.querySelector("main.article, main.runway-show");
  if (!main || main.classList.contains("about") || main.classList.contains("forms")) return;
  if (main.hasAttribute("data-no-request") || /\/(designers|photographers)\//.test(location.pathname)) return;   // only at the end of articles, not on biographies
  const cr = main.querySelector(".credits");
  if (!cr || document.querySelector(".req-line")) return;
  const p = document.createElement("p");
  p.className = "req-line";
  p.innerHTML = 'Is there a show we should document? <a href="/request">* Request it</a>';
  cr.insertAdjacentElement("afterend", p);
})();


/* newsletter form at the end of articles; "Read next" and the article shown on the home (onward.js) */
["newsletter.js", "onward.js"].forEach((f) => { const me = document.querySelector('script[src*="site.js"]'), s = document.createElement("script"); s.src = me ? me.src.replace(/site\.js.*$/, f) : "/assets/" + f; s.defer = true; document.head.appendChild(s); });
