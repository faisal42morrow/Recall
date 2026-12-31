// Today › Log (daily tracker with duration picker, checkboxes, month view) and Today › Reality (warnings + numbers).
// Maths is in score.js, wording in messages.js. Saved on this device and, if sync is on, in Redis through /api/tracker.
(function () {
  "use strict";
  const S = window.TrackerScore, M = window.TrackerMsg;
  const $ = (id) => document.getElementById(id);
  const L = $("trkLog"), R = $("trkReal"), ST = $("todayStudy"), SW = $("todaySwitch");
  if (!S || !M || !L || !R || !ST || !SW) return;
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const safe = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const LS = "recall:tracker:v1", PEND = "recall:tracker:pend", UI = "recall:tracker:ui", SK = "recall:v3:synckey";
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const fmtD = (s, o) => new Date(S.dn(s) * 86400000).toLocaleDateString("en-GB", Object.assign({ timeZone: "UTC" }, o || { day: "numeric", month: "short" }));
  const dur = (m) => { m = Math.round(m); if (!m) return "—"; const h = Math.floor(m / 60); return h ? h + "h " + pad(m % 60) + "m" : m + "m"; };
  const isShown = (el) => !!el && !el.closest(".hidden");

  // ---------- data
  const DB = Object.assign({ d: {} }, safe(lsGet(LS)));
  const pend = new Set(safe(lsGet(PEND)).k || []);
  const ui = Object.assign({ sub: "real", date: null, mon: null, other: false }, safe(lsGet(UI)));
  if (["time", "study", "log"].indexOf(ui.sub) < 0) ui.sub = "time"; // Reality now sits under Track
  const saveUi = () => lsSet(UI, JSON.stringify({ sub: ui.sub, other: ui.other }));
  const blank = (s) => ({ s: s || [], m: {}, nf: null, nm: null, ts: 0 });
  const prevSubjects = (date) => { // a new day starts with AFM; IDT on Sundays till 28 Feb, else the last DT / FR used
    if (new Date(S.dn(date) * 86400000).getUTCDay() === 0 && date <= "2027-02-28") return ["AFM", "IDT"];
    const rev = (k) => (DB.d[k].s || []).find((x) => x === "DT" || x === "FR");
    const k = Object.keys(DB.d).filter((d) => d < date && rev(d)).sort().pop();
    return k ? ["AFM", rev(k)] : ["AFM"];
  };
  const yest = (t) => S.ds(S.dn(t) - 1);
  const checked = (r) => S.logged(r) && (r.nf != null || r.nm != null); // tracked minutes fill in by themselves, NF / NM do not
  const needYest = (t) => S.dn(yest(t)) >= S.dn(S.START) && !checked(DB.d[yest(t)]);
  // the Log opens on today; for today's view the running timer counts as well
  function withRunning(rec) {
    const x = window.TimeUI && window.TimeUI.liveMins && window.TimeUI.liveMins();
    if (!x) return rec;
    const out = JSON.parse(JSON.stringify(rec)), sj = /^(C|R|SP)_(\w+)$/.exec(x.k);
    out.m[x.k] = x.min;
    if (sj && out.s.indexOf(sj[2]) < 0 && out.s.length < S.MAX_SUBJ) out.s.push(sj[2]);
    return out;
  }
  const recOf = (date) => DB.d[date] || blank(prevSubjects(date));
  function commit() { lsSet(LS, JSON.stringify(DB)); lsSet(PEND, JSON.stringify({ k: [...pend] })); flush(); }
  function edit(date, fn) {
    const rec = JSON.parse(JSON.stringify(recOf(date)));
    fn(rec); rec.ts = Date.now(); DB.d[date] = rec; pend.add(date); commit(); render();
  }
  const setMin = (date, k, v) => edit(date, (r) => { if (v > 0) r.m[k] = v; else delete r.m[k]; });

  // ---------- sync (same SYNC_KEY as the rest of the site)
  let syncMsg = "";
  const hasKey = () => !!lsGet(SK);
  const syncLine = () => (hasKey() ? "☁ " + (syncMsg || "sync on") : "Saved on this device only. Tap “Set up sync” (top right) to log from all your devices.");
  const setSync = (m) => { syncMsg = m; document.querySelectorAll(".trk-sync").forEach((el) => (el.textContent = syncLine())); };
  async function api(method, body) {
    const r = await fetch("/api/tracker", { method, headers: { "content-type": "application/json", "x-sync-key": lsGet(SK) || "" }, body: body ? JSON.stringify(body) : undefined });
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
    sent.forEach((k) => { if (DB.d[k]) out[k] = DB.d[k]; });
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
      Object.keys(rem || {}).forEach((k) => { const r = rem[k]; if (r && (!DB.d[k] || (r.ts || 0) > (DB.d[k].ts || 0))) { DB.d[k] = r; changed = true; } });
      if (changed) lsSet(LS, JSON.stringify(DB));
      setSync("synced");
      return changed;
    } catch (e) { syncErr(e); return false; }
  }
  async function syncAll() { await pull(); await flush(); render(); }

  // ---------- duration picker (bottom sheet with two snap wheels)
  const ITEM = 40, MAXMIN = 23 * 60 + 59, HOURS = Array.from({ length: 24 }, (_, i) => i), MINS = Array.from({ length: 60 }, (_, i) => i);
  let sheet = null;
  function openPicker(o) { // o: {title, value, t: {floor, good}|null, hint, onSet(min)}
    closePicker();
    const v0 = Math.min(MAXMIN, Math.max(0, Math.round(o.value))), st = { h: Math.floor(v0 / 60), m: v0 % 60 };
    const el = document.createElement("div");
    el.id = "trkSheet";
    const chips = [];
    if (o.t) { chips.push(["Floor " + dur(o.t.floor), o.t.floor]); if (o.t.good != null) chips.push(["Good " + dur(o.t.good), o.t.good]); }
    el.innerHTML = '<div class="trk-bd" data-sh="x"></div><div class="trk-sh" role="dialog" aria-label="' + esc(o.title) + '"><div class="trk-grab"></div>' +
      '<div class="trk-shh">' + esc(o.title) + '</div><div class="trk-shv" id="trkShV"></div>' +
      (o.hint ? '<div class="trk-shn">' + esc(o.hint) + "</div>" : "") +
      '<div class="trk-wheels"><div class="trk-sel"></div><div class="trk-wheel" id="trkWH">' + HOURS.map((x) => '<div class="trk-wi" data-i="' + x + '">' + x + "</div>").join("") + '</div><div class="trk-colon">h</div>' +
      '<div class="trk-wheel" id="trkWM">' + MINS.map((x) => '<div class="trk-wi" data-i="' + x + '">' + pad(x) + "</div>").join("") + '</div><div class="trk-colon">m</div></div>' +
      '<div class="trk-chips">' + chips.map((c) => '<button class="trk-chip" data-set="' + c[1] + '">' + esc(c[0]) + "</button>").join("") +
      '<button class="trk-chip" data-add="5">+5m</button><button class="trk-chip" data-add="15">+15m</button><button class="trk-chip" data-add="30">+30m</button><button class="trk-chip" data-add="60">+1h</button></div>' +
      '<div class="trk-shb"><button class="ghost" data-sh="clear">Clear</button><span class="spc"></span><button class="ghost" data-sh="x">Cancel</button><button class="trk-go" data-sh="ok">Set</button></div></div>';
    document.body.appendChild(el);
    const wh = $("trkWH"), wm = $("trkWM"), out = $("trkShV");
    const total = () => st.h * 60 + st.m;
    const paint = () => {
      out.textContent = total() ? dur(total()) : "0m";
      [[wh, st.h], [wm, st.m]].forEach((x) => x[0].querySelectorAll(".trk-wi").forEach((i) => i.classList.toggle("on", +i.dataset.i === x[1])));
    };
    const place = (smooth) => { wh.scrollTo({ top: st.h * ITEM, behavior: smooth ? "smooth" : "auto" }); wm.scrollTo({ top: st.m * ITEM, behavior: smooth ? "smooth" : "auto" }); };
    const bind = (w, key, step, max) => {
      let tm;
      w.addEventListener("scroll", () => { clearTimeout(tm); tm = setTimeout(() => { const i = Math.max(0, Math.min(max, Math.round(w.scrollTop / ITEM))); st[key] = i * step; paint(); }, 60); });
      w.addEventListener("click", (e) => { const it = e.target.closest(".trk-wi"); if (!it) return; st[key] = +it.dataset.i; paint(); place(true); });
    };
    bind(wh, "h", 1, HOURS.length - 1); bind(wm, "m", 1, MINS.length - 1);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sh],[data-set],[data-add]"); if (!b) return;
      if (b.dataset.set != null || b.dataset.add != null) {
        let v = b.dataset.set != null ? +b.dataset.set : total() + +b.dataset.add;
        v = Math.min(MAXMIN, Math.max(0, v)); st.h = Math.floor(v / 60); st.m = v % 60; paint(); place(true); return;
      }
      const a = b.dataset.sh;
      if (a === "ok") { const v = total(); closePicker(); o.onSet(v); } else if (a === "clear") { closePicker(); o.onSet(0); } else closePicker();
    });
    sheet = el; paint(); place(false);
    requestAnimationFrame(() => el.classList.add("open"));
  }
  function closePicker() { if (sheet) { sheet.remove(); sheet = null; } }

  // ---------- Log view
  const hintOf = (t) => (t ? "Floor " + dur(t.floor) + (t.good != null ? " · Good " + dur(t.good) : "") : "");
  function durRow(k, label, date, rec, t, o) {
    o = o || {};
    const v = S.mv(rec, k), tier = t ? S.tierOf(v, t) : null;
    let cls = "empty";
    if (v > 0 && o.leak) { const lk = S.LEAKS[o.leak]; cls = v > lk.bad ? "bad" : v > lk.warn ? "warn" : "ok"; }
    else if (v > 0 && t) cls = "t" + tier;
    else if (v > 0) cls = "plain";
    const hint = o.leak ? "Warn over " + dur(S.LEAKS[o.leak].warn) + " · Bad over " + dur(S.LEAKS[o.leak].bad) : o.hint != null ? o.hint : hintOf(t);
    return '<div class="trk-row"><div class="trk-l"><b>' + esc(label) + (o.must ? ' <span class="trk-must">must</span>' : "") + '</b>' + (hint ? '<span class="trk-h">' + esc(hint) + "</span>" : "") + '</div>' +
      (o.att ? '<label class="trk-att"><input type="checkbox" data-att="' + k + '"' + (v >= S.FLOOR.C.floor ? " checked" : "") + '> Attended</label>' : "") +
      '<button class="trk-pill ' + cls + '" data-pick="' + k + '" data-leak="' + (o.leak || "") + '" aria-label="Set ' + esc(label) + '">' + dur(v) + "</button></div>";
  }
  function triRow(k, label, rec) {
    const v = rec[k];
    return '<div class="trk-row"><div class="trk-l"><b>' + label + '</b><span class="trk-h">green = held, red = failed</span></div>' +
      '<div class="trk-tri"><button class="g' + (v === 1 ? " on" : "") + '" data-tri="' + k + '" data-v="1" aria-label="' + label + ' green">Green</button><button class="r' + (v === 0 ? " on" : "") + '" data-tri="' + k + '" data-v="0" aria-label="' + label + ' red">Red</button></div></div>';
  }
  const tierName = (p) => (p >= 90 ? "Locked in" : p >= 75 ? "Solid" : p >= 55 ? "Mediocre" : p >= 30 ? "Pathetic" : "Failing");

  function prayerHtml(date, rec) {
    const n = S.PRAYERS.filter((x) => S.mv(rec, x[0])).length;
    return '<div class="ad-card"><div class="ad-h">Salah · ' + n + " / 5</div>" + S.PRAYERS.map((x) => '<div class="trk-row"><label class="trk-l"><b><input type="checkbox" data-pray="' + x[0] + '"' + (S.mv(rec, x[0]) ? " checked" : "") + "> " + x[1] + "</b></label></div>").join("") +
      durRow("SA", "Total Salah time", date, rec, null, { hint: "1 point per prayer ticked; time is not scored" }) + "</div>";
  }
  function streakHtml(t) {
    const pend = S.pendDay(DB.d, t, new Date().getHours());
    return '<div class="ad-note" style="margin-top:8px">' + ["nf", "nm"].map((k) => { const h = S.habit(DB.d, k, t, pend); return "🔥 " + k.toUpperCase() + " streak <b>" + h.cur + "</b> (best " + h.best + ")"; }).join(" · ") + "</div>";
  }
  function boostHtml(st) {
    if (!st.refScore) return "";
    const list = S.boosts(st.refScore).slice(0, 6), now = st.refScore.pct;
    if (!list.length) return "";
    return '<div class="ad-card"><div class="ad-h">How to raise your score</div><div class="ad-note">' + (st.ref === st.today ? "Today so far" : "Yesterday") + ": <b>" + now + '%</b>. Easiest points first:</div><table class="ad-up">' +
      list.map((b) => "<tr><td>" + esc(b.text) + "</td><td><b>+" + b.gain + "%</b></td></tr>").join("") + "</table></div>";
  }

  function calHtml(date, t) {
    const ym = (ui.mon || date.slice(0, 7)), first = ym + "-01", n0 = S.dn(first);
    const dow = (new Date(n0 * 86400000).getUTCDay() + 6) % 7;
    const dim = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(), last = ym + "-" + pad(dim);
    const pend = S.pendDay(DB.d, t, new Date().getHours()), rows = Math.ceil((dow + dim) / 7), ms = S.avg(DB.d, first, last, t, pend);
    const shift = (d) => { const x = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + d, 1)); return x.getUTCFullYear() + "-" + pad(x.getUTCMonth() + 1); };
    let h = '<div class="ad-card"><div class="trk-calh"><button class="ghost" data-mon="' + shift(-1) + '" aria-label="Previous month">‹</button><b>' +
      new Date(n0 * 86400000).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) + '</b><button class="ghost" data-mon="' + shift(1) + '" aria-label="Next month">›</button></div>' +
      '<div class="trk-cal"><div class="trk-dw">' + ["M", "T", "W", "T", "F", "S", "S"].map((x) => "<i>" + x + "</i>").join("") + "<i>WK</i></div>";
    for (let r = 0; r < rows; r++) {
      h += '<div class="trk-wk">';
      for (let c = 0; c < 7; c++) {
        const day = r * 7 + c - dow + 1;
        if (day < 1 || day > dim) { h += "<i></i>"; continue; }
        const ds_ = ym + "-" + pad(day), rec = DB.d[ds_], isT = ds_ === t, before = ds_ < S.START, fut = ds_ > t;
        let cls = "off", txt = "";
        if (!before && !fut) {
          const p = S.dayPct(rec, ds_);
          if (p == null) { const quiet = isT || ds_ === pend; cls = quiet ? "today" : "ghost"; txt = quiet ? "" : "0"; } else { cls = p >= 70 ? "c2" : p >= 40 ? "c1" : "c0"; txt = p; }
        }
        h += '<button class="trk-d ' + cls + (ds_ === date ? " sel" : "") + (isT ? " now" : "") + '" data-day="' + ds_ + '"' + (before || fut ? " disabled" : "") + '><span>' + day + "</span><em>" + txt + "</em></button>";
      }
      const w0 = S.ds(n0 + r * 7 - dow), ws = S.avg(DB.d, w0, S.ds(S.dn(w0) + 6), t, pend);
      h += '<div class="trk-ws">' + (ws == null ? "·" : ws + "%") + "</div></div>";
    }
    return h + '</div><div class="ad-note" style="margin-top:8px">Month score: <b>' + (ms == null ? "—" : ms + "%") + "</b>. Finished days with nothing logged count as 0. Tap a day to open or backfill it.</div></div>";
  }

  function renderLog() {
    const t = today(); let date = ui.date;
    if (!date || date > t || date < S.START) date = ui.date = t;
    const isToday = date === t, rec = isToday ? withRunning(recOf(date)) : recOf(date), sc = S.scoreDay(rec, date), subs = rec.s || [];
    let h = '<div class="trk-dn"><button class="ghost" data-nav="-1"' + (date <= S.START ? " disabled" : "") + ' aria-label="Previous day">‹</button><div><b>' +
      fmtD(date, { weekday: "short", day: "numeric", month: "short" }) + "</b>" + (isToday ? "" : ' <button class="ad-link" data-nav="today">back to today</button>') + '</div><button class="ghost" data-nav="1"' + (isToday ? " disabled" : "") + ' aria-label="Next day">›</button></div>';
    if (isToday && needYest(t)) h += '<div class="ad-note trk-ban">Yesterday’s NF / NM are not marked. <button class="ad-link" data-nav="-1">Mark them</button></div>';
    else if (!isToday) h += '<div class="ad-note trk-ban">Backfilling an earlier day.</div>';
    const pc = sc.logged ? sc.pct : null;
    h += '<div class="ad-card trk-score ' + (pc == null ? "" : pc >= 70 ? "g" : pc >= 40 ? "a" : "r") + '"><div class="ad-h">Day score</div><div class="trk-big">' + (pc == null ? "—" : pc + "%") + (pc == null ? "" : ' <span>' + tierName(pc) + "</span>") + "</div>" +
      '<div class="af-bar"><i style="width:' + (pc || 0) + '%"></i></div><div class="ad-note" style="margin-top:8px">Self-study <b>' + dur(sc.self) + "</b> (floor " + dur(S.FLOOR.P.floor) + ", good " + dur(S.FLOOR.P.good) + ")" +
      (sc.cls ? " · classes <b>" + dur(sc.cls) + "</b>" : "") + (sc.penalty ? ' · <b class="trk-neg">−' + sc.penalty + " pt for time-wasting</b>" : "") + "</div></div>";
    // subjects of the day
    h += '<div class="ad-card"><div class="ad-h">Today\'s subjects · Audit + up to ' + S.MAX_SUBJ + '</div><div class="trk-chipsrow">' + (window.Exam.show("AAPE") ? '<span class="trk-sj on fixed">Audit</span>' : "") +
      S.SUBJECTS.filter((s) => window.Exam.show(s)).map((s) => '<button class="trk-sj' + (subs.indexOf(s) >= 0 ? " on" : "") + '" data-subj="' + s + '">' + s + "</button>").join("") + "</div></div>";
    // study
    h += '<div class="ad-card"><div class="ad-h">Study</div>' + (window.Exam.show("AAPE") ? durRow("AU", "Audit", date, rec, S.FLOOR.AU, { must: true }) : "");
    subs.filter((s) => window.Exam.show(s)).forEach((s) => {
      h += '<div class="trk-sub">' + s + "</div>";
      const cs = S.isClassSubj(s);
      if (cs) h += durRow("C_" + s, "Class", date, rec, S.FLOOR.C, { must: true, att: true, hint: "Counts as attended from " + dur(S.FLOOR.C.floor) });
      h += durRow("R_" + s, "Revision", date, rec, S.FLOOR.R, { must: !cs }) + durRow("SP_" + s, "Practice", date, rec, S.FLOOR.SP);
    });
    if (!subs.length) h += '<div class="ad-note" style="margin-top:8px">Pick your subjects above to see their rows.</div>';
    h += "</div>";
    // body + checks
    h += '<div class="ad-card"><div class="ad-h">Body and discipline</div>' + durRow("S", "Sleep", date, rec, S.FLOOR.S, { must: true }) + durRow("H", "Fresh Up", date, rec, S.FLOOR.H, { must: true }) + triRow("nf", "NF", rec) + triRow("nm", "NM", rec) + streakHtml(t) + "</div>" + prayerHtml(date, rec);
    // leaks
    h += '<div class="ad-card"><div class="ad-h">Time-wasters (log them honestly)</div>' + Object.keys(S.LEAKS).map((k) => durRow(k, S.LEAKS[k].name, date, rec, null, { leak: k })).join("") + "</div>";
    // other tally categories
    h += '<div class="ad-card"><button class="ad-chh trk-oth" data-other="1" aria-expanded="' + !!ui.other + '"><span class="ad-chev">' + (ui.other ? "▾" : "▸") + '</span><b>Other Tally categories</b><span class="ad-sum">optional, not scored</span></button>' +
      (ui.other ? Object.keys(S.OTHER).filter((k) => k !== "SA").map((k) => durRow(k, S.OTHER[k], date, rec, null, { hint: "" })).join("") : "") + "</div>";
    h += calHtml(date, t) + '<div class="ad-sync trk-sync">' + esc(syncLine()) + "</div>";
    L.innerHTML = h;
  }

  // ---------- Reality view
  const daysTo = (d, t) => Math.max(0, S.dn(d) - S.dn(t));
  // AFM and Audit keep their own data; the Reality page only reads it (same storage keys as afm-ui.js / audit.js)
  function afmPlanNow() {
    try {
      const P = window.AfmPlan, A = window.AFM; if (!P || !A) return null;
      const rec = safe(lsGet("recall:afm:v1")).t || {}, lecs = [], done = {};
      A.chapters.forEach((c) => c.lecs.forEach((l) => lecs.push(l)));
      Object.keys(rec).forEach((id) => { if (rec[id] && rec[id].d) done[id] = rec[id].d; });
      return P.plan(lecs, done, today(), A.deadline);
    } catch (e) { return null; }
  }
  function examDate() { const c = safe(lsGet("recall:audit:v1")).cfg || {}; return /^\d{4}-\d{2}-\d{2}$/.test(c.exam || "") ? c.exam : window.Exam.FIRST; }
  function renderReal() {
    const t = today(), now = new Date(), st = S.stats(DB.d, t, now.getHours());
    const afmPlan = afmPlanNow(), exam = examDate();
    const c = { today: t, hour: now.getHours(), stats: st, jan31: daysTo("2027-01-31", t), feb28: daysTo("2027-02-28", t), mar31: daysTo("2027-03-31", t), exam: daysTo(exam, t),
      afm: afmPlan ? { need: afmPlan.need, left: afmPlan.remaining, target: afmPlan.target } : null };
    const v = M.verdict(st), msgs = M.build(c);
    const LV = ["good", "warn", "bad", "nuke"];
    let h = '<div class="trk-hero l' + v.lvl + '"><div class="ad-h">Reality check</div><div class="trk-verdict">' + esc(v.big) + '</div><div class="trk-vs">' + esc(v.sub) + "</div></div>";
    // numbers
    const big = (n, l, s) => '<div class="trk-num"><b>' + n + "</b><span>" + l + "</span><em>" + s + "</em></div>";
    h += '<div class="trk-nums">' + big(c.jan31, "days to 31 Jan", "AFM classes · DT and FR 1st revision") + big(c.feb28, "days to 28 Feb", "Audit first reading") + big(c.mar31, "days to 31 Mar", "this schedule ends") + big(c.exam, "days to exam", fmtD(exam)) + "</div>";
    h += boostHtml(st) + '<div class="ad-card">' + streakHtml(t) + "</div>";
    // hours
    const should = st.shouldFloor, actual = st.actual, goodS = st.shouldGood, mx = Math.max(goodS, actual, 1);
    h += '<div class="ad-card"><div class="ad-h">Self-study hours since ' + fmtD(S.START) + "</div>";
    if (st.past > 0) {
      h += '<div class="trk-hrs"><div><span>You should have (floor)</span><b>' + dur(should) + '</b></div><div><span>Target</span><b>' + dur(goodS) + '</b></div><div class="' + (actual >= should ? "ok" : "bad") + '"><span>You actually did</span><b>' + dur(actual) + "</b></div></div>" +
        '<div class="trk-hb"><i class="a" style="width:' + (actual / mx) * 100 + '%"></i><u style="left:' + (should / mx) * 100 + '%"></u><u class="g" style="left:' + (goodS / mx) * 100 + '%"></u></div>' +
        '<div class="ad-note" style="margin-top:8px">' + (actual >= goodS ? "Above target. Keep it." : actual >= should ? "Above the floor, below the target: <b>" + dur(goodS - actual) + "</b> short." : "<b>" + dur(should - actual) + " below even the floor.</b>") + " Floor is " + dur(S.FLOOR.P.floor) + "/day, target " + dur(S.FLOOR.P.good) + "/day (Audit + revision + practice, classes not counted). Class hours so far: " + dur(st.cls) + ".</div>";
    } else h += '<div class="ad-note">' + (st.pend ? "Starts counting as soon as yesterday is logged." : "No finished day to count yet.") + "</div>";
    h += "</div>";
    // leaks
    const l7 = st.last7, dsd = l7.days ? l7.DS : 0;
    if (l7.days) h += '<div class="ad-card"><div class="ad-h">Where the time went, last ' + l7.days + (l7.days === 1 ? " day" : " days") + '</div><div class="trk-hrs"><div class="' + (dsd > 60 ? "bad" : "") + '"><span>Doomscrolling</span><b>' + dur(l7.DS) + "</b></div><div><span>Social</span><b>" + dur(l7.SO) + "</b></div><div><span>Rest</span><b>" + dur(l7.RE) + "</b></div></div>" +
      '<div class="ad-note" style="margin-top:8px">Self-study in the same days: <b>' + dur(l7.study) + "</b>. Time-wasters: <b>" + dur(l7.DS + l7.SO + l7.SB) + "</b>.</div></div>";
    // AFM
    if (afmPlan) {
      h += '<div class="ad-card"><div class="ad-h">AFM pace you owe</div><div class="trk-hrs"><div><span>Left in batch</span><b>' + dur(afmPlan.remaining) + '</b></div><div class="' + (afmPlan.need > 0 ? "bad" : "ok") + '"><span>Owed today</span><b>' + dur(afmPlan.need) + "</b></div><div><span>Daily target</span><b>" + dur(afmPlan.target) + '</b></div></div><div class="ad-note" style="margin-top:8px">From your AFM tab. Audit pace lives in Subjects › Audit › Forecast.</div></div>';
    }
    // messages
    h += '<div class="ad-h" style="margin:14px 2px 8px">What the data says</div>' + msgs.map((m) => '<div class="trk-msg ' + LV[m.lvl] + '"><div class="trk-tag">' + esc(m.tag) + "</div>" + esc(m.text) + "</div>").join("");
    h += '<div class="ad-sync trk-sync">' + esc(syncLine()) + "</div>";
    R.innerHTML = h;
  }

  // ---------- switch + render
  function paintSwitch() {
    SW.querySelectorAll("[data-tv]").forEach((b) => { b.classList.toggle("on", b.dataset.tv === ui.sub); if (b.dataset.tv === "log") b.classList.toggle("dot", needYest(today())); });
    const TM = $("trkTime"); if (TM) TM.classList.toggle("hidden", ui.sub !== "time");
    ST.classList.toggle("hidden", ui.sub !== "study"); L.classList.toggle("hidden", ui.sub !== "log"); R.classList.toggle("hidden", ui.sub !== "time");
  }
  function render() {
    if (!isShown(SW)) return;
    paintSwitch();
    if (window.TimeUI) window.TimeUI.render();
    if (isShown(L)) renderLog();
    if (isShown(R)) renderReal();
  }
  function go(sub) {
    ui.sub = sub; saveUi(); paintSwitch();
    if (sub === "study") { if (window.AfmUI) window.AfmUI.render(); if (window.AuditUI) window.AuditUI.render(); }
    render();
    if (sub === "time" && window.TimeUI) window.TimeUI.show();
  }
  SW.addEventListener("click", (e) => { const b = e.target.closest("[data-tv]"); if (b) go(b.dataset.tv); });

  // ---------- events
  const sel = () => ui.date || today();
  L.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled) return;
    const date = sel();
    if (b.dataset.nav) { ui.date = b.dataset.nav === "today" ? today() : S.ds(S.dn(date) + +b.dataset.nav); ui.mon = null; render(); }
    else if (b.dataset.day) { ui.date = b.dataset.day; ui.mon = null; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (b.dataset.mon) { ui.mon = b.dataset.mon; render(); }
    else if (b.dataset.other) { ui.other = !ui.other; saveUi(); render(); }
    else if (b.dataset.subj) {
      const s = b.dataset.subj, cur = recOf(date).s;
      if (cur.indexOf(s) < 0 && cur.length >= S.MAX_SUBJ) { toast("Audit + " + S.MAX_SUBJ + " subjects a day, that's the rule. Untick one first."); return; }
      edit(date, (r) => { const i = r.s.indexOf(s); if (i >= 0) r.s.splice(i, 1); else r.s.push(s); });
    }
    else if (b.dataset.tri) { const k = b.dataset.tri, v = +b.dataset.v; edit(date, (r) => { r[k] = r[k] === v ? null : v; }); }
    else if (b.dataset.pick) {
      const k = b.dataset.pick, rec = recOf(date), leak = b.dataset.leak, label = b.closest(".trk-row").querySelector("b").childNodes[0].textContent.trim();
      const g = k.split("_"), tt = k === "AU" ? S.FLOOR.AU : k === "S" ? S.FLOOR.S : k === "H" ? S.FLOOR.H : g[0] === "R" ? S.FLOOR.R : g[0] === "SP" ? S.FLOOR.SP : g[0] === "C" ? S.FLOOR.C : null;
      const head = g.length > 1 ? g[1] + " " + label : label;
      openPicker({ title: head, value: S.mv(rec, k), t: tt, hint: leak ? "Warn over " + dur(S.LEAKS[leak].warn) + " · bad over " + dur(S.LEAKS[leak].bad) : "", onSet: (v) => setMin(date, k, v) });
    }
  });
  L.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.pray) { setMin(sel(), t.dataset.pray, t.checked ? 1 : 0); return; }
    if (t.dataset.att) { const k = t.dataset.att, date = sel(); setMin(date, k, t.checked ? Math.max(S.mv(recOf(date), k), 120) : 0); }
  });
  let toastEl, toastT;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.id = "adToast"; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.add("hidden"), 3500);
  }
  $("syncBtn").addEventListener("click", () => setTimeout(() => {
    if (!hasKey()) return;
    Object.keys(DB.d).forEach((k) => pend.add(k)); lsSet(PEND, JSON.stringify({ k: [...pend] })); syncAll();
  }, 0));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { if (today() !== lastDay) { lastDay = today(); ui.date = null; } syncAll(); } });
  window.addEventListener("online", syncAll);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePicker(); });
  let lastDay = today();
  setInterval(() => { const n = today(); if (n !== lastDay) { lastDay = n; ui.date = null; render(); } }, 60000);

  // time tracked on the Track page: copy the minutes of each category into that day's record
  async function fill(date, mins) {
    if (date < S.START) return;
    await pull(); // never write over a newer record from another device
    const rec = recOf(date), changed = Object.keys(mins).filter((k) => S.mv(rec, k) !== mins[k]);
    if (!changed.length) return;
    edit(date, (r) => {
      changed.forEach((k) => {
        if (mins[k] > 0) r.m[k] = mins[k]; else delete r.m[k];
        const m = /^(C|R|SP)_(\w+)$/.exec(k);
        if (m && mins[k] > 0 && r.s.indexOf(m[2]) < 0) { // a subject studied gets picked; an unused default makes room
          if (r.s.length >= S.MAX_SUBJ) { const i = r.s.findIndex((s) => !S.mv(r, "C_" + s) && !S.mv(r, "R_" + s) && !S.mv(r, "SP_" + s)); if (i >= 0) r.s.splice(i, 1); }
          if (r.s.length < S.MAX_SUBJ) r.s.push(m[2]);
        }
      });
    });
  }
  window.Tracker = { subjects: (d) => (DB.d[d] ? DB.d[d].s || [] : d === today() ? prevSubjects(d) : []), show(name) { if (name === "today") { render(); syncAll(); if (ui.sub === "time" && window.TimeUI) window.TimeUI.show(); } }, render, go, fill };
  paintSwitch();
})();
