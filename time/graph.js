// Score-through-the-day curves and daily limits. Pure functions, also run in Node.
// The curve is the Log's day score built only from tracked time: ticks (prayers, NF, NM) carry no time, so they are left out.
(function (root) {
  "use strict";
  const T = root.TimeCore || require("./core.js"), S = root.TrackerScore || require("../tracker/score.js");
  const STEP = 15;
  const day0 = (s) => new Date(s + "T00:00:00").getTime();
  const shift = (s, n) => S.ds(S.dn(s) + n);
  const entriesOn = (db, date) => { const a = day0(date), b = day0(shift(date, 1)); return T.live(db).filter((x) => x.s < b && (x.e == null || x.e > a)); };
  // minutes per Log key from midnight up to `end`
  function minsUpTo(list, from, end) {
    const m = {};
    list.forEach((x) => { const ms = Math.min(end, x.e == null ? end : x.e) - Math.max(from, x.s); if (ms > 0) m[T.key(x.c)] = (m[T.key(x.c)] || 0) + ms; });
    Object.keys(m).forEach((k) => (m[k] = Math.round(m[k] / T.MIN)));
    return m;
  }
  // the subjects the day is judged on: what was actually tracked first, then what was picked in the Log
  function subjects(mins, picked) {
    const by = {};
    Object.keys(mins).forEach((k) => { const x = /^(C|R|SP)_(\w+)$/.exec(k); if (x) by[x[2]] = (by[x[2]] || 0) + mins[k]; });
    const out = Object.keys(by).sort((a, b) => by[b] - by[a]);
    (picked || []).forEach((s) => { if (out.indexOf(s) < 0) out.push(s); });
    return out.slice(0, S.MAX_SUBJ);
  }
  function pct(mins, subs, date) {
    const sc = S.scoreDay({ s: subs, m: mins }, date), timed = sc.items.filter((i) => !i.chk);
    let max = 0, got = 0;
    timed.forEach((i) => { if (i.req) { max += 2; got += i.pts; } else if (i.min > 0) got += i.pts; });
    return Math.max(0, Math.min(100, Math.round((100 * (got - sc.penalty)) / max)));
  }
  // [[minute of day, %], ...] for one date; `upto` = last minute to draw. null if nothing was tracked that day.
  function curve(db, date, picked, upto, now) {
    const list = entriesOn(db, date), from = day0(date);
    if (!list.length) return null;
    const subs = subjects(minsUpTo(list, from, Math.min(now, day0(shift(date, 1)))), picked), pts = [];
    const at = (m) => pts.push([m, pct(minsUpTo(list, from, Math.min(now, from + m * T.MIN)), subs, date)]);
    for (let m = 0; m < upto; m += STEP) at(m);
    at(upto);
    return pts;
  }
  const valueAt = (pts, m) => { let v = 0; (pts || []).some((p) => { if (p[0] > m) return true; v = p[1]; return false; }); return v; };
  // today, yesterday and the average of the tracked days among the last 7
  function curves(db, today, pickedOf, now) {
    const nowMin = Math.min(1440, Math.floor((now - day0(today)) / T.MIN));
    const past = [];
    for (let i = 1; i <= 7; i++) { const d = shift(today, -i), c = curve(db, d, pickedOf(d), 1440, now); if (c) past.push({ i, c }); }
    const y = past.find((p) => p.i === 1);
    return {
      nowMin, days: past.length,
      today: curve(db, today, pickedOf(today), nowMin, now) || [[0, 0], [nowMin, 0]],
      yesterday: y ? y.c : null,
      week: past.length ? past[0].c.map((p, j) => [p[0], Math.round(past.reduce((a, d) => a + d.c[j][1], 0) / past.length)]) : null,
    };
  }
  // used / left for a time-waste category today (null for any other category)
  function allowance(db, code, today, now) {
    const l = S.LEAKS[T.key(code)];
    if (!l) return null;
    const used = minsUpTo(entriesOn(db, today), day0(today), now)[T.key(code)] || 0;
    return { name: l.name, used, limit: l.warn, bad: l.bad, left: Math.max(0, l.warn - used), out: used >= l.warn };
  }
  const api = { curves, curve, valueAt, allowance, minsUpTo, entriesOn, subjects, pct };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TimeGraph = api;
})(typeof window !== "undefined" ? window : globalThis);
