/* Home: one suggested article, only for who arrives from Instagram or TikTok (the article of our latest post,
   assets/now.json) or from a link with ?read=slug (that article). Everyone else sees the home as it is.
   Articles dated in the future are never shown. */
(() => {
  const here = document.currentScript ? document.currentScript.src : "/assets/onward.js";
  const get = (f) => fetch(new URL(f, here)).then((r) => r.json());
  const slug = (u) => String(u || "").replace(/^https?:\/\/[^/]+/, "").replace(/^\/|\.html$/g, "").replace(/\/$/, "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });

  if (!document.body.classList.contains("home")) return;
  {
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

})();
