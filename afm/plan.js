// AFM daily-target maths. Pure functions (no DOM), so it also runs in Node for testing.
//
// Every video file is its own lecture. Nothing forces a lecture into one day: the target is just
// "minutes still to watch, spread over the days left", recomputed every time a lecture is ticked or the day changes.
//   target(today) = (minutes left at the start of today) / (days left)
// Ticking lectures ahead lowers tomorrow's target; skipping a day raises it. No day is ever "lost".
(function (root) {
  "use strict";
  const DAY = 86400000;
  const dn = (s) => { const p = s.split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAY); };
  const ds = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  const HOLD = 7; // working days are counted up to this many days before the final date
  const daysLeft = (today, deadline) => {
    const t = dn(today), end = dn(deadline) - HOLD;
    return t <= end ? end - t + 1 : Math.max(1, dn(deadline) - t + 1);
  };

  // lecs: flat, in watching order [{id, min, opt}], done: { id: "YYYY-MM-DD" } (ticked lectures only)
  function plan(lecs, done, today, deadline, capMin) {
    const req = lecs.filter((x) => !x.opt);
    const left = req.filter((x) => !done[x.id]);
    const doneToday = req.filter((x) => done[x.id] === today);
    const sum = (a) => a.reduce((s, x) => s + x.min, 0);
    const remaining = sum(left), dMin = sum(doneToday), days = daysLeft(today, deadline);
    const target = Math.ceil((remaining + dMin) / days);
    const need = target - dMin;
    // today's queue: next lectures in order until the target is covered; a lecture is taken only if
    // that brings the day closer to the target than stopping before it (the difference carries to tomorrow)
    const queue = [];
    let acc = 0;
    if (need > 0) {
      for (const x of left) {
        if (queue.length && acc + x.min / 2 >= need) break;
        queue.push(x); acc += x.min;
      }
    }
    const spread = target + 0; // minutes per day at the current pace
    const fin = capMin > 0 && left.length ? ds(dn(today) + Math.ceil(remaining / capMin) - 1) : null;
    const status = !left.length ? "done" : !capMin ? "good" : target <= capMin * 0.85 ? "good" : target <= capMin ? "tight" : "over";
    return {
      target, need: Math.max(0, need), doneToday, doneMin: dMin, queue, queueMin: acc, remaining, left, days,
      toDeadline: dn(deadline) - dn(today) + 1, totalMin: sum(req), spread, finishAtCap: fin, status,
      next: left.find((x) => !queue.includes(x)) || null,
    };
  }
  const api = { plan, daysLeft, dn, ds, HOLD };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AfmPlan = api;
})(typeof window !== "undefined" ? window : globalThis);
