// Vercel serverless function: stores your Recall progress in Redis so every device sees the same data.
// Needs 3 env vars on Vercel: SYNC_KEY (your own secret passphrase) + the Upstash Redis REST URL/token
// (added automatically when you connect Upstash Redis from Vercel -> Storage).
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const HASH = "recall:progress";
const STATUSES = ["ok", "hard", "fail", "new"];

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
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
      const keys = Object.keys(items).slice(0, 5000);
      if (!keys.length) return res.status(200).json({ saved: 0 });
      const existing = await redis(["HMGET", HASH, ...keys]);
      const sets = [];
      keys.forEach((k, i) => {
        const n = items[k];
        const e = existing[i] ? JSON.parse(existing[i]) : null;
        // newest timestamp wins, so an old device can never overwrite newer answers
        if (n && typeof n.ts === "number" && STATUSES.includes(n.st) && (!e || n.ts > e.ts)) {
          sets.push(k, JSON.stringify({ st: n.st, n: n.n | 0, ts: n.ts }));
        }
      });
      if (sets.length) await redis(["HSET", HASH, ...sets]);
      return res.status(200).json({ saved: sets.length / 2 });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
