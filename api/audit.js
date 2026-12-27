// Vercel serverless function: stores Audit revision progress (which topics are done + when to revise) in the
// same Upstash Redis as Recall, in its own hash. Same SYNC_KEY, no new setup.
// Newest timestamp wins per topic, so an old device can never overwrite newer data.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const HASH = "recall:audit";
const GRADES = ["easy", "ok", "hard"];

async function redis(cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const num = (v, lo, hi) => (typeof v === "number" && isFinite(v) && v >= lo && v <= hi ? v : null);

// keep only the fields we know, with sane types; anything else is dropped
function clean(k, n) {
  if (!n || typeof n.ts !== "number" || !isFinite(n.ts)) return null;
  if (k === "_cfg") {
    return {
      ts: n.ts, budget: num(n.budget, 5, 600), exam: isDate(n.exam) ? n.exam : null,
      learnBy: isDate(n.learnBy) ? n.learnBy : null, fullRev: num(n.fullRev, 0, 90), pages: num(n.pages, 20, 3000), mpp: num(n.mpp, 0.5, 60),
    };
  }
  if (k.indexOf("kw:") === 0) {
    if (!/^kw:[A-Za-z0-9_-]{1,40}$/.test(k) || typeof n.k !== "string") return null;
    return { k: n.k.slice(0, 2000), ts: n.ts };
  }
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(k)) return null;
  const l = Array.isArray(n.l)
    ? n.l.filter((x) => Array.isArray(x) && isDate(x[0]) && GRADES.includes(x[1])).slice(-40).map((x) => (typeof x[2] === "number" && x[2] >= 0 && x[2] <= 36000 ? [x[0], x[1], Math.round(x[2])] : [x[0], x[1]]))
    : [];
  const w = Array.isArray(n.w) && n.w.length === 2 && isDate(n.w[0]) && isDate(n.w[1]) ? [n.w[0], n.w[1]] : null;
  return {
    d0: isDate(n.d0) ? n.d0 : null, s: num(n.s, 0, 99) || 0, last: isDate(n.last) ? n.last : null,
    due: isDate(n.due) ? n.due : null, ideal: isDate(n.ideal) ? n.ideal : null, w,
    ov: isDate(n.ov) ? n.ov : null, fin: !!n.fin, l, ts: n.ts, ...(n.u ? { u: 1 } : {}), // u: written by Undo
  };
}

// Second line of defence: whatever a device sends, revision history is not lost unless it was a deliberate action (u).
function dropsHistory(e, n) {
  if (!e || n.u || !e.d0) return false;
  if (!n.d0) return true;
  const have = e.l || [], last = have[have.length - 1];
  return !!last && ((n.l || []).length < have.length || !n.l.some((x) => x[0] === last[0] && x[1] === last[1]));
}

// one copy of the whole Audit hash per day (India date), taken before that day's first write, kept 60 days
const BAK = "recall:audit:bak:";
async function snapshot() {
  const key = BAK + new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  if (await redis(["EXISTS", key])) return;
  const flat = (await redis(["HGETALL", HASH])) || [];
  if (flat.length) await redis(["SET", key, JSON.stringify(flat), "NX", "EX", 5184000]);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const want = process.env.SYNC_KEY;
  if (!want || !URL_ || !TOKEN) return res.status(500).json({ error: "server not configured" });
  if (req.headers["x-sync-key"] !== want) return res.status(401).json({ error: "bad key" });

  try {
    if (req.method === "GET") {
      const day = req.query && req.query.backup;
      const flat = isDate(day) ? JSON.parse((await redis(["GET", BAK + day])) || "[]") : (await redis(["HGETALL", HASH])) || [];
      const items = {};
      for (let i = 0; i < flat.length; i += 2) items[flat[i]] = JSON.parse(flat[i + 1]);
      return res.status(200).json({ items });
    }
    if (req.method === "POST") {
      let body = req.body;
      if (typeof body === "string") body = JSON.parse(body || "{}");
      const items = (body && body.items) || {};
      const keys = Object.keys(items).slice(0, 1000);
      if (!keys.length) return res.status(200).json({ saved: 0 });
      await snapshot();
      const existing = await redis(["HMGET", HASH, ...keys]);
      const sets = [];
      keys.forEach((k, i) => {
        const n = clean(k, items[k]);
        const e = existing[i] ? JSON.parse(existing[i]) : null;
        if (n && (!e || (n.ts > e.ts && !dropsHistory(e, n)))) sets.push(k, JSON.stringify(n));
      });
      if (sets.length) await redis(["HSET", HASH, ...sets]);
      return res.status(200).json({ saved: sets.length / 2 });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
