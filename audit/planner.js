// Audit revision planner. Pure functions (no DOM), so it also runs in Node for testing.
//
// How it avoids pile-ups: a topic's next revision is NOT put on a fixed day. It gets an ideal date
// (expanding gap since last time) and is then placed on the LIGHTEST day (in minutes) inside a small
// window around that date. Dates are stored, so today's and tomorrow's lists never shuffle.
(function (root) {
  "use strict";
  const DAY = 86400000;
  const dn = (s) => { const p = s.split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAY); };
  const ds = (n) => new Date(n * DAY).toISOString().slice(0, 10);

  // days between revisions: normal topics get 4 expanding gaps, starred (exam-important) topics get 5 short ones
  const GAPS = { n: [2, 6, 14, 30], s: [2, 4, 8, 16, 28] };
  const TAIL = { n: 35, s: 28 };            // after the list is used up, keep revisiting at this gap
  const MULT = [1, 0.8, 0.65, 0.5];         // later revisions are quicker than the first one
  const STAR_EXTRA = 1.25;                  // starred topics get a bit more time
  // pages = whole book incl. room for amendments (362 pages + ~10%); mpp = minutes to re-read one page (null = use the per-topic estimates)
  const DEFAULTS = { budget: 60, exam: "2027-05-03", learnBy: "2027-02-28", fullRev: 21, pages: 400, mpp: null };
  let SCALE = 1;  // global speed factor applied to every topic's minutes (set from the "minutes per page" setting)
  const setScale = (x) => { SCALE = x > 0 ? x : 1; };

  const baseGap = (star, s) => { const a = star ? GAPS.s : GAPS.n; return s < a.length ? a[s] : star ? TAIL.s : TAIL.n; };
  const tol = (gap) => (gap <= 7 ? 1 : gap <= 16 ? 2 : 3); // +/- days a revision may float to balance the load
  const mins = (tp, s) => Math.max(0.5, Math.round(tp.min * SCALE * (tp.star ? STAR_EXTRA : 1) * MULT[Math.min(s, MULT.length - 1)] * 2) / 2);

  function cfgOf(raw) {
    const c = Object.assign({}, DEFAULTS);
    Object.keys(raw || {}).forEach((k) => { if (raw[k] != null && raw[k] !== "" && k in DEFAULTS) c[k] = raw[k]; });
    c.budget = +c.budget; c.fullRev = +c.fullRev; c.pages = +c.pages; c.mpp = c.mpp == null ? null : +c.mpp;
    c.lim = dn(c.exam) - c.fullRev; // last day of spaced revision; after it you do full revision
    return c;
  }

  function loadFrom(items, exceptId) {
    const load = {};
    items.forEach(({ tp, st }) => {
      if (!st || !st.due || tp.id === exceptId) return;
      const d = dn(st.due); load[d] = (load[d] || 0) + mins(tp, st.s);
    });
    return load;
  }

  // choose the day for the next revision of one topic and add its minutes to `load`
  function plan(tp, last, gap, s, cfg, load, minDay) {
    const lim = cfg.lim;
    if (minDay > lim) return null;
    let ideal = last + gap, lo, hi;
    if (ideal > lim) {
      // the next gap would overshoot the spaced-revision period: one last pass (only if it is >=2 weeks since
      // the previous one), placed on the lightest day of the final 2 weeks. Otherwise full revision covers it.
      if (lim - last < 14) return null;
      lo = Math.max(last + 7, lim - 14, minDay); hi = lim;
      if (lo > hi) return null;
      ideal = hi;
    } else {
      const t = tol(gap);
      lo = Math.max(minDay, ideal - t); hi = Math.min(lim, ideal + t);
      if (hi < lo) hi = lo;
    }
    let best = lo, bl = Infinity, bd = Infinity;
    for (let d = lo; d <= hi; d++) {
      const l = load[d] || 0, dist = Math.abs(d - ideal);
      if (l < bl - 1e-9 || (Math.abs(l - bl) < 1e-9 && dist < bd)) { best = d; bl = l; bd = dist; }
    }
    load[best] = (load[best] || 0) + mins(tp, s);
    return { due: best, ideal, lo, hi };
  }

  function mk(d0, s, last, l, r) {
    return {
      d0, s, last, l,
      due: r ? ds(r.due) : null, ideal: r ? ds(r.ideal) : null, w: r ? [ds(r.lo), ds(r.hi)] : null,
      ov: null, fin: !r, ts: Date.now(),
    };
  }

  // topic finished for the first time (date may be in the past if you tick it later)
  function learn(tp, date, items, cfg, today) {
    const load = loadFrom(items, tp.id), last = dn(date);
    const r = plan(tp, last, baseGap(tp.star, 0), 0, cfg, load, Math.max(last + 1, dn(today)));
    return mk(date, 0, date, [], r);
  }

  // a revision was done today: grade is "easy" | "ok" | "hard"
  function review(tp, st, grade, items, cfg, today) {
    const load = loadFrom(items, tp.id), t = dn(today);
    let s = st.s, gap;
    if (grade === "hard") gap = Math.max(2, Math.round(baseGap(tp.star, s) * 0.5)); // stay on this stage, see it again soon
    else { s += 1; gap = Math.round(baseGap(tp.star, s) * (grade === "easy" ? 1.3 : 1)); }
    const r = plan(tp, t, gap, s, cfg, load, t + 1);
    const n = mk(st.d0, s, today, (st.l || []).concat([[today, grade]]).slice(-40), r);
    return n;
  }

  // settle / respread stamp ts + 1, not the clock: a device with old data must never overwrite a newer revision
  // topics whose date has passed are NOT piled onto today: a big backlog is spread over the next few days
  function settle(items, cfg, today) {
    const t = dn(today), out = {}, load = {}, over = [];
    items.forEach(({ tp, st }) => {
      if (!st || !st.due) return;
      const d = dn(st.due);
      if (d < t) over.push({ tp, st }); else load[d] = (load[d] || 0) + mins(tp, st.s);
    });
    over.sort((a, b) => (b.tp.star ? 1 : 0) - (a.tp.star ? 1 : 0) || dn(a.st.due) - dn(b.st.due));
    // a small slip stays within today..today+2; a big backlog is spread over up to 6 days so no day becomes a wall
    const overMin = over.reduce((a, x) => a + mins(x.tp, x.st.s), 0);
    const W = Math.min(6, Math.max(2, Math.ceil(overMin / Math.max(1, cfg.budget))));
    over.forEach(({ tp, st }) => {
      // Fill today up to your daily minutes first (a topic that is 1-2 days late just stays on today's list).
      // Only the excess is spread, on the earliest day that is not much heavier than the lightest.
      const m = mins(tp, st.s);
      let min = Infinity, best = -1;
      for (let d = t; d <= t + W; d++) min = Math.min(min, load[d] || 0);
      for (let d = t; d <= t + W && best < 0; d++) if ((load[d] || 0) + m <= cfg.budget || (load[d] || 0) <= min + 8) best = d;
      if (best < 0) best = t;
      load[best] = (load[best] || 0) + m;
      out[tp.id] = Object.assign({}, st, { u: 0, due: ds(best), ideal: ds(best), w: [ds(t), ds(t + W)], ov: st.ov || st.due, ts: (st.ts || 0) + 1 });
    });
    return out;
  }

  // optional: re-balance everything after tomorrow inside each topic's own window
  function respread(items, cfg, today) {
    const t = dn(today), load = {}, mov = [], out = {};
    items.forEach(({ tp, st }) => {
      if (!st || !st.due) return;
      const d = dn(st.due);
      if (d <= t + 1) load[d] = (load[d] || 0) + mins(tp, st.s); else mov.push({ tp, st });
    });
    mov.sort((a, b) => dn(a.st.ideal || a.st.due) - dn(b.st.ideal || b.st.due));
    mov.forEach(({ tp, st }) => {
      const w = st.w || [st.due, st.due], ideal = dn(st.ideal || st.due);
      const lo = Math.max(dn(w[0]), t + 2);
      const hi = Math.max(lo, Math.min(dn(w[1]), Math.max(lo, cfg.lim)));
      let best = lo, bl = Infinity, bd = Infinity;
      for (let d = lo; d <= hi; d++) {
        const l = load[d] || 0, dist = Math.abs(d - ideal);
        if (l < bl - 1e-9 || (Math.abs(l - bl) < 1e-9 && dist < bd)) { best = d; bl = l; bd = dist; }
      }
      load[best] = (load[best] || 0) + mins(tp, st.s);
      if (ds(best) !== st.due) out[tp.id] = Object.assign({}, st, { u: 0, due: ds(best), ts: (st.ts || 0) + 1 });
    });
    return out;
  }

  // How many minutes of revision will each day need from today to the end of the spaced period?
  // Topics not yet learned are assumed to be learned evenly until `learnBy`; chapters that are not indexed
  // yet are modelled as average-sized chapters.
  function forecast(items, meta, cfg, today) {
    const t = dn(today), lim = cfg.lim, load = loadFrom(items, null);
    const pending = items.filter((x) => !(x.st && x.st.d0)).map((x) => x.tp);
    // chapters not indexed yet: topics are estimated from their page count, using the indexed chapters as the yardstick
    const nVirtual = Math.max(0, Math.round((cfg.pages - meta.pagesIndexed) * meta.tpp));
    const virt = [];
    for (let i = 0; i < nVirtual; i++) virt.push({ min: meta.avgMin, star: Math.floor((i + 1) * meta.starFrac) > Math.floor(i * meta.starFrac) });
    const all = pending.concat(virt), N = all.length, span = Math.max(1, dn(cfg.learnBy) - t);
    all.forEach((tp, i) => {
      let last = t + Math.max(1, Math.round(((i + 1) * span) / N)), s = 0;
      for (let k = 0; k < 40; k++) {
        const r = plan(tp, last, baseGap(tp.star, s), s, cfg, load, last + 1);
        if (!r) break;
        last = r.due; s++;
      }
    });
    const days = [];
    for (let d = t; d <= lim; d++) days.push({ d, date: ds(d), m: load[d] || 0 });
    const sorted = days.map((x) => x.m).sort((a, b) => a - b);
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
    let bestAvg = 0, bestAt = 0;
    for (let i = 0; i + 7 <= days.length; i++) {
      let sum = 0; for (let j = i; j < i + 7; j++) sum += days[j].m;
      if (sum / 7 > bestAvg) { bestAvg = sum / 7; bestAt = i; }
    }
    const need = Math.ceil(Math.max(p95, bestAvg) / 5) * 5;
    const first = days.find((x) => x.m > cfg.budget);
    const total = days.reduce((a, x) => a + x.m, 0);
    const status = need <= cfg.budget * 0.85 ? "good" : need <= cfg.budget ? "tight" : need <= cfg.budget * 1.25 ? "more" : "high";
    return {
      days, p95, need, status, total, N, nVirtual, avg: days.length ? total / days.length : 0,
      peak: days.reduce((a, x) => Math.max(a, x.m), 0),
      busy: days.length >= 7 ? { from: days[bestAt].date, to: days[bestAt + 6].date, avg: bestAvg } : null,
      firstOver: first ? first.date : null,
    };
  }

  const API = { dn, ds, mins, setScale, baseGap, cfgOf, loadFrom, learn, review, settle, respread, forecast, DEFAULTS };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.AuditPlanner = API;
})(typeof window !== "undefined" ? window : globalThis);
