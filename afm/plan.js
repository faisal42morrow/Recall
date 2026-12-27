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
  function plan(lecs, done, today, deadline) {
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
    return {
      target, need: Math.max(0, need), doneToday, doneMin: dMin, queue, queueMin: acc, remaining, left, days,
      toDeadline: dn(deadline) - dn(today) + 1, totalMin: sum(req),
      next: left.find((x) => !queue.includes(x)) || null,
    };
  }
  // How fast you have really been going: minutes of lectures ticked per day over the last (up to) 7 days before today.
  // Lectures ticked through "already finished up to..." (rec.b) are not real watching, so they are ignored.
  // recs: { id: { d: "YYYY-MM-DD", b: 1? } }. Returns null until there is at least one earlier day of data.
  function pace(lecs, recs, today) {
    const real = lecs.filter((x) => !x.opt && recs[x.id] && recs[x.id].d && !recs[x.id].b && recs[x.id].d < today);
    if (!real.length) return null;
    const first = Math.min.apply(null, real.map((x) => dn(recs[x.id].d)));
    const days = Math.min(7, dn(today) - first), from = dn(today) - days;
    const mins = real.filter((x) => dn(recs[x.id].d) >= from).reduce((s, x) => s + x.min, 0);
    return { avg: mins / days, days };
  }
  // Sleep is fixed backwards from the next sunrise (minutes after midnight): wake 45 min before it, 6 h of sleep before
  // that, and the evening lectures finish 30 min before sleep. sleep / end are on the evening before.
  function night(sunrise) {
    const wake = sunrise - 45, sleep = wake - 360 + 1440;
    return { wake, sleep, end: sleep - 30 };
  }
  // The day's lectures in two sessions: one ending 1:00 PM, one ending at eveningEnd. A lecture is never cut across
  // sessions, and its parts (5A, 5B, 5C) count as one lecture. The order is kept and the split is the one that
  // makes the two sessions closest in length (a tie puts the longer one in the morning). An evening starting
  // before 8 PM gets 30 extra minutes for Isha and dinner. Times are minutes after midnight.
  function slots(day, speed, eveningEnd) {
    const groups = [];
    let last = null;
    day.forEach((x) => {
      const n = /^(\d+-\d+)[A-Z]?$/.exec(x.id), key = n ? n[1] : x.id;
      if (key !== last) { groups.push([]); last = key; }
      groups[groups.length - 1].push(x);
    });
    if (!groups.length) return [];
    const run = (list) => Math.ceil(list.reduce((a, x) => a + x.min, 0) / (speed || 1));
    let cut = groups.length, best = Infinity;
    for (let i = 1; i < groups.length; i++) {
      const a = run([].concat(...groups.slice(0, i))), b = run([].concat(...groups.slice(i))), gap = Math.abs(a - b);
      if (gap < best || (gap === best && a >= b)) { best = gap; cut = i; }
    }
    return [{ name: "Morning", end: 780, g: groups.slice(0, cut) }, { name: "Evening", end: eveningEnd || 1410, g: groups.slice(cut) }]
      .filter((s) => s.g.length).map((s) => {
        const lecs = [].concat(...s.g), r = run(lecs);
        let start = s.end - r, brk = 0;
        if (s.name === "Evening" && start < 1200) { brk = 30; start -= 30; }
        return { name: s.name, lecs, start, end: s.end, run: r, brk };
      });
  }
  const api = { night, slots, plan, pace, daysLeft, dn, ds, HOLD };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AfmPlan = api;
})(typeof window !== "undefined" ? window : globalThis);
