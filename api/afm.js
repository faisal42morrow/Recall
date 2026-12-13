// Vercel serverless function: stores AFM lecture progress (which lecture files are ticked, and on which day) in the
// same Upstash Redis as Recall, in its own hash. Same SYNC_KEY, no new setup. Newest timestamp wins per lecture.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const HASH = "recall:afm";

async function redis(cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const num = (v, lo, hi) => (typeof v === "number" && isFinite(v) && v >= lo && v <= hi ? v : null);

function clean(k, n) {
  if (!n || typeof n.ts !== "number" || !isFinite(n.ts)) return null;
  if (k === "_cfg") return { ts: n.ts, cap: num(n.cap, 1, 16) };
  if (!/^[A-Za-z0-9_-]{1,20}$/.test(k)) return null;
  const r = { d: isDate(n.d) ? n.d : null, ts: n.ts };
  if (n.b) r.b = 1; // ticked through "already finished up to..." (not counted in the pace check)
  return r;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const want = process.env.SYNC_KEY;
  if (!want || !URL_ || !TOKEN) return res.status(500).json({ error: "server not configured" });
  if (req.headers["x-sync-key"] !== want) return res.status(401).json({ error: "bad key" });
  try {
    if (req.method === "GET") {
      const flat = (await redis(["HGETALL", HASH])) || [];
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
      const existing = await redis(["HMGET", HASH, ...keys]);
      const sets = [];
      keys.forEach((k, i) => {
        const n = clean(k, items[k]);
        const e = existing[i] ? JSON.parse(existing[i]) : null;
        if (n && (!e || n.ts > e.ts)) sets.push(k, JSON.stringify(n));
      });
      if (sets.length) await redis(["HSET", HASH, ...sets]);
      return res.status(200).json({ saved: sets.length / 2 });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
