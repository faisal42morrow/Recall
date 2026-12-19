// AITT (Advanced ITT) MCQ practice. Vercel serverless function: stores per-question results and the daily question
// list in the same Upstash Redis as Recall, in its own hash. Same SYNC_KEY, no new setup. Newest timestamp wins.
// REMOVE AFTER THE EXAM together with the aitt/ folder (see README, "AITT"). DELETE on this endpoint wipes the hash.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const HASH = "recall:aitt";

async function redis(cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const num = (v, lo, hi) => (typeof v === "number" && isFinite(v) && v >= lo && v <= hi ? v : null);

// question result: { r: 1 right | 0 wrong (last attempt), n: attempts, w: times wrong, s: retry stage, d: last day, nx: next retry day | null, ts }
// daily list:     _p-YYYY-MM-DD -> { ids: [...], ts };   settings: _cfg -> { cnt, mix, off: [set ids], ts }
function clean(k, n) {
  if (!n || typeof n.ts !== "number" || !isFinite(n.ts)) return null;
  if (k === "_cfg") {
    return {
      ts: n.ts, cnt: num(n.cnt, 1, 60), mix: ["new", "even", "ns"].includes(n.mix) ? n.mix : null,
      off: Array.isArray(n.off) ? n.off.filter((x) => /^[a-z]{2}$/.test(x)).slice(0, 6) : [],
    };
  }
  if (/^_p-\d{4}-\d{2}-\d{2}$/.test(k)) {
    if (!Array.isArray(n.ids)) return null;
    return { ts: n.ts, ids: n.ids.filter((x) => typeof x === "string" && x.length <= 30).slice(0, 80) };
  }
  if (!/^[A-Za-z0-9_-]{1,30}$/.test(k)) return null;
  return { r: n.r ? 1 : 0, n: num(n.n, 0, 500) | 0, w: num(n.w, 0, 500) | 0, s: num(n.s, 0, 20) | 0, d: isDate(n.d) ? n.d : null, nx: isDate(n.nx) ? n.nx : null, ts: n.ts };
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
      const keys = Object.keys(items).slice(0, 1500);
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
    if (req.method === "DELETE") { // wipe everything AITT has stored (use before removing the section)
      await redis(["DEL", HASH]);
      return res.status(200).json({ deleted: true });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
