// AFM: lecture checklist (Subjects › AFM) and today's target (Today tab). Maths is in plan.js.
// Progress is saved on this device and, if sync is on, in Redis through /api/afm (same SYNC_KEY).
(function () {
  "use strict";
  const P = window.AfmPlan, A = window.AFM, V = document.getElementById("afmView"), T = document.getElementById("todayAfm");
  if (!P || !A || !V || !T) return;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const safe = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const LS = "recall:afm:v1", PEND = "recall:afm:pend", UI = "recall:afm:ui", SK = "recall:v3:synckey";
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const fmtD = (s, wk) => new Date(P.dn(s) * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "short", weekday: wk ? "short" : undefined, timeZone: "UTC" });
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && P.ds(P.dn(s)) === s;
  const dur = (m) => { m = Math.round(m); const h = Math.floor(m / 60); return h ? h + "h " + pad(m % 60) + "m" : m + "m"; };
  const isShown = (el) => !!el && !el.closest(".hidden");

  // ---------- data
  const chs = A.chapters, lecs = [], byId = {};
  chs.forEach((c) => c.lecs.forEach((l) => { const x = Object.assign({}, l, { ch: c }); lecs.push(x); byId[x.id] = x; }));
  const DB = Object.assign({ t: {}, cfg: {}, cts: 0 }, safe(lsGet(LS)));
  const pend = new Set(safe(lsGet(PEND)).k || []);
  const ui = Object.assign({ sub: "lec", open: null }, safe(lsGet(UI)));
  const saveUi = () => lsSet(UI, JSON.stringify(ui));
  const doneMap = () => { const m = {}; Object.keys(DB.t).forEach((id) => { if (byId[id] && DB.t[id].d) m[id] = DB.t[id].d; }); return m; };
  const getPlan = () => P.plan(lecs, doneMap(), today(), A.deadline);
  // is the real pace of the last days enough for the target? the site decides, there is no fixed hours setting
  function paceOf(p) {
    if (!p.left.length) return { st: "done" };
    const pc = P.pace(lecs, DB.t, today());
    if (!pc) return { st: "new" };
    const r = pc.avg / p.target;
    return { st: r >= 0.95 ? "good" : r >= 0.75 ? "tight" : "over", avg: pc.avg, days: pc.days, fin: pc.avg > 0 ? P.ds(P.dn(today()) + Math.ceil(p.remaining / pc.avg) - 1) : null };
  }
  const title = (l) => (l.ch.n === 15 ? l.l : "Lec " + l.l);
  const put = (id, d, b) => { DB.t[id] = b ? { d, b: 1, ts: Date.now() } : { d, ts: Date.now() }; pend.add(id); };
  function commit() { lsSet(LS, JSON.stringify(DB)); lsSet(PEND, JSON.stringify({ k: [...pend] })); flush(); }

  // ---------- sync
  let syncMsg = "";
  const hasKey = () => !!lsGet(SK);
  const syncLine = () => (hasKey() ? "☁ " + (syncMsg || "sync on") : "Saved on this device only. Tap “Set up sync” (top right) to use AFM on all your devices.");
  const setSync = (m) => { syncMsg = m; document.querySelectorAll(".af-sync").forEach((el) => (el.textContent = syncLine())); };
  async function api(method, body) {
    const r = await fetch("/api/afm", { method, headers: { "content-type": "application/json", "x-sync-key": lsGet(SK) || "" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401) throw new Error("auth");
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  }
  const syncErr = (e) => setSync(e.message === "auth" ? "wrong sync key" : "offline, will retry");
  let flushing = false;
  async function flush() {
    if (!hasKey() || !pend.size || flushing) return;
    flushing = true;
    const sent = [...pend], out = {};
    sent.forEach((k) => { const v = k === "_cfg" ? Object.assign({}, DB.cfg, { ts: DB.cts }) : DB.t[k]; if (v) out[k] = v; });
    let ok = false;
    try { await api("POST", { items: out }); sent.forEach((k) => pend.delete(k)); lsSet(PEND, JSON.stringify({ k: [...pend] })); setSync("synced"); ok = true; }
    catch (e) { syncErr(e); }
    flushing = false;
    if (ok && pend.size) flush();
  }
  async function pull() {
    if (!hasKey()) return false;
    setSync("syncing…");
    try {
      const { items: rem } = await api("GET");
      let changed = false;
      Object.keys(rem || {}).forEach((k) => {
        const r = rem[k]; if (!r) return;
        if (k === "_cfg") { if ((r.ts || 0) > DB.cts) { DB.cfg = r.cap != null ? { cap: r.cap } : {}; DB.cts = r.ts; changed = true; } }
        else if (!DB.t[k] || (r.ts || 0) > (DB.t[k].ts || 0)) { DB.t[k] = r; changed = true; }
      });
      if (changed) lsSet(LS, JSON.stringify(DB));
      setSync("synced");
      return changed;
    } catch (e) { syncErr(e); return false; }
  }
  async function syncAll() { await pull(); await flush(); render(); }

  // ---------- actions
  let toastEl, toastT, undoFn = null;
  function toast(msg, undo) {
    if (!toastEl) {
      toastEl = document.createElement("div"); toastEl.id = "afToast"; document.body.appendChild(toastEl);
      toastEl.addEventListener("click", (e) => { if (e.target.dataset.act === "undo" && undoFn) { undoFn(); undoFn = null; toastEl.classList.add("hidden"); } });
    }
    undoFn = undo || null;
    toastEl.innerHTML = esc(msg) + (undo ? ' <button data-act="undo">Undo</button>' : "");
    toastEl.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.add("hidden"), 6000);
  }
  function setMany(map, msg, backfill) { // map: id -> date|null ; one undo restores all
    const prev = {}; Object.keys(map).forEach((id) => { prev[id] = DB.t[id] ? { d: DB.t[id].d, b: DB.t[id].b } : { d: null }; put(id, map[id], backfill); });
    commit(); render();
    toast(msg, () => { Object.keys(prev).forEach((id) => put(id, prev[id].d, prev[id].b)); commit(); render(); });
  }
  function toggle(id, checked) {
    const l = byId[id]; if (!l) return;
    if (checked) {
      const before = getPlan(), t = today();
      setMany({ [id]: t }, "Ticked " + title(l));
      const after = getPlan();
      if (!l.opt && before.need > 0 && after.need <= 0) toast("Today's target is done 🎯", null);
    } else setMany({ [id]: null }, "Unticked " + title(l));
  }
  function editDate(id) {
    const l = byId[id], st = DB.t[id]; if (!l || !st || !st.d) return;
    const v = prompt("Day you watched this (YYYY-MM-DD):", st.d); if (v === null) return;
    const d = v.trim();
    if (!isDate(d) || d > today()) { alert("Use today's or an earlier date, like " + today() + "."); return; }
    setMany({ [id]: d }, "Date changed", st.b);
  }
  function catchUp(id) {
    const l = byId[id]; if (!l) return;
    const idx = lecs.indexOf(l), y = P.ds(P.dn(today()) - 1), map = {};
    lecs.slice(0, idx + 1).forEach((x) => { if (!x.opt && !(DB.t[x.id] && DB.t[x.id].d)) map[x.id] = y; });
    const n = Object.keys(map).length;
    if (!n) { toast("Nothing to mark: all of those are already ticked"); return; }
    if (!confirm("Mark " + n + " lectures up to " + title(l) + " (Ch " + l.ch.n + ") as finished before today?")) return;
    setMany(map, n + " lectures marked as finished earlier", true);
  }

  // ---------- pieces
  const bar = (frac, cls) => '<div class="af-bar"><i class="' + (cls || "") + '" style="width:' + Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%"></i></div>';
  function lecRow(l, o) {
    o = o || {};
    const d = DB.t[l.id] && DB.t[l.id].d, ch = l.ch;
    const file = l.raw ? '<code class="af-file">' + esc(l.raw) + "</code>" : "";
    const yt = l.url ? '<a class="af-yt" href="' + esc(l.url) + '" target="_blank" rel="noopener">▶ YouTube</a>' : "";
    const meta = '<span class="af-dur' + (l.est ? " est" : "") + '">' + (l.est ? "~" : "") + dur(l.min) + "</span>" +
      (l.opt ? '<span class="ad-tag">optional</span>' : "") + (l.est ? '<span class="ad-tag">length assumed</span>' : "") + yt + file +
      (d ? '<span class="af-date">✓ ' + (d === today() ? "today" : fmtD(d)) + '</span><button class="ad-link" data-act="date" data-id="' + esc(l.id) + '">change</button>' : "");
    return '<div class="af-row' + (d ? " done" : "") + '"><input type="checkbox" aria-label="Mark ' + esc(title(l)) + ' watched" data-lec="' + esc(l.id) + '"' + (d ? " checked" : "") + '>' +
      '<div class="af-main"><div class="af-t">' + esc(title(l)) + (o.ctx ? '<span class="af-ctx"> · Ch ' + ch.n + " " + esc(ch.name) + "</span>" : "") + '</div><div class="ad-m">' + meta + "</div></div></div>";
  }

  const PACE = { good: ["good", "On pace"], tight: ["tight", "Slightly behind"], over: ["high", "Behind pace"] };
  function paceLine(pc, p) {
    if (pc.st === "new") return '<div class="ad-note" style="margin-top:8px">Pace check starts after your first full day of lectures.</div>';
    if (!PACE[pc.st]) return "";
    return '<div style="margin-top:8px"><span class="ad-pill ' + PACE[pc.st][0] + '">' + PACE[pc.st][1] + '</span> <span class="ad-note">last ' + pc.days + (pc.days === 1 ? " day" : " days") + ": <b>" + dur(pc.avg) + "</b>/day, need <b>" + dur(p.target) + "</b>/day</span></div>" +
      (pc.st === "over" ? '<div class="ad-note" style="margin-top:6px">At this speed the batch will not be done in time. Add time to AFM now: every skipped hour is added to the days after.</div>' : "");
  }

  // ---------- lecture timings and the IDT Sunday plan
  const SPEED = "recall:afm:speed", speed = () => +lsGet(SPEED) || 1;
  const clock = (m) => { m = (m + 1440) % 1440; return ((Math.floor(m / 60) % 12) || 12) + ":" + pad(m % 60) + (m < 720 ? " AM" : " PM"); };
  // today's set = already ticked today + still queued, so the split stays put as lectures are ticked
  const daySet = (p) => p.doneToday.concat(p.queue).sort((a, b) => lecs.indexOf(byId[a.id]) - lecs.indexOf(byId[b.id]));
  const names = (list) => list.map((x) => { const l = byId[x.id]; return "Ch " + l.ch.n + " " + title(l); }).join(", ");
  // the evening session on a date is set by the NEXT morning's sunrise
  const nightAfter = (date) => { const sun = window.Sun && window.Sun.get(P.ds(P.dn(date) + 1)); return sun ? Object.assign({ exact: sun.exact }, P.night(sun.min)) : null; };
  const slotsFor = (day, date) => { const n = nightAfter(date); return P.slots(day, speed(), n && n.end); };
  const slotsNow = () => slotsFor(daySet(getPlan()), today());
  const allDone = (s) => s.lecs.every((x) => DB.t[x.id] && DB.t[x.id].d);
  function timingHtml() {
    const s = slotsNow();
    if (!s.length) return "";
    const t = today(), sun = window.Sun && window.Sun.get(t), night = nightAfter(t);
    const wake = sun ? P.night(sun.min).wake : null;
    const am = s.find((x) => x.name === "Morning"), pm = s.find((x) => x.name === "Evening");
    const row = (a, b) => "<tr><td>" + a + "</td><td><b>" + b + "</b></td></tr>";
    let rows = (wake != null ? row("Wake up", clock(wake)) : "") + (am && !(wake != null && am.start <= wake) ? row("Audit", (wake != null ? clock(wake) : "wake up") + " – " + clock(am.start)) : "");
    s.forEach((x) => {
      if (x === pm && am) rows += pm.start > am.end ? row("Zohr, then FR / DT", clock(am.end) + " – " + clock(pm.start)) : "";
      rows += row((allDone(x) ? "✓ " : "") + "<b>" + x.name + " lectures</b> · " + esc(names(x.lecs)) + " (" + dur(x.run) + (x.brk ? " + 30m Isha and dinner" : "") + ")", clock(x.start) + " – " + clock(x.end));
    });
    const tight = am && pm && pm.start <= am.end ? '<div class="ad-note">The two sessions overlap, so there is no FR / DT time today. Try a faster playback speed.</div>' : "";
    const early = am && wake != null && am.start < wake ? '<div class="ad-note">The morning session would have to start ' + dur(wake - am.start) + " before you wake up. It will run past 1:00 PM, or try a faster playback speed.</div>" : "";
    if (night) rows += row("<b>Sleep</b> (6h)", clock(night.sleep));
    const note = !night ? "Sunrise time not loaded yet, so the evening is shown ending 11:30 PM." : !night.exact ? "Using a nearby day\'s sunrise until today\'s loads." : "";
    return '<div class="ad-card"><div class="ad-h">Lecture timings today</div><table class="ad-up">' + rows +
      "</table>" + tight + early + (note ? '<div class="ad-note">' + note + "</div>" : "") + '<div class="ad-form" style="grid-template-columns:1fr"><label>Playback speed<select data-speed>' + [1, 1.25, 1.5, 1.75, 2].map((v) => '<option value="' + v + '"' + (v === speed() ? " selected" : "") + ">" + v + "x</option>").join("") + "</select></label></div></div>";
  }
  function idtHtml() {
    const I = window.IdtPlan, t = today();
    if (!I || !I.isSunday(t) || (window.Exam && !window.Exam.show("IDT"))) return "";
    const p = I.plan(DB.t, t);
    if (!p.list.length) return "";
    return '<div class="ad-card"><div class="ad-h">IDT · this Sunday (' + p.done + " / " + p.total + " parts done overall)</div>" + p.list.map((x) => {
      const on = !!I.doneOn(DB.t, x);
      return '<div class="af-row' + (on ? " done" : "") + '"><input type="checkbox" data-idt="' + x.id + '" aria-label="' + esc(x.what) + ' done"' + (on ? " checked" : "") + '><div class="af-main"><div class="af-t">' + esc(x.what) + '</div><div class="ad-m"><span>' + (!on && x.date < t ? "carried over from " + fmtD(x.date) : "planned " + fmtD(x.date)) + "</span></div></div></div>";
    }).join("") + '<div class="ad-note">Chartbook, SumArt and MCQs. Page counts are SumArt. Whatever you miss is spread over the Sundays left till 28 Feb.</div></div>';
  }

  // ---------- Today tab
  function renderToday() {
    const p = getPlan(), t = today();
    let h = '<div class="ad-card af-card"><div class="ad-h">AFM · today</div>';
    if (!p.left.length) return h + '<div class="ad-big">All AFM lectures watched 🎉</div><div class="ad-note">Time to revise and practise.</div></div>' + idtHtml();
    const pc = paceOf(p);
    h += '<div class="ad-big">Target ' + dur(p.target) + '</div>' + bar(p.target ? p.doneMin / p.target : 1, p.doneMin >= p.target ? "full" : "") +
      '<div class="ad-note" style="margin-top:8px">Done today <b>' + dur(p.doneMin) + "</b> · " + (p.need > 0 ? "<b>" + dur(p.need) + "</b> to go" : "<b>target met</b>") +
      " · " + p.toDeadline + " days to " + fmtD(A.deadline) + " · " + dur(p.remaining) + " left in all</div>";
    h += paceLine(pc, p);
    h += "</div>" + timingHtml();
    if (p.doneToday.length || p.queue.length) {
      h += '<div class="af-list">' + p.doneToday.map((l) => lecRow(byId[l.id], { ctx: 1 })).join("") + p.queue.map((l) => lecRow(byId[l.id], { ctx: 1 })).join("") + "</div>";
    }
    if (p.need <= 0 && p.next) {
      h += '<div class="ad-h" style="margin:14px 2px 6px">Get ahead (lowers tomorrow\'s target)</div><div class="af-list">' + lecRow(byId[p.next.id], { ctx: 1 }) + "</div>";
    }
    return h + idtHtml() + '<div class="ad-sync af-sync">' + esc(syncLine()) + "</div>";
  }

  // ---------- Subjects › AFM
  const nextChapterId = () => { const x = lecs.find((l) => !l.opt && !(DB.t[l.id] && DB.t[l.id].d)); return x ? String(x.ch.n) : null; };
  function renderLectures() {
    const p = getPlan(), total = lecs.filter((l) => !l.opt).length, dn = total - p.left.length;
    const open = ui.open || [nextChapterId()];
    let h = '<div class="ad-card"><div class="ad-h">AFM · all lectures</div><div class="ad-big">' + dn + " / " + total + " watched</div>" + bar(p.totalMin ? 1 - p.remaining / p.totalMin : 0) +
      '<div class="ad-note" style="margin-top:8px"><b>' + dur(p.totalMin - p.remaining) + "</b> of " + dur(p.totalMin) + ". Each video file is its own tick, so 7A and 7B are separate.</div></div>";
    chs.forEach((c) => {
      const done = c.lecs.filter((l) => DB.t[l.id] && DB.t[l.id].d).length, isOpen = open.includes(String(c.n));
      const mins = c.lecs.filter((l) => !l.opt).reduce((a, l) => a + l.min, 0);
      h += '<div class="ad-ch"><button class="ad-chh" data-act="ch" data-id="' + c.n + '" aria-expanded="' + isOpen + '"><span class="ad-chev">' + (isOpen ? "▾" : "▸") + '</span><b>Ch ' + c.n + " · " + esc(c.name) +
        '</b><span class="ad-sum">' + done + " / " + c.lecs.length + " · " + dur(mins) + "</span></button>" + (isOpen ? c.lecs.map((l) => lecRow(byId[l.id])).join("") : "") + "</div>";
    });
    return h;
  }
  function renderPlan() {
    const p = getPlan(), pc = paceOf(p);
    const st = pc.st === "done" ? ["good", "All done"] : pc.st === "new" ? ["good", "Just started"] : PACE[pc.st];
    let h = '<div class="ad-card"><span class="ad-pill ' + st[0] + '">' + st[1] + '</span><div class="ad-big">You need ' + dur(p.target) + " a day</div>" +
      '<div class="ad-note"><b>' + dur(p.remaining) + "</b> (" + p.left.length + " lectures) still to watch · <b>" + p.toDeadline + " days</b> to " + fmtD(A.deadline, true) + ". This is worked out by the site and recalculated every time you tick a lecture or a new day starts.</div>";
    if (pc.avg != null) {
      h += '<div class="ad-note" style="margin-top:8px">Your last ' + pc.days + (pc.days === 1 ? " day" : " days") + " averaged <b>" + dur(pc.avg) + "</b> a day.";
      if (pc.fin) { const late = P.dn(pc.fin) - P.dn(A.deadline); h += " At that speed you finish on <b>" + fmtD(pc.fin, true) + "</b>" + (late > 0 ? " (<b>" + late + " days after</b> the final date)." : late === 0 ? " (the final date itself)." : " (" + -late + " days before the final date)."); }
      h += "</div>";
    }
    h += "</div>";
    // chapter-wise remaining
    h += '<div class="ad-card"><div class="ad-h">Left by chapter</div><table class="ad-up">' + chs.map((c) => {
      const left = c.lecs.filter((l) => !l.opt && !(DB.t[l.id] && DB.t[l.id].d)); return left.length ? "<tr><td>Ch " + c.n + " · " + esc(c.name) + "</td><td>" + left.length + " · " + dur(left.reduce((a, l) => a + l.min, 0)) + "</td></tr>" : "";
    }).join("") + "</table></div>";
    h += '<div class="ad-card"><div class="ad-h">Already watched some?</div><div class="ad-form" style="grid-template-columns:1fr">' +
      '<label>Finished everything up to…<select data-catch><option value="">choose a lecture</option>' + lecs.filter((l) => !l.opt).map((l) => '<option value="' + esc(l.id) + '">Ch ' + l.ch.n + " · " + esc(title(l)) + "</option>").join("") + "</select></label></div>" +
      '<div class="ad-note" style="margin-top:8px">Ticks every lecture up to the one you pick as watched before today, so they do not count toward today\'s target or your pace. Theory video lengths are not in your sheet, so 60 min each is assumed.</div></div>';
    return h + '<div class="ad-sync af-sync">' + esc(syncLine()) + "</div>";
  }
  function render() {
    if (isShown(V)) {
      V.innerHTML = '<div class="ad-sub">' + [["lec", "Lectures"], ["plan", "Plan"]].map((x) => '<button data-act="sub" data-v="' + x[0] + '" class="' + (ui.sub === x[0] ? "on" : "") + '">' + x[1] + "</button>").join("") + "</div>" +
        (ui.sub === "plan" ? renderPlan() : renderLectures());
    }
    if (isShown(T)) T.innerHTML = renderToday();
    if (window.Hub) window.Hub.badge();
  }

  // ---------- events
  function onClick(e) {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act;
    if (a === "sub") { ui.sub = b.dataset.v; saveUi(); render(); }
    else if (a === "date") editDate(b.dataset.id);
    else if (a === "ch") {
      const open = (ui.open || [nextChapterId()]).slice(), i = open.indexOf(b.dataset.id);
      if (i >= 0) open.splice(i, 1); else open.push(b.dataset.id);
      ui.open = open; saveUi(); render();
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.idt) setMany({ [t.dataset.idt]: t.checked ? today() : null }, t.checked ? "IDT portion done" : "Unticked");
    else if (t.dataset.speed !== undefined) { lsSet(SPEED, t.value); render(); }
    else if (t.dataset.lec) toggle(t.dataset.lec, t.checked);
    else if (t.dataset.catch !== undefined && t.value) { const v = t.value; t.value = ""; catchUp(v); }
  }
  [V, T].forEach((el) => { el.addEventListener("click", onClick); el.addEventListener("change", onChange); });
  $("syncBtn").addEventListener("click", () => setTimeout(() => {
    if (!hasKey()) return;
    pend.add("_cfg"); Object.keys(DB.t).forEach((id) => pend.add(id)); lsSet(PEND, JSON.stringify({ k: [...pend] })); syncAll();
  }, 0));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncAll(); });
  window.addEventListener("online", syncAll);
  let lastDay = today();
  setInterval(() => { const n = today(); if (n !== lastDay) { lastDay = n; render(); } }, 60000);

  // future days are simulated: assume each day's set gets watched, then plan the next one
  function upcoming(days) {
    const done = doneMap(), out = [];
    for (let d = 0; d < days; d++) {
      const date = P.ds(P.dn(today()) + d), p = P.plan(lecs, done, date, A.deadline);
      slotsFor(daySet(p), date).forEach((s) => out.push({ date, name: s.name, start: s.start, end: s.end, label: names(s.lecs) }));
      p.queue.forEach((x) => (done[x.id] = date));
    }
    return out;
  }
  window.AfmUI = { slots: () => slotsNow().filter((s) => !allDone(s)).map((s) => ({ name: s.name, start: s.start, end: s.end, label: names(s.lecs) })), upcoming, show() { render(); syncAll(); }, render, queueCount: () => getPlan().queue.length };
  if (window.Sun) { window.Sun.onLoad(render); for (let d = 0; d <= 8; d++) window.Sun.get(P.ds(P.dn(today()) + d)); }
  syncAll();
})();
