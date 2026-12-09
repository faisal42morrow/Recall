// Vercel serverless function: stores your text edits to cards (Section label, Topic, page numbers) in Redis.
// Same env vars and same SYNC_KEY as api/progress.js, so there is nothing new to set up.
// Writing needs the key; the key is checked here on the server, never in the browser.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const HASH = "recall:edits";

async function redis(cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const str = (v, max) => (typeof v === "string" && v.length <= max ? v : null);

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
      if (body && body.check) return res.status(200).json({ ok: true }); // used by "Enable edit"
      const items = (body && body.items) || {};
      const keys = Object.keys(items).filter((k) => k.length <= 200).slice(0, 300);
      if (!keys.length) return res.status(200).json({ saved: 0 });
      const existing = await redis(["HMGET", HASH, ...keys]);
      const sets = [];
      keys.forEach((k, i) => {
        const n = items[k];
        if (!n || typeof n.ts !== "number") return;
        const e = existing[i] ? JSON.parse(existing[i]) : null;
        if (e && n.ts <= e.ts) return; // newest wins
        if (n.reset) { sets.push(k, JSON.stringify({ reset: true, ts: n.ts })); return; }
        const out = { ts: n.ts, s: str(n.s, 150), t: str(n.t, 6000) };
        if (!out.s || !out.t) return;
        Object.keys(n).forEach((f) => { if (/^[a-z]{1,10}$/.test(f) && f !== "s" && f !== "t" && f !== "ts") { const v = str(n[f], 40); if (v !== null) out[f] = v; } });
        sets.push(k, JSON.stringify(out));
      });
      if (sets.length) await redis(["HSET", HASH, ...sets]);
      return res.status(200).json({ saved: sets.length / 2 });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
