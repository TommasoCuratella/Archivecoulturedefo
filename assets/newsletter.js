/* Newsletter: one letter a month, the first Sunday.
   - a line under "Request it" at the end of articles and biographies
   - a small notice that appears once, after someone has really read (60% of an article,
     or 45 s around the site), never on the home, the gate or the newsletter page itself.
     "Not now" hides it for 30 days; after subscribing it never comes back. */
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
      const done = () => { f.hidden = true; root.querySelector(".nl-ok").hidden = false; store.set("ac-nl", "sub"); };
      if (DEMO) { done(); return; }
      fetch(ENDPOINT, { method: "POST", mode: "no-cors", body: new URLSearchParams({ email: em.value, embed: "1", tag: "site" }) })
        .then(done).catch(() => { root.querySelector(".nl-err").hidden = false; });
    });
  }

  // 1. line at the end of articles, right under "Request it"
  const addLine = () => {
    const rq = document.querySelector(".req-line");
    if (!rq || document.querySelector(".nl-line")) return;
    const p = document.createElement("p"); p.className = "nl-line";
    p.innerHTML = 'One letter a month, the first Sunday. <a href="/newsletter">* Newsletter</a>';
    rq.insertAdjacentElement("afterend", p);
  };
  if (!path.startsWith("/newsletter")) { addLine(); setTimeout(addLine, 400); }

  window.acNewsletterForm = (el) => { el.innerHTML = form("nl-page-email"); wire(el); };
  // 2. the notice
  if (noNote) return;
  const st = store.get("ac-nl");
  if (st === "sub" || (st && Date.now() - +st < 30 * 864e5)) return;
  let shown = false;
  const show = () => {
    if (shown) return; shown = true;
    const box = document.createElement("aside");
    box.className = "nl-note"; box.setAttribute("aria-label", "Newsletter");
    box.innerHTML = `<p class="nl-k">* Newsletter</p>
      <p class="nl-t">One letter a month, the first Sunday: the new articles, the runways and the collaborations of the month, in one place.</p>
      ${form("nl-note-email")}
      <button type="button" class="nl-x">Not now</button>`;
    document.body.appendChild(box); wire(box);
    requestAnimationFrame(() => box.classList.add("on"));
    box.querySelector(".nl-x").addEventListener("click", () => {
      store.set("ac-nl", String(Date.now())); box.classList.remove("on"); setTimeout(() => box.remove(), 400);
    });
  };
  const art = document.querySelector("article.story, .story");
  if (art) addEventListener("scroll", () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (max > 0 && scrollY / max > 0.6) show();
  }, { passive: true });
  let spent = +(sessionStorage.getItem("ac-nl-t") || 0);
  const tick = setInterval(() => { spent += 5; try { sessionStorage.setItem("ac-nl-t", spent); } catch (e) {}
    if (spent >= 45) { clearInterval(tick); show(); } }, 5000);
})();
