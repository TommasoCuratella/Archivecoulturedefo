// The gift: two of them, for the first two emails. The order is decided here, on the server.
// Each place is one entry written with onlyIfNew: if two people send at the same instant, only one gets it.
// Emails after the second are never stored. The two addresses are shown at /gift/list, with the same password as /stats.
import { getStore } from "@netlify/blobs";
import { timingSafeEqual, createHash } from "node:crypto";

const EDITION = "2027-01";                          // a new edition = a new name here
const OPENS = "2027-01-01T00:00:00+01:00";          // open from the start of the day of the story
const HOURS = 72;                                   // after this the page closes by itself and sends everyone to the home
const PLACES = 2;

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
    rows += `<p>0${n} &nbsp; ${p ? (esc(p.email) || "(deleted)") + " &nbsp; " + esc(new Date(p.at).toLocaleString("en-GB", { timeZone: "Europe/Rome" })) : "free"}</p>`;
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
