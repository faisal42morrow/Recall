// IDT Sunday checklist maths. Pure functions, so it also runs in Node.
// Each planned Sunday is worth 1 unit, shared equally by its chapters / parts. On any Sunday the list is
// (units still left) / (Sundays left till the last one), taken in order. On schedule that is exactly the plan below;
// after a missed or half-done Sunday the backlog is spread over the Sundays that remain.
(function (root) {
  "use strict";
  const ch = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => "GST Ch " + (a + i));
  const cus = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => "Customs Ch " + (a + i));
  const WEEKS = [
    ["2026-12-27", [...ch(1, 4), "GST Ch 5: first 7 pages"]],
    ["2027-01-03", ["GST Ch 5: rest", "GST Ch 6: up to page 57 of 64"]],
    ["2027-01-10", ["GST Ch 6: rest", ...ch(7, 10)]],
    ["2027-01-17", [...ch(11, 14), "GST Ch 15: first 6 pages"]],
    ["2027-01-24", ["GST Ch 15: rest", ...ch(16, 22)]],
    ["2027-01-31", ch(23, 27)],
    ["2027-02-07", ch(28, 31)],
    ["2027-02-14", ["GST Ch 32", ...cus(1, 3)]],
    ["2027-02-21", cus(4, 6)],
    ["2027-02-28", [...cus(7, 10), "Customs Ch 11 (with FTP)"]],
  ];
  const items = [];
  WEEKS.forEach(([date, list], w) => list.forEach((what, i) => items.push({ id: "idt-" + (w + 1) + "-" + (i + 1), old: "idt-" + (w + 1), what, date, w: 1 / list.length })));
  const DAY = 86400000, dn = (s) => Math.round(Date.parse(s + "T00:00:00Z") / DAY);
  // recs: { id: { d } }. A tick saved under the old one-box-per-Sunday id counts for all of that Sunday's items.
  const doneOn = (recs, x) => { const r = recs[x.id] || recs[x.old]; return (r && r.d) || null; };
  const isSunday = (s) => new Date(s + "T00:00:00Z").getUTCDay() === 0;
  function plan(recs, today) {
    const open = items.filter((x) => { const d = doneOn(recs, x); return !d || d >= today; });
    const sundays = Math.max(1, Math.floor((dn(WEEKS[WEEKS.length - 1][0]) - dn(today)) / 7) + 1);
    const target = open.reduce((a, x) => a + x.w, 0) / sundays;
    const list = [];
    let acc = 0;
    let full = false;
    for (const x of open) {
      if (doneOn(recs, x) !== today) {
        if (full || (list.length && acc + x.w / 2 > target + 1e-9)) { full = true; continue; }
      }
      list.push(x); acc += x.w;
    }
    return { list, done: items.filter((x) => doneOn(recs, x)).length, total: items.length, late: list.filter((x) => x.date < today && !doneOn(recs, x)).length };
  }
  const api = { WEEKS, items, plan, doneOn, isSunday };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.IdtPlan = api;
})(typeof window !== "undefined" ? window : globalThis);
