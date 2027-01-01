/* The gift: one screen, one field. The order is decided by netlify/functions/gift.mjs, never here. */
(() => {
  const root = document.querySelector("[data-gift]"); if (!root) return;
  const h = root.querySelector("h1"), form = root.querySelector("form"), note = root.querySelector("small"), em = form.email, ask = h.innerHTML, small = note.textContent;
  const DEMO = !/archivecoulture\.com$/.test(location.hostname);      // drafts never send anything
  const API = "/api/gift", two = (n) => String(n).padStart(2, "0");
  let timer = 0, demoPlace = 1;

  const say = (title, text, field) => { h.innerHTML = title; h.classList.toggle("still", !field); note.textContent = text; note.className = ""; form.hidden = !field; };
  const err = (t) => { note.textContent = t; note.className = "err"; };
  const open = () => { clearTimeout(timer); say(ask, small, true); };
  const gone = () => { say("[ both gifts have been claimed ]", "");
    note.innerHTML = 'We are sorry, two readers arrived just before you. Thank you for coming. Don’t miss what comes next in the archive: our newsletter tells you before anyone else.<br><a href="/newsletter">Subscribe to our newsletter</a>'; };
  const mine = (n) => n === 1
    ? say("[ you are the first ]", "Your gift: an article chosen by us, before it is published. We will write to you within a day: check your inbox.")
    : n === 2 ? say("[ you are the second ]", "You got the opportunity to choose the subject of one of our next articles, and you will be mentioned in it. We will write to you within a day: check your inbox.") : gone();
  function soon(opens, skew) {
    const s = Math.ceil((opens - Date.now() - skew) / 1000);
    if (s <= 0) return open();
    say(`[ opens in ${s >= 86400 ? Math.floor(s / 86400) + "d " : ""}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)} ]`, "");
    timer = setTimeout(() => soon(opens, skew), 500);
  }

  em.addEventListener("input", () => { form.classList.toggle("ready", em.value.includes("@")); if (note.className) { note.textContent = small; note.className = ""; } });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!em.checkValidity()) { err("Check the address: the gift is sent there."); em.focus(); return; }
    em.blur();
    if (DEMO) { mine(demoPlace); return; }
    const b = form.querySelector("button"); if (b.disabled) return; b.disabled = true;
    try {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: em.value, more: form.more.value }) }), d = await r.json();
      if (d.error === "email") err("Check the address: the gift is sent there.");
      else if (d.error === "early") soon(d.opens, d.now - Date.now());
      else if (r.ok && "place" in d) mine(d.place);
      else throw 0;
    } catch (x) { err("Something went wrong. Try again in a moment."); }
    b.disabled = false;
  });

  if (DEMO) {
    const p = document.createElement("p"); p.className = "demo";
    p.innerHTML = 'Draft: <button data-n="1">first</button><button data-n="2">second</button><button data-n="0">too late</button>';
    p.addEventListener("click", (e) => { if (e.target.dataset.n) { demoPlace = +e.target.dataset.n; form.reset(); form.classList.remove("ready"); demoPlace ? open() : gone(); } });
    document.body.append(p); return;
  }
  // counted in Stats like every other page, with the name of the story it came from
  try {
    const q = new URLSearchParams(location.search);
    if (localStorage.getItem("ac-me") !== "1") navigator.sendBeacon("/api/hit", JSON.stringify({ p: "/gift", r: document.referrer, s: q.get("utm_source") || "", c: q.get("utm_campaign") || "" }));
    if (location.search) history.replaceState(null, "", location.pathname);
  } catch (e) {}
  fetch(API).then((r) => r.json()).then((d) => { if (d.over) location.replace("/"); else if (d.opens > d.now) soon(d.opens, d.now - Date.now()); else if (!d.left) gone(); }).catch(() => {});
})();
