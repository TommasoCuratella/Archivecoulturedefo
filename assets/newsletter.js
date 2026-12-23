/* Newsletter: one letter a month, the first Sunday.
   - the subscribe form on /newsletter and on the About page ([data-nl-form])
   - a small notice: on the Archive page almost at once, elsewhere after real reading
     (60% of an article, or 45 s around the site); never on the home, the gate or /newsletter.
     "Not now" hides it for 10 days; after subscribing it thanks, closes and never comes back. */
(() => {
  const ENDPOINT = "https://buttondown.com/api/emails/embed-subscribe/archivecoulture";
  const DEMO = !/archivecoulture\.com$/.test(location.hostname);    // drafts never send anything
  const path = location.pathname.replace(/\.html$/, "");
  const noNote = path === "/" || path === "/index" || path.startsWith("/newsletter") || !!document.getElementById("gate");
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
                  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  const form = (id) => `
    <form class="nl-form" novalidate>
      <label class="nl-lab" for="${id}">Email</label>
      <input id="${id}" name="email" type="email" required autocomplete="email" placeholder="your@email.com">
      <button type="submit" class="about-btn">Subscribe</button>
    </form>
    <p class="nl-ok" hidden>Thank you. Check your inbox to confirm.${DEMO ? " <span class=\"nl-demo\">(Draft: nothing was sent.)</span>" : ""}</p>
    <p class="nl-err" hidden>Something went wrong. Try again in a moment.</p>`;

  function wire(root) {
    const f = root.querySelector(".nl-form"); if (!f) return;
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const em = f.querySelector("input"); if (!em.checkValidity()) { em.focus(); return; }
      const done = () => {
        f.hidden = true; root.querySelector(".nl-ok").hidden = false; store.set("ac-nl", "sub");
        // the notice thanks, then closes by itself
        if (root.classList.contains("nl-note")) {
          const x = root.querySelector(".nl-x"); if (x) x.hidden = true;
          setTimeout(() => { root.classList.remove("on"); setTimeout(() => root.remove(), 400); }, 2600);
        }
      };
      if (DEMO) { done(); return; }
      fetch(ENDPOINT, { method: "POST", mode: "no-cors", body: new URLSearchParams({ email: em.value, embed: "1", tag: "site" }) })
        .then(done).catch(() => { root.querySelector(".nl-err").hidden = false; });
    });
  }

  // forms placed in pages (/newsletter, About): <div data-nl-form></div>
  document.querySelectorAll("[data-nl-form]").forEach((el, i) => { el.innerHTML = form("nl-f" + i); wire(el); });

  window.acNewsletterForm = (el) => { el.innerHTML = form("nl-page-email"); wire(el); };
  // 2. the notice
  if (noNote) return;
  const st = store.get("ac-nl");
  if (st === "sub" || (st && Date.now() - +st < 10 * 864e5)) return;
  let shown = false;
  const show = () => {
    if (shown) return; shown = true;
    const box = document.createElement("aside");
    box.className = "nl-note"; box.setAttribute("aria-label", "Newsletter");
    box.innerHTML = `<p class="nl-k">* Newsletter</p>
      <p class="nl-t">One letter a month, the first Sunday: the new articles and runways of the month, and the next collaborations before anyone else.</p>
      ${form("nl-note-email")}
      <button type="button" class="nl-x">Not now</button>`;
    document.body.appendChild(box); wire(box);
    requestAnimationFrame(() => box.classList.add("on"));
    box.querySelector(".nl-x").addEventListener("click", () => {
      store.set("ac-nl", String(Date.now())); box.classList.remove("on"); setTimeout(() => box.remove(), 400);
    });
  };
  // on the Archive page it opens almost at once; elsewhere after real reading
  if (path === "/archive") setTimeout(show, 700);
  const art = document.querySelector("article.story, .story");
  if (art) addEventListener("scroll", () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (max > 0 && scrollY / max > 0.6) show();
  }, { passive: true });
  let spent = +(sessionStorage.getItem("ac-nl-t") || 0);
  const tick = setInterval(() => { spent += 5; try { sessionStorage.setItem("ac-nl-t", spent); } catch (e) {}
    if (spent >= 45) { clearInterval(tick); show(); } }, 5000);
})();
