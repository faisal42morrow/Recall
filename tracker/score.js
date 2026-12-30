// Daily tracker maths: scoring a day, weeks, months, hours owed. Pure functions (no DOM), so it also runs in Node.
//
// All durations are minutes. A day record: { s: ["AFM","DT"], m: { AU: 45, R_DT: 60, ... }, nf: 1|0|null, nm: 1|0|null, ts }
// SCORING (same floor / good columns as the paper tracker)
//   every scored item earns 0 (under the floor), 1 (floor reached) or 2 (good reached) points
//   required items: Audit, P (all self-study: Audit + revision + practice), Sleep, Fresh Up, NF, NM, and the MAIN row of each
//   subject picked for the day (a class for AFM/IDT, revision for the rest). Everything else you log is a bonus.
//   Leaks (doomscrolling, social, study break) cost 1 point over the "warn" line and 2 over the "bad" line.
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
  const PEND_HOUR = 12;                   // you log the previous day each morning: until this hour an empty "yesterday" is pending, not a failure
  const FLOOR = {
    AU: { floor: 30, good: 60 }, R: { floor: 30, good: 90 }, SP: { floor: 30, good: 120 }, C: { floor: 30 },
    S: { floor: 360, good: 420 }, H: { floor: 20, good: 45 }, P: { floor: 120, good: 240 },
  };
  const LEAKS = {
    DS: { name: "Doomscrolling", warn: 30, bad: 60 }, SO: { name: "Social", warn: 90, bad: 180 },
    SB: { name: "Study Break", warn: 90, bad: 150 },
  };
  const OTHER = { FI: "Fitness", ME: "Meals", SA: "Salah", GK: "Ghar ka kaam", SN: "Snacks", IB: "IBS", RE: "Rest" }; // logged for the record, not scored
  const isClassSubj = (s) => CLASS_SUBJ.indexOf(s) >= 0;
  const mainKey = (s) => (isClassSubj(s) ? "C_" : "R_") + s;

  const tierOf = (min, t) => (t.good != null ? (min >= t.good ? 2 : min >= t.floor ? 1 : 0) : min >= t.floor ? 2 : 0);
  const PRAYERS = [["PR_FJ", "Fajr"], ["PR_DH", "Dhuhr"], ["PR_AS", "Asr"], ["PR_MG", "Maghrib"], ["PR_IS", "Isha"]];
  const PRAYER_START = "2026-12-22"; // earlier days are not scored on prayers
  const E = root.Exam || (typeof require !== "undefined" ? require("./exam.js") : null);
  const mv = (rec, k) => { const v = rec && rec.m ? rec.m[k] : 0; return typeof v === "number" && v > 0 ? v : 0; };
  const logged = (rec) => !!rec && (rec.nf != null || rec.nm != null || Object.keys(rec.m || {}).some((k) => k.indexOf("PR_") !== 0 && mv(rec, k) > 0)); // a live prayer tick alone does not count as "day logged"

  function selfStudy(rec) { // Audit + revision + practice of the subjects picked for that day (classes are not counted)
    let t = mv(rec, "AU");
    (rec.s || []).forEach((s) => { t += mv(rec, "R_" + s) + mv(rec, "SP_" + s); });
    return t;
  }
  function classMin(rec) { return (rec.s || []).reduce((a, s) => a + mv(rec, "C_" + s), 0); }

  function scoreDay(rec, date) {
    rec = rec || { s: [], m: {} };
    const items = [], subs = (rec.s || []).filter((s) => SUBJECTS.indexOf(s) >= 0).slice(0, MAX_SUBJ);
    const add = (k, label, min, t, req) => items.push({ k, label, min, t, req, tier: tierOf(min, t), pts: tierOf(min, t) });
    add("AU", "Audit", mv(rec, "AU"), FLOOR.AU, E.auditOn(date));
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
    if (!date || date >= PRAYER_START) PRAYERS.forEach((x) => { const on = mv(rec, x[0]) ? 1 : 0; items.push({ k: x[0], label: x[1], min: 0, t: null, req: true, tier: on, pts: on, full: 1, chk: true }); });
    let max = 0, earned = 0, bonus = 0;
    items.forEach((i) => { if (i.req) { max += i.full || 2; earned += i.pts; } else if (i.min > 0) bonus += i.pts; });
    const leaks = {}; let penalty = 0;
    Object.keys(LEAKS).forEach((k) => {
      const v = mv(rec, k), L = LEAKS[k], lvl = v > L.bad ? 2 : v > L.warn ? 1 : 0;
      leaks[k] = { min: v, lvl }; penalty += lvl;
    });
    const pct = Math.max(0, Math.min(100, Math.round((100 * (earned + bonus - penalty)) / max)));
    return { pct, earned, bonus, penalty, max, items, leaks, self: ss, cls: classMin(rec), subs, logged: logged(rec) };
  }
  const dayPct = (rec, date) => (logged(rec) ? scoreDay(rec, date).pct : null);
  // NF / NM streaks: green days in a row. A blank today or a still-pending yesterday does not break it.
  function habit(db, key, today, pend) {
    let cur = 0, best = 0;
    for (let d = dn(START); d <= dn(today); d++) {
      const k = ds(d), v = db[k] ? db[k][key] : null;
      if (v == null && (k === today || k === pend)) continue;
      cur = v === 1 ? cur + 1 : 0; best = Math.max(best, cur);
    }
    return { cur, best };
  }
  // the cheapest ways to add points to a logged day, easiest first
  function boosts(sc) {
    const out = [], pc = (p) => Math.round((100 * p) / sc.max);
    sc.items.forEach((i) => {
      if (!i.req) return;
      const full = i.full || 2; if (i.pts >= full) return;
      if (i.chk) { out.push({ text: i.label + (i.full ? " on time" : " green"), gain: pc(full - i.pts), cost: 0 }); return; }
      const next = i.t.good == null ? i.t.floor : i.min < i.t.floor ? i.t.floor : i.t.good;
      const gain = i.t.good == null ? 2 : 1;
      out.push({ text: i.label + ": " + (next - i.min) + " more min (to " + next + ")", gain: pc(gain), cost: (next - i.min) / gain });
    });
    Object.keys(sc.leaks).forEach((k) => {
      const l = sc.leaks[k]; if (!l.lvl) return;
      out.push({ text: "Cut " + LEAKS[k].name + " to " + LEAKS[k].warn + " min or less", gain: pc(l.lvl), cost: 1 });
    });
    return out.sort((a, b) => a.cost - b.cost || b.gain - a.gain);
  }

  // yesterday while it is still waiting to be logged (morning), else null
  function pendDay(db, today, hour) {
    const y = ds(dn(today) - 1);
    return dn(y) >= dn(START) && !logged(db[y]) && hour < PEND_HOUR ? y : null;
  }
  // average % over a date range. Skipped: days before START, after today, the pending day, and today while it is still unlogged
  // (today is not over, and it gets logged tomorrow morning). Every other tracked day with nothing logged counts as 0.
  function avg(db, from, to, today, skip) {
    const a = Math.max(dn(from), dn(START)), b = Math.min(dn(to), dn(today));
    let sum = 0, n = 0;
    for (let d = a; d <= b; d++) {
      const k = ds(d), p = dayPct(db[k], k);
      if (k === skip || (k === today && (p == null || (db[k].nf == null && db[k].nm == null)))) continue;
      sum += p == null ? 0 : p; n++;
    }
    return n ? Math.round(sum / n) : null;
  }
  const weekStart = (date) => { const n = dn(date), dow = (new Date(n * DAY).getUTCDay() + 6) % 7; return ds(n - dow); };

  // everything the Reality page and the warnings need. hour = local hour now (decides if yesterday is still "pending")
  function stats(db, today, hour) {
    const t = dn(today), s0 = dn(START), pend = pendDay(db, today, hour == null ? 99 : hour);
    let past = 0, ghost = 0, actual = 0, cls = 0; // past = finished days that count (a pending yesterday does not)
    for (let d = s0; d < t; d++) {
      const k = ds(d), rec = db[k];
      if (k === pend) continue;
      past++;
      if (!logged(rec)) ghost++;
      if (rec) { actual += selfStudy(rec); cls += classMin(rec); }
    }
    const shouldFloor = past * FLOOR.P.floor, shouldGood = past * FLOOR.P.good;
    // the day the warnings talk about: today if you already logged it, else yesterday (you log a day the next morning)
    const yk = ds(t - 1), tr = db[today];
    const ref = logged(tr) ? today : dn(yk) >= s0 && logged(db[yk]) ? yk : null;
    const refScore = ref ? scoreDay(db[ref], ref) : null;
    const last7 = { DS: 0, SO: 0, SB: 0, RE: 0, days: 0, study: 0, nfRed: 0, nmRed: 0, sleepLow: 0, practice: 0 };
    for (let d = Math.max(s0, t - 6); d <= t; d++) {
      const k = ds(d), rec = db[k];
      if (k === pend || (k === today && !logged(rec))) continue;
      last7.days++;
      if (!rec) continue;
      Object.keys(LEAKS).concat("RE").forEach((x) => (last7[x] += mv(rec, x)));
      last7.study += selfStudy(rec);
      (rec.s || []).forEach((x) => (last7.practice += mv(rec, "SP_" + x)));
      if (d < t && logged(rec)) { if (rec.nf === 0) last7.nfRed++; if (rec.nm === 0) last7.nmRed++; if (mv(rec, "S") < FLOOR.S.floor) last7.sleepLow++; }
    }
    let streak = 0;
    for (let d = tr && logged(tr) && scoreDay(tr, today).pct >= 70 ? t : t - 1; d >= s0; d--) {
      const k = ds(d); if (k === pend) continue;
      const p = dayPct(db[k], k); if (p != null && p >= 70) streak++; else break;
    }
    return {
      today, past, ghost, pend, shouldFloor, shouldGood, actual, cls, ref, refScore, todayScore: tr ? scoreDay(tr, today) : null, last7, streak,
      avg3: past ? avg(db, ds(Math.max(s0, t - 3)), ds(t - 1), today, pend) : null,
      week: avg(db, weekStart(today), today, today, pend), month: avg(db, today.slice(0, 8) + "01", today, today, pend),
    };
  }
  const api = { dn, ds, START, SUBJECTS, CLASS_SUBJ, MAX_SUBJ, FLOOR, LEAKS, OTHER, isClassSubj, mainKey, tierOf, mv, logged, selfStudy, classMin, scoreDay, dayPct, avg, pendDay, PEND_HOUR, weekStart, stats, PRAYERS, PRAYER_START, habit, boosts };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TrackerScore = api;
})(typeof window !== "undefined" ? window : globalThis);
