// Daily tracker maths: scoring a day, weeks, months, hours owed. Pure functions (no DOM), so it also runs in Node.
//
// All durations are minutes. A day record: { s: ["AFM","DT"], m: { AU: 45, R_DT: 60, ... }, nf: 1|0|null, nm: 1|0|null, ts }
// SCORING (same floor / good columns as the paper tracker)
//   every scored item earns 0 (under the floor), 1 (floor reached) or 2 (good reached) points
//   required items: Audit, P (all self-study: Audit + revision + practice), Sleep, Fresh Up, NF, NM, and the MAIN row of each
//   subject picked for the day (a class for AFM/IDT, revision for the rest). Everything else you log is a bonus.
//   Leaks (doomscrolling, social, rest, study break) cost 1 point over the "warn" line and 2 over the "bad" line.
//   day % = (points - penalty) / required points, held between 0 and 100.
(function (root) {
  "use strict";
  const DAY = 86400000;
  const dn = (s) => { const p = s.split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAY); };
  const ds = (n) => new Date(n * DAY).toISOString().slice(0, 10);

  const START = "2026-12-14";            // first tracked day; earlier days are never counted
  const SUBJECTS = ["AFM", "IDT", "DT", "FR", "AAPE"];
  const CLASS_SUBJ = ["AFM", "IDT"];      // subjects that still have live classes (everything else is revision)
  const MAX_SUBJ = 2;                     // plus Audit, every day
  const FLOOR = {
    AU: { floor: 30, good: 60 }, R: { floor: 30, good: 90 }, SP: { floor: 30, good: 120 }, C: { floor: 30 },
    S: { floor: 360, good: 420 }, H: { floor: 20, good: 45 }, P: { floor: 120, good: 240 },
  };
  const LEAKS = {
    DS: { name: "Doomscrolling", warn: 30, bad: 60 }, SO: { name: "Social", warn: 90, bad: 180 },
    RE: { name: "Rest", warn: 120, bad: 240 }, SB: { name: "Study Break", warn: 90, bad: 150 },
  };
  const OTHER = { FI: "Fitness", ME: "Meals", SA: "Salah", GK: "Ghar ka kaam", SN: "Snacks", IB: "IBS" }; // logged for the record, not scored
  const isClassSubj = (s) => CLASS_SUBJ.indexOf(s) >= 0;
  const mainKey = (s) => (isClassSubj(s) ? "C_" : "R_") + s;

  const tierOf = (min, t) => (t.good != null ? (min >= t.good ? 2 : min >= t.floor ? 1 : 0) : min >= t.floor ? 2 : 0);
  const mv = (rec, k) => { const v = rec && rec.m ? rec.m[k] : 0; return typeof v === "number" && v > 0 ? v : 0; };
  const logged = (rec) => !!rec && (rec.nf != null || rec.nm != null || Object.keys(rec.m || {}).some((k) => mv(rec, k) > 0));

  function selfStudy(rec) { // Audit + revision + practice of the subjects picked for that day (classes are not counted)
    let t = mv(rec, "AU");
    (rec.s || []).forEach((s) => { t += mv(rec, "R_" + s) + mv(rec, "SP_" + s); });
    return t;
  }
  function classMin(rec) { return (rec.s || []).reduce((a, s) => a + mv(rec, "C_" + s), 0); }

  function scoreDay(rec) {
    rec = rec || { s: [], m: {} };
    const items = [], subs = (rec.s || []).filter((s) => SUBJECTS.indexOf(s) >= 0).slice(0, MAX_SUBJ);
    const add = (k, label, min, t, req) => items.push({ k, label, min, t, req, tier: tierOf(min, t), pts: tierOf(min, t) });
    add("AU", "Audit", mv(rec, "AU"), FLOOR.AU, true);
    subs.forEach((s) => {
      const main = mainKey(s);
      if (isClassSubj(s)) add("C_" + s, s + " class", mv(rec, "C_" + s), FLOOR.C, main === "C_" + s);
      add("R_" + s, s + " revision", mv(rec, "R_" + s), FLOOR.R, main === "R_" + s);
      add("SP_" + s, s + " practice", mv(rec, "SP_" + s), FLOOR.SP, false);
    });
    const ss = selfStudy(Object.assign({}, rec, { s: subs }));
    add("P", "Self-study total", ss, FLOOR.P, true);
    add("S", "Sleep", mv(rec, "S"), FLOOR.S, true);
    add("H", "Fresh Up", mv(rec, "H"), FLOOR.H, true);
    [["nf", "NF"], ["nm", "NM"]].forEach((x) => items.push({ k: x[0].toUpperCase(), label: x[1], min: 0, t: null, req: true, tier: rec[x[0]] === 1 ? 2 : 0, pts: rec[x[0]] === 1 ? 2 : 0, chk: true }));
    let max = 0, earned = 0, bonus = 0;
    items.forEach((i) => { if (i.req) { max += 2; earned += i.pts; } else if (i.min > 0) bonus += i.pts; });
    const leaks = {}; let penalty = 0;
    Object.keys(LEAKS).forEach((k) => {
      const v = mv(rec, k), L = LEAKS[k], lvl = v > L.bad ? 2 : v > L.warn ? 1 : 0;
      leaks[k] = { min: v, lvl }; penalty += lvl;
    });
    const pct = Math.max(0, Math.min(100, Math.round((100 * (earned + bonus - penalty)) / max)));
    return { pct, earned, bonus, penalty, max, items, leaks, self: ss, cls: classMin(rec), subs, logged: logged(rec) };
  }
  const dayPct = (rec) => (logged(rec) ? scoreDay(rec).pct : null);

  // average % over a date range; days before START and after today are skipped, tracked days with nothing logged count as 0
  function avg(db, from, to, today) {
    const a = Math.max(dn(from), dn(START)), b = Math.min(dn(to), dn(today));
    if (b < a) return null;
    let sum = 0, n = 0;
    for (let d = a; d <= b; d++) { const p = dayPct(db[ds(d)]); sum += p == null ? 0 : p; n++; }
    return Math.round(sum / n);
  }
  const weekStart = (date) => { const n = dn(date), dow = (new Date(n * DAY).getUTCDay() + 6) % 7; return ds(n - dow); };

  // everything the Reality page and the warnings need
  function stats(db, today) {
    const t = dn(today), s0 = dn(START), past = Math.max(0, t - s0); // fully finished tracked days
    let ghost = 0, shouldFloor = past * FLOOR.P.floor, shouldGood = past * FLOOR.P.good, actual = 0, cls = 0;
    for (let d = s0; d < t; d++) {
      const rec = db[ds(d)];
      if (!logged(rec)) ghost++;
      if (rec) { actual += selfStudy(rec); cls += classMin(rec); }
    }
    const tr = db[today], ts = tr ? scoreDay(tr) : null;
    const last7 = { DS: 0, SO: 0, RE: 0, SB: 0, days: 0, study: 0, nfRed: 0, nmRed: 0, sleepLow: 0, practice: 0 };
    for (let d = Math.max(s0, t - 6); d <= t; d++) {
      const rec = db[ds(d)]; last7.days++;
      if (!rec) continue;
      Object.keys(LEAKS).forEach((k) => (last7[k] += mv(rec, k)));
      last7.study += selfStudy(rec);
      (rec.s || []).forEach((s) => (last7.practice += mv(rec, "SP_" + s)));
      if (d < t && logged(rec)) { if (rec.nf === 0) last7.nfRed++; if (rec.nm === 0) last7.nmRed++; if (mv(rec, "S") < FLOOR.S.floor) last7.sleepLow++; }
    }
    let streak = 0, from = t;
    if (!(tr && logged(tr) && scoreDay(tr).pct >= 70)) from = t - 1;
    for (let d = from; d >= s0; d--) { const p = dayPct(db[ds(d)]); if (p != null && p >= 70) streak++; else break; }
    const a3 = past ? avg(db, ds(Math.max(s0, t - 3)), ds(t - 1), today) : null;
    return {
      today, past, ghost, shouldFloor, shouldGood, actual, cls, todayScore: ts, last7, streak, avg3: a3,
      week: avg(db, weekStart(today), today, today), month: avg(db, today.slice(0, 8) + "01", today, today),
    };
  }
  const api = { dn, ds, START, SUBJECTS, CLASS_SUBJ, MAX_SUBJ, FLOOR, LEAKS, OTHER, isClassSubj, mainKey, tierOf, mv, logged, selfStudy, classMin, scoreDay, dayPct, avg, weekStart, stats };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TrackerScore = api;
})(typeof window !== "undefined" ? window : globalThis);
