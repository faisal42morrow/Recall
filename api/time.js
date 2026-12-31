// Time tracker: entry sync, the read-only status page, the iOS Shortcut hook and the push nudges.
// Uses the same Upstash Redis and SYNC_KEY as the rest of the site, no new environment variables.
// The status and hook links carry their own tokens (derived from SYNC_KEY), so neither link reveals the key.
const crypto = require("crypto");
const webpush = require("web-push");
const T = require("../time/core.js");
const S = require("../tracker/score.js");
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const P = "recall:time:", SUBS = P + "push", VAPID = P + "vapid", NUDGED = P + "nudged";
const IST = 330 * 60000;

async function redis(cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const token = (purpose) => crypto.createHmac("sha256", process.env.SYNC_KEY).update("time:" + purpose).digest("hex").slice(0, 24);

// entries are bucketed by the month in their id, so only recent months are ever read
const bucket = (id) => P + "e:" + id.slice(0, 6);
const months = (now) => { const d = new Date(now + IST), m = (x) => x.toISOString().slice(0, 7).replace("-", ""); return [m(d), m(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)))]; };
async function load(now) {
  const db = {};
  for (const m of months(now)) {
    const flat = (await redis(["HGETALL", P + "e:" + m])) || [];
    for (let i = 0; i < flat.length; i += 2) db[flat[i]] = JSON.parse(flat[i + 1]);
  }
  return db;
}
async function save(db, ids) { for (const id of ids) await redis(["HSET", bucket(id), id, JSON.stringify(db[id])]); }

function clean(id, x) {
  const num = (v) => typeof v === "number" && isFinite(v) && v > 0;
  if (!/^\d{6}-[a-z0-9]{6,24}$/.test(id) || !x || !T.isCode(x.c) || !num(x.s) || !num(x.ts) || !(x.e == null || (num(x.e) && x.e >= x.s))) return null;
  const r = { id, c: x.c, s: x.s, e: x.e == null ? null : x.e, ts: x.ts };
  if (x.del) r.del = 1;
  if (Number.isInteger(x.t) && x.t > 0 && x.t <= 1440) r.t = x.t;
  return r;
}

async function vapid() {
  let v = await redis(["GET", VAPID]);
  if (!v) { await redis(["SET", VAPID, JSON.stringify(webpush.generateVAPIDKeys()), "NX"]); v = await redis(["GET", VAPID]); }
  return JSON.parse(v);
}
async function push(title, body) {
  const flat = (await redis(["HGETALL", SUBS])) || [];
  const v = await vapid();
  let sent = 0;
  for (let i = 0; i < flat.length; i += 2) {
    try {
      await webpush.sendNotification(JSON.parse(flat[i + 1]), JSON.stringify({ title, body }), { vapidDetails: { subject: "https://careviser.vercel.app", publicKey: v.publicKey, privateKey: v.privateKey }, TTL: 600, urgency: "high" });
      sent++;
    } catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await redis(["HDEL", SUBS, flat[i]]); }
  }
  return sent;
}

function statusOf(db, now) {
  const day = Math.floor((now + IST) / T.DAY) * T.DAY - IST, t = T.totals(db, day, day + T.DAY, now), r = T.running(db);
  let self = 0, cls = 0, waste = 0;
  Object.keys(t).forEach((c) => { const k = T.key(c); if (k === "AU" || /^(R|SP)_/.test(k)) self += t[c]; else if (/^C_/.test(k)) cls += t[c]; else if (k === "DS") waste += t[c]; });
  const i = r && T.info(r.c);
  return { now, current: r ? { name: i.name, icon: i.icon, color: i.color, since: r.s } : null, self, cls, waste };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.SYNC_KEY || !URL_ || !TOKEN) return res.status(500).json({ error: "server not configured" });
  const q = req.query || {}, now = Date.now(), owner = req.headers["x-sync-key"] === process.env.SYNC_KEY;
  try {
    let body = req.body;
    if (typeof body === "string") body = JSON.parse(body || "{}");

    if (q.do === "status") {
      if (!owner && q.t !== token("status")) return res.status(401).json({ error: "bad link" });
      return res.status(200).json(statusOf(await load(now), now));
    }
    if (q.do === "now") { // plain text for Shortcuts (wake check): "Sleep", another category name, or "Not tracking"
      if (!owner && q.t !== token("status")) return res.status(401).send("Bad link");
      const r = T.running(await load(now));
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.status(200).send(r ? T.info(r.c).name : "Not tracking");
    }
    if (q.do === "start" || q.do === "back") { // iOS Shortcut: app opened / closed
      if (q.t !== token("hook")) return res.status(401).json({ error: "bad link" });
      const c = q.c || "DS";
      if (!T.isCode(c)) return res.status(400).json({ error: "unknown category" });
      const db = await load(now);
      const changed = T[q.do](db, c, now);
      await save(db, changed);
      const r = T.running(db), limit = S.LEAKS[T.key(c)];
      if (q.do === "start" && limit && changed.size) { // opened an app although the day's limit is already used up
        const day = Math.floor((now + IST) / T.DAY) * T.DAY - IST;
        const used = Object.entries(T.totals(db, day, day + T.DAY, now)).reduce((a, [k, ms]) => a + (T.key(k) === T.key(c) ? ms : 0), 0) / T.MIN;
        if (used >= limit.warn) await push("Limit used up", limit.name + " is already at " + Math.floor(used) + " of " + limit.warn + " minutes today. Close it.").catch(() => {});
      }
      return res.status(200).json({ running: r ? T.info(r.c).name : null });
    }
    if (q.do === "nudge") { // pinged every minute by an outside scheduler
      if (q.t !== token("hook")) return res.status(401).json({ error: "bad link" });
      const r = T.running(await load(now)), due = T.nudge(r, now);
      if (!due) return res.status(200).json({ nudged: false });
      const last = JSON.parse((await redis(["GET", NUDGED])) || "{}");
      if (last.id === due.key && last.n >= due.n) return res.status(200).json({ nudged: false });
      await redis(["SET", NUDGED, JSON.stringify({ id: due.key, n: due.n })]);
      return res.status(200).json({ nudged: true, sent: await push("CaReviser", due.text) });
    }

    if (!owner) return res.status(401).json({ error: "bad key" });
    if (q.do === "links") return res.status(200).json({ status: token("status"), hook: token("hook"), vapid: (await vapid()).publicKey });
    if (req.method === "POST" && q.do === "subscribe") {
      const s = body && body.sub;
      if (!s || !/^https:\/\//.test(s.endpoint || "") || !s.keys) return res.status(400).json({ error: "bad subscription" });
      await redis(["HSET", SUBS, crypto.createHash("sha256").update(s.endpoint).digest("hex").slice(0, 16), JSON.stringify({ endpoint: s.endpoint, keys: s.keys })]);
      return res.status(200).json({ sent: await push("CaReviser", "Nudges are on.") });
    }
    if (req.method === "GET") return res.status(200).json({ items: await load(now) });
    if (req.method === "POST") {
      const items = (body && body.items) || {};
      const ids = Object.keys(items).slice(0, 300);
      let saved = 0;
      for (const id of ids) {
        const n = clean(id, items[id]);
        if (!n) continue;
        const e = await redis(["HGET", bucket(id), id]);
        if (!e || n.ts > JSON.parse(e).ts) { await redis(["HSET", bucket(id), id, JSON.stringify(n)]); saved++; }
      }
      return res.status(200).json({ saved });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
