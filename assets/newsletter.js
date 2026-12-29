/* Newsletter: one letter a month, the first Sunday.
   - the subscribe form on /newsletter and on the About page ([data-nl-form])
   - the same form at the end of articles and under the Archive list, inside the page: nothing covers
     the text any more. Once someone subscribes it does not come back. */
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
      };
      if (DEMO) { done(); return; }
      fetch(ENDPOINT, { method: "POST", mode: "no-cors", body: new URLSearchParams({ email: em.value, embed: "1", tag: "site" }) })
        .then(done).catch(() => { root.querySelector(".nl-err").hidden = false; });
    });
  }

  // forms placed in pages (/newsletter, About): <div data-nl-form></div>
  document.querySelectorAll("[data-nl-form]").forEach((el, i) => { el.innerHTML = form("nl-f" + i); wire(el); });

  window.acNewsletterForm = (el) => { el.innerHTML = form("nl-page-email"); wire(el); };
  // 2. the same form at the end of the page, after the reading: under every article and under the Archive list
  if (noNote || store.get("ac-nl") === "sub") return;
  const main = document.querySelector("main.article:not(.about):not(.forms), main.runway-show"), foot = document.querySelector("footer.foot");
  if (!foot || !(main || path === "/archive" || path.endsWith("/archive"))) return;
  const box = document.createElement("aside");
  box.className = "nl-end"; box.setAttribute("aria-label", "Newsletter");
  box.innerHTML = `<div><p class="nl-k">* Newsletter</p>
    <p class="nl-t">One letter a month, the first Sunday: the new articles and runways of the month, and the next collaborations before anyone else.</p></div>
    <div>${form("nl-end-email")}</div>`;
  foot.before(box); wire(box);
})();
