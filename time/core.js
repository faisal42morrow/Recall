// Time tracker logic shared by the Track page (browser) and api/time.js (server). Pure functions, no DOM.
// An entry is { id, c: category code, s: start ms, e: end ms or null while running, ts: last change, del: 1 if deleted }.
// The part of a code before "." is the key the daily Log / score already uses.
(function (root) {
  "use strict";
  const SUBS = [["FR", "📒"], ["AFM", "📈"], ["AAPE", "🔍"], ["DT", "🏛️"], ["IDT", "🧾"]];
  const perSubject = (p) => SUBS.map((s) => ({ k: p + s[0], n: s[0], i: s[1] }));
  const CATS = [
    { n: "Rest", i: "🧠", c: "#6c6cf5", k: "RE", subs: [{ k: "RE.nap", n: "Nap", i: "🌙" }, { k: "RE.nothing", n: "Doing Nothing", i: "🫥" }, { k: "RE.med", n: "Meditation", i: "🧘" }] },
    { n: "Social", i: "👥", c: "#ee4a98", k: "SO", subs: [{ k: "SO.fam", n: "Family", i: "👨‍👩‍👦" }, { k: "SO.fri", n: "Friends", i: "🤝" }] },
    { n: "Sleep", i: "🛏️", c: "#e8489a", k: "S" },
    { n: "Fitness", i: "🏃", c: "#f97316", k: "FI" },
    { n: "Doomscrolling", i: "👁️", c: "#6b7280", k: "DS" },
    { n: "Classes", i: "🖥️", c: "#4aa3f8", k: "C_AFM" }, // only AFM classes are left, so one tap starts AFM
    { n: "Revision", i: "📋", c: "#6f9a2b", subs: perSubject("R_") }, // a subject is needed for the score
    { n: "Meals", i: "🍴", c: "#c0505a", k: "ME" },
    { n: "Study Break", i: "➕", c: "#3fcfae", k: "SB" },
    { n: "Practice", i: "✏️", c: "#e9ad1f", subs: perSubject("SP_") },
    { n: "Audit", i: "📑", c: "#f43f5e", k: "AU" },
    { n: "IBS", i: "🗄️", c: "#3b8ee8", k: "IB" },
    { n: "Salah", i: "🕌", c: "#2fbd55", k: "SA" },
    { n: "Ghar ka kaam", i: "🧹", c: "#a9785a", k: "GK" },
    { n: "Snacks", i: "💧", c: "#9d86e9", k: "SN" },
    { n: "Fresh Up", i: "🚿", c: "#8450f5", k: "H" },
  ];
  const INFO = {};
  CATS.forEach((g) => {
    if (g.k) INFO[g.k] = { name: g.k === "C_AFM" ? "AFM class" : g.n, icon: g.i, color: g.c, group: g.n };
    (g.subs || []).forEach((s) => (INFO[s.k] = { name: g.n + " · " + s.n, icon: s.i, color: g.c, group: g.n }));
  });
  const info = (c) => INFO[c] || { name: c, icon: "•", color: "#888", group: c };
  const key = (c) => String(c).split(".")[0];
  const isCode = (c) => Object.prototype.hasOwnProperty.call(INFO, c);

  const MIN = 60000, DAY = 86400000;
  const newId = (now) => new Date(now).toISOString().slice(0, 7).replace("-", "") + "-" + now.toString(36) + Math.random().toString(36).slice(2, 7);
  const live = (db) => Object.values(db).filter((x) => !x.del).sort((a, b) => a.s - b.s || a.ts - b.ts);
  const running = (db) => live(db).filter((x) => x.e == null).pop() || null;

  // Every function below changes db in place and returns the ids it changed, so only those are saved.
  function put(db, x, now, out) { x.ts = Math.max(now, (db[x.id] ? db[x.id].ts : 0) + 1); db[x.id] = x; out.add(x.id); }
  // make entry x own its time: whatever it overlaps is trimmed, split or removed (the timeline never double counts)
  function place(db, x, now) {
    const out = new Set(), xe = x.e == null ? Infinity : x.e;
    live(db).forEach((o) => {
      if (o.id === x.id) return;
      const oe = o.e == null ? Math.max(now, o.s + 1) : o.e;
      if (oe <= x.s || o.s >= xe) return;
      if (o.s < x.s) {
        if (oe > xe) put(db, { id: newId(now), c: o.c, s: xe, e: o.e }, now, out);
        put(db, Object.assign({}, o, { e: x.s }), now, out);
      } else if (oe > xe) put(db, Object.assign({}, o, { s: xe }), now, out);
      else put(db, Object.assign({}, o, { del: 1 }), now, out);
    });
    put(db, Object.assign({}, x), now, out);
    return out;
  }
  function stop(db, now) {
    const out = new Set();
    live(db).filter((x) => x.e == null).forEach((x) => put(db, Object.assign({}, x, now - x.s < 5000 ? { del: 1 } : { e: Math.max(now, x.s) }), now, out)); // under 5 s = mis-tap
    return out;
  }
  function start(db, c, now, timer) {
    const r = running(db);
    if (r && r.c === c) return new Set();
    const out = stop(db, now);
    put(db, Object.assign({ id: newId(now), c, s: now, e: null }, timer ? { t: timer } : {}), now, out);
    return out;
  }
    function setTimer(db, id, t, now) { const out = new Set(), x = db[id]; if (x && !x.del) { const y = Object.assign({}, x); if (t) y.t = t; else delete y.t; put(db, y, now, out); } return out; }
  function remove(db, id, now) { const out = new Set(); if (db[id]) put(db, Object.assign({}, db[id], { del: 1 }), now, out); return out; }
  function split(db, id, at, now) {
    const out = new Set(), x = db[id];
    if (!x || x.del || at <= x.s || at >= (x.e == null ? now : x.e)) return out;
    put(db, { id: newId(now), c: x.c, s: at, e: x.e }, now, out);
    put(db, Object.assign({}, x, { e: at }), now, out);
    return out;
  }
  // leaving a distraction app: stop it and carry on with what was running before
  function back(db, c, now) {
    const r = running(db);
    if (!r || r.c !== c) return new Set();
    const prev = live(db).filter((x) => x.id !== r.id && x.e != null && x.e <= r.s + 1000 && r.s - x.e < MIN).pop();
    const out = stop(db, now);
    if (prev && prev.c !== c) start(db, prev.c, now).forEach((i) => out.add(i));
    return out;
  }
  // two devices offline can each leave a timer running: all but the latest end where the next one began
  function settle(db, now) {
    const out = new Set(), all = live(db);
    all.forEach((x, i) => { if (x.e == null && i < all.length - 1) put(db, Object.assign({}, x, { e: Math.max(x.s, all[i + 1].s) }), now, out); });
    return out;
  }
  // milliseconds per code inside [from, to); a running entry counts up to now
  function totals(db, from, to, now) {
    const t = {};
    live(db).forEach((x) => {
      const ms = Math.min(to, x.e == null ? now : x.e) - Math.max(from, x.s);
      if (ms > 0) t[x.c] = (t[x.c] || 0) + ms;
    });
    return t;
  }
  // nudges: how many are due so far for the running entry, and the text of the latest
  const RULES = { DS: { first: 10, every: 10, text: (m) => m + " minutes of doomscrolling. Put it down and get back to your books." }, SB: { first: 15, every: 15, text: (m) => "Study break is at " + m + " minutes. Break over." } };
  // A timer (r.t, minutes) never stops the entry: it only nudges, then repeats every 5 minutes.
  // It replaces the usual nudge, except for doomscrolling where a long timer must not silence the 10-minute one.
  function nudge(r, now) {
    if (!r) return null;
    const m = Math.floor((now - r.s) / MIN);
    if (r.t && m >= r.t) return { key: r.id + ":t" + r.t, n: 1 + Math.floor((m - r.t) / 5), text: r.t + " minutes are over" + (m > r.t ? " (now " + m + ")" : "") + ". Stop " + info(r.c).name + " and get back to studies." };
    if (key(r.c) === "S" || (r.t && key(r.c) !== "DS")) return null;
    const rule = RULES[key(r.c)] || { first: 180, every: 60, text: (n) => "Still doing " + info(r.c).name + "? It has been " + Math.floor(n / 60) + "h " + (n % 60) + "m." };
    if (m < rule.first) return null;
    return { key: r.id, n: 1 + Math.floor((m - rule.first) / rule.every), text: rule.text(m) };
  }
  const api = { setTimer, CATS, info, key, isCode, MIN, DAY, newId, live, running, place, stop, start, remove, split, back, settle, totals, nudge };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TimeCore = api;
})(typeof window !== "undefined" ? window : globalThis);
