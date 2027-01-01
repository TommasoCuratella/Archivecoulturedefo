// The gift: two of them, for the first two emails. The order is decided here, on the server.
// Each place is one entry written with onlyIfNew: if two people send at the same instant, only one gets it.
// Emails after the second are never stored. The two addresses are shown at /gift/list, with the same password as /stats.
import { getStore } from "@netlify/blobs";
import { timingSafeEqual, createHash } from "node:crypto";

const EDITION = "2027-01";                          // a new edition = a new name here
const OPENS = "2027-01-01T00:00:00+01:00";          // open from the start of the day of the story
const HOURS = 72;                                   // after this the page closes by itself and sends everyone to the home
const PLACES = 2;

// the two emails, ready: at /gift/list each address has a button that opens its own, already written
const BYE = "Thank you for being here,\nGuglielmo and Tommaso\nArchive Coulture\narchivecoulture.com";
const MAIL = {
  1: ["Your gift from Archive Coulture", `Hi,

You were the first to enter your email, so this one is for you.

For your gift we chose our article on Martin Margiela’s Spring/Summer 1990 show, which we are preparing now. When it is ready you will receive it here, complete with text and photographs, before it goes online at the end of January.

We only ask you to keep it to yourself until then. If you feel like telling us what you think of it, just reply to this email: you will be its first reader.

${BYE}`],
  2: ["Your gift: choose one of our next articles", `Hi,

You were the second to enter your email, so you get to choose the subject of one of our next articles.

It can be a show, a collection, a designer, a photographer or a single garment: something you have always wanted to read about, or that you think the archive is missing. Reply to this email with:

1. The subject, and a second choice in case we cannot find enough reliable sources on the first
2. A line on why you chose it, if you like
3. The name you would like us to use when we mention you, and your Instagram if you want it linked

We will do the research and write it, and we will send you the link the day it goes online. Good sources take time, so it may take a few weeks.

${BYE}`],
};
const write = (n, to) => {
  const [su, b] = MAIL[n].map((t) => encodeURIComponent(t.replace(/\n/g, "\r\n")));
  return `<br><a href="${esc(`mailto:${encodeURIComponent(to)}?subject=${su}&body=${b}`)}">Write the email (phone)</a> &nbsp; <a target="_blank" rel="noopener" href="${esc(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${su}&body=${b}`)}">Open in Gmail (computer)</a>`;
};

const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const key = (n) => `${EDITION}/${n}`;

async function list(req, store) {
  const pass = process.env.STATS_PASSWORD || "", auth = req.headers.get("authorization") || "";
  let given = "";
  try { given = atob(auth.replace(/^Basic\s+/i, "")).split(":").slice(1).join(":"); } catch (e) {}
  const h = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (!pass || !auth || !same(given, pass)) return new Response("Password required", { status: 401, headers: { ...h, "WWW-Authenticate": 'Basic realm="Archive Coulture stats", charset="UTF-8"' } });
  // after both have had their email: the addresses go, the places stay taken
  if (req.method === "POST") {
    if (req.headers.get("origin") !== new URL(req.url).origin) return new Response(null, { status: 403 });
    for (let n = 1; n <= PLACES; n++) { const p = await store.get(key(n), { type: "json" }); if (p) await store.setJSON(key(n), { email: "", at: p.at }); }
  }
  let rows = "";
  for (let n = 1; n <= PLACES; n++) {
    const p = await store.get(key(n), { type: "json" });
    rows += `<p>0${n} &nbsp; ${p ? (esc(p.email) || "(deleted)") + " &nbsp; " + esc(new Date(p.at).toLocaleString("en-GB", { timeZone: "Europe/Rome" })) + (p.email ? write(n, p.email) : "") : "free"}</p>`;
  }
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Gift</title><body style="font:14px/1.7 monospace;padding:24px"><p>* Gift, ${EDITION}</p>${rows}<form method="post" onsubmit="return confirm('Delete the two addresses? It cannot be undone.')"><button>Delete the addresses</button></form>`, { headers: { ...h, "Content-Type": "text/html; charset=utf-8" } });
}

export default async (req) => {
  const store = getStore({ name: "gift", consistency: "strong" });
  if (new URL(req.url).pathname === "/gift/list") return list(req, store);
  const now = Date.now(), opens = Date.parse(OPENS);

  const over = now > opens + HOURS * 36e5;
  if (req.method === "GET") {
    if (over) return json({ over });
    let left = PLACES;
    if (now >= opens) for (let n = 1; n <= PLACES; n++) if (await store.get(key(n))) left--;
    return json({ opens, now, left });
  }
  if (req.method !== "POST") return new Response(null, { status: 405 });

  let d;
  try { d = JSON.parse((await req.text()).slice(0, 1000)); } catch (e) { return json({ error: "bad" }, 400); }
  const email = String((d && d.email) || "").trim().toLowerCase();
  if (d.more) return json({ place: 0 });                                              // hidden field: only robots fill it in
  if (email.length > 200 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email)) return json({ error: "email" }, 400);
  if (now < opens) return json({ error: "early", opens, now }, 403);
  if (over) return json({ place: 0 });
  for (let n = 1; n <= PLACES; n++) {
    const { modified } = await store.setJSON(key(n), { email, at: new Date().toISOString() }, { onlyIfNew: true });
    if (modified) return json({ place: n });
    const p = await store.get(key(n), { type: "json" });
    if (p && p.email === email) return json({ place: n });                               // sent twice: still one place
  }
  return json({ place: 0 });
};

export const config = { path: ["/api/gift", "/gift/list"] };
