// Private stats page: archivecoulture.com/stats — password in the Netlify environment variable STATS_PASSWORD.
import { getStore } from "@netlify/blobs";
import { timingSafeEqual, createHash } from "node:crypto";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const NAMES = { direct: "Direct / link without a source", internal: "Inside the site", google: "Google", "other-search": "Other search engines",
  instagram: "Instagram", tiktok: "TikTok", "ig-bio": "Instagram · link in bio", "ig-story": "Instagram · story",
  "ig-post": "Instagram · post", "tiktok-bio": "TikTok · link in bio", facebook: "Facebook", ai: "AI assistants" };
const name = (s) => NAMES[s] || s;
// older or app-added tags: Instagram adds ?utm_source=ig to shared links, ChatGPT adds utm_source=chatgpt.com
const norm = (s) => s === "ig" ? "instagram" : /^chatgpt/.test(s || "") ? "chatgpt" : s;
NAMES.chatgpt = "ChatGPT";
function askPassword(msg) {
  return new Response(msg || "Password required", { status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Archive Coulture stats", charset="UTF-8"', "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

export default async (req) => {
  const pass = process.env.STATS_PASSWORD || "";
  if (!pass) return new Response("Set the STATS_PASSWORD environment variable on Netlify first.", { status: 503, headers: { "X-Robots-Tag": "noindex" } });
  const auth = req.headers.get("authorization") || "";
  let given = "";
  try { given = atob(auth.replace(/^Basic\s+/i, "")).split(":").slice(1).join(":"); } catch (e) {}
  if (!auth || !same(given, pass)) return askPassword();

  const url = new URL(req.url);
  const days = [7, 30, 90, 365].includes(+url.searchParams.get("days")) ? +url.searchParams.get("days") : 30;
  const store = getStore("visits");
  const span = days <= 90 ? days * 2 : days;                     // the period before, to compare (not for a whole year)
  const D = { days, now: Date.now(), perDay: [], prev: null, sources: {}, campaigns: {}, pages: {}, heat: Array.from({ length: 7 }, () => Array(24).fill(0)) };
  const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false });
  let pv = 0, pa = 0;
  const today = new Date();
  const keysOf = async (day) => (await store.list({ prefix: day + "/" })).blobs;
  const list = [];
  for (let i = 0; i < span; i++) list.push(new Date(today.getTime() - i * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }));
  const all = [];
  for (let i = 0; i < list.length; i += 20) all.push(...await Promise.all(list.slice(i, i + 20).map(keysOf)));   // 20 days at a time
  list.forEach((day, i) => {
    const blobs = all[i];
    if (i >= days) {                                              // previous period: totals only
      for (const b of blobs) { pv++; if (b.key.split("/")[1] !== "internal") pa++; }
      return;
    }
    const row = { d: day, v: 0, a: 0, c: {} };
    const wd = (new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7;   // Monday = 0
    for (const b of blobs) {
      // key: day / source / campaign / page / id — the id starts with the time of the visit
      const parts = b.key.split("/");
      const src = norm(parts[1]), camp = parts[2];
      let p = parts.slice(3, -1).join("/");
      try { p = decodeURIComponent(p); } catch (e) {}
      if (!p.startsWith("/")) p = "/" + p;
      p = p.replace(/\/{2,}/g, "/"); if (p.length > 1) p = p.replace(/\/$/, "");
      row.v++;
      const pg = D.pages[p] || (D.pages[p] = { v: 0, e: 0, s: {} });
      pg.v++;
      if (src === "internal") continue;
      row.a++; pg.e++; pg.s[src] = (pg.s[src] || 0) + 1;
      D.sources[src] = (D.sources[src] || 0) + 1;
      const id = parts[parts.length - 1], ts = parseInt(id.slice(0, -6), 36);
      if (ts > 1.6e12) D.heat[wd][+hourFmt.format(new Date(ts)) % 24]++;
      if ((camp && camp !== "-") || /^(ig|tiktok)-/.test(src)) {
        const k = (camp && camp !== "-" ? camp : "") + "|" + src;
        D.campaigns[k] = (D.campaigns[k] || 0) + 1; row.c[k] = (row.c[k] || 0) + 1;
      }
    }
    D.perDay.unshift(row);                                          // oldest → newest
  });
  // reading: for each page, [seconds in view, percent of the text reached] of every visit
  D.reads = {};
  const rs = getStore("reads");
  for (let i = 0; i < days; i += 20) for (const { blobs } of await Promise.all(list.slice(i, Math.min(i + 20, days)).map((day) => rs.list({ prefix: day + "/" }))))
    for (const b of blobs) { const k = b.key.split("/"); let p = k[1]; try { p = decodeURIComponent(p); } catch (e) {} if (p.length > 1) p = p.replace(/\/$/, ""); (D.reads[p] || (D.reads[p] = [])).push([+k[2], +k[3]]); }
  if (span > days) D.prev = { v: pv, a: pa };
  D.names = NAMES;
  const json = JSON.stringify(D).replace(/</g, "\\u003c");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Stats — Archive Coulture</title>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/stats.css"></head><body>
<main id="st" aria-busy="true"></main>
<script>window.STATS=${json};</script><script src="/assets/stats.js"></script></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
};

export const config = { path: "/stats" };
