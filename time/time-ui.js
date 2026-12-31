// Today › Track: tap a tile to start, edit the timeline, day / week totals, nudge and status-page setup.
// Finished time is copied into the daily Log (window.Tracker.fill), so the Log page no longer needs typing from Tally.
(function () {
  "use strict";
  const T = window.TimeCore, G = window.TimeGraph, S = window.TrackerScore, box = document.getElementById("trkTime");
  if (!T || !G || !S || !box || (window.Gate && !window.Gate.owner)) return;
  const LS = "recall:time:v1", SK = "recall:v3:synckey";
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let saved = {}; try { saved = JSON.parse(lsGet(LS)) || {}; } catch (e) {}
  const DB = saved.d || {}, pend = new Set(saved.p || []), dirty = new Set(saved.f || []); // dirty: "date|key" still to copy into the Log
  const persist = () => lsSet(LS, JSON.stringify({ d: DB, p: [...pend], f: [...dirty] }));

  const pad = (n) => String(n).padStart(2, "0");
  const dstr = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const day0 = (s) => new Date(s + "T00:00:00").getTime();
  const nextDay = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return dstr(d.getTime()); };
  const local = (ms) => (ms == null ? "" : dstr(ms) + "T" + pad(new Date(ms).getHours()) + ":" + pad(new Date(ms).getMinutes()));
  const clock = (ms) => new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const dur = (ms) => { const m = Math.floor(ms / 60000), h = Math.floor(m / 60); return h ? h + "h " + pad(m % 60) + "m" : m + "m"; };
  const timer = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return (s >= 3600 ? Math.floor(s / 3600) + ":" + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ":" + pad(s % 60); };
  const isShown = () => !box.closest(".hidden");

  let open = null, view = null, range = "day", syncMsg = "", links = null, setup = false;

  // ---------- saving, syncing, copying into the Log
  const datesOf = (x) => { const out = []; if (!x) return out; for (let d = dstr(x.s), end = dstr(x.e == null ? Date.now() : x.e), n = 0; d <= end && n < 4; d = nextDay(d, 1), n++) out.push(d); return out; };
  // minutes per Log key for a date; today counts finished entries only, earlier days include a still running one
  function logMin(db, date) {
    const from = day0(date), now = Date.now(), use = {};
    Object.values(db).forEach((x) => { if (!x.del && (x.e != null || date < dstr(now))) use[x.id] = x; });
    const t = T.totals(use, from, day0(nextDay(date, 1)), now), m = {};
    Object.keys(t).forEach((c) => (m[T.key(c)] = (m[T.key(c)] || 0) + t[c]));
    Object.keys(m).forEach((k) => (m[k] = Math.min(1439, Math.round(m[k] / 60000))));
    return m;
  }
  // only finished time counts, so a running or mis-tapped entry never wipes something typed into the Log
  const mark = (x) => { if (x && !x.del && x.e != null) datesOf(x).forEach((d) => dirty.add(d + "|" + T.key(x.c))); };
  function apply(fn) {
    const before = Object.assign({}, DB);
    fn(DB).forEach((id) => { pend.add(id); mark(before[id]); mark(DB[id]); });
    persist(); render(); flush().then(fill);
  }
  let filling = false;
  async function fill() {
    if (filling || !window.Tracker || !window.Tracker.fill) return;
    filling = true;
    try {
      const today = dstr(Date.now()), y = nextDay(today, -1);
      Object.values(DB).forEach((x) => { if (!x.del && x.e == null && x.s < day0(today)) dirty.add(y + "|" + T.key(x.c)); }); // ran past midnight
      const by = {};
      dirty.forEach((v) => { const p = v.split("|"); (by[p[0]] = by[p[0]] || []).push(p[1]); });
      for (const date of Object.keys(by)) {
        const all = logMin(DB, date), mins = {};
        by[date].forEach((k) => { mins[k] = all[k] || 0; dirty.delete(date + "|" + k); });
        await window.Tracker.fill(date, mins);
      }
      persist();
    } finally { filling = false; }
  }
  const hasKey = () => !!lsGet(SK);
  async function api(q, body) {
    const r = await fetch("/api/time" + q, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-sync-key": lsGet(SK) || "" }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error(r.status === 401 ? "wrong sync key" : "server error " + r.status);
    return r.json();
  }
  let flushing = null;
  function flush() {
    if (!hasKey() || !pend.size) return Promise.resolve();
    if (flushing) return flushing.then(flush);
    const sent = [...pend], items = {};
    sent.forEach((id) => { items[id] = DB[id]; });
    flushing = api("", { items })
      .then(() => { sent.forEach((id) => { if (DB[id] === items[id]) pend.delete(id); }); persist(); syncMsg = "synced"; })
      .catch((e) => { syncMsg = "not synced yet (" + e.message + "), will retry"; })
      .finally(() => { flushing = null; });
    return flushing;
  }
  async function pull() {
    if (!hasKey()) return;
    try {
      const { items } = await api("");
      Object.keys(items || {}).forEach((id) => {
        const r = items[id], mine = DB[id];
        if (mine && mine.ts >= r.ts) return;
        DB[id] = r; mark(mine); mark(r);
      });
      T.settle(DB, Date.now()).forEach((id) => { pend.add(id); mark(DB[id]); });
      const old = Date.now() - 70 * T.DAY;
      Object.keys(DB).forEach((id) => { if (DB[id].e != null && DB[id].e < old && !pend.has(id)) delete DB[id]; });
      syncMsg = "synced"; persist();
    } catch (e) { syncMsg = "not synced yet (" + e.message + ")"; }
  }
  async function syncAll() { await pull(); await flush(); render(); await fill(); }

  // ---------- page
  const bar = () => {
    const r = T.running(DB);
    if (!r) return '<div class="tm-now idle">Nothing is being tracked. Tap a tile.</div>';
    const i = T.info(r.c);
    const left = r.t ? '<em class="tm-left" data-left="' + (r.s + r.t * T.MIN) + '">' + leftText(r.s + r.t * T.MIN) + "</em>" : "";
    return '<div class="tm-now" style="--c:' + i.color + '"><button class="tm-cur" data-edit="' + r.id + '"><span class="tm-ic">' + i.icon + '</span><span><b>' + esc(i.name) + "</b><em>since " + clock(r.s) + ' · tap to edit</em></span></button><span class="tm-t" data-since="' + r.s + '">' + timer(Date.now() - r.s) + '</span><button class="tm-clock" data-timer="' + r.id + '" aria-label="Set a timer">⏱</button><button class="tm-stop" data-stop="1">Stop</button>' + left + "</div>";
  };
  function tiles() {
    const r = T.running(DB), cur = r ? T.info(r.c).group : "";
    let h = '<div class="tm-grid">';
    T.CATS.forEach((g, n) => {
      h += '<div class="tm-tile' + (cur === g.n ? " on" : "") + '" style="--c:' + g.c + '"><button class="tm-main" ' + (g.k ? 'data-start="' + g.k + '"' : 'data-open="' + n + '"') + "><span>" + g.i + "</span><b>" + esc(g.n) + "</b>" + leftTag(g.k || g.subs[0].k) + "</button>" +
        (g.subs ? '<button class="tm-arrow" data-open="' + n + '" aria-label="Sub-categories of ' + esc(g.n) + '" aria-expanded="' + (open === n) + '">' + (open === n ? "▴" : "▾") + "</button>" : "") + "</div>";
    });
    h += "</div>";
    if (open != null) {
      const g = T.CATS[open];
      h += '<div class="tm-subs" style="--c:' + g.c + '"><div class="ad-h">' + esc(g.n) + "</div>" + g.subs.map((s) => '<button class="tm-sub' + (r && r.c === s.k ? " on" : "") + '" data-start="' + s.k + '">' + s.i + " " + esc(s.n) + "</button>").join("") + "</div>";
    }
    return h;
  }
  const todayStr = () => dstr(Date.now());
  const allow = (c) => G.allowance(DB, c, todayStr(), Date.now());
  const mins = (m) => (m >= 60 ? Math.floor(m / 60) + "h " + pad(m % 60) + "m" : m + "m");
  const leftText = (end) => { const d = end - Date.now(); return d > 0 ? "⏱ " + timer(d) + " left" : "⏱ over by " + timer(-d) + ". Back to studies."; };
  function leftTag(c) { const a = allow(c); return a ? "<small>" + (a.out ? "limit used up" : mins(a.left) + " left") + "</small>" : ""; }
  const pickedOf = (d) => (window.Tracker && window.Tracker.subjects ? window.Tracker.subjects(d) : []);

  // ---------- score through the day: today (solid), yesterday (dotted, faded), 7-day average (faintest)
  function graph() {
    const c = G.curves(DB, todayStr(), pickedOf, Date.now());
    const W = 340, H = 170, L = 28, R = 8, Tp = 8, B = 20;
    const x = (m) => (L + ((W - L - R) * m) / 1440).toFixed(1), y = (p) => (Tp + (H - Tp - B) * (1 - p / 100)).toFixed(1);
    const line = (pts) => pts.map((p, i) => (i ? "L" : "M") + x(p[0]) + " " + y(p[1])).join("");
    const now = G.valueAt(c.today, c.nowMin);
    let s = '<svg class="tm-graph" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Score through the day">';
    [0, 25, 50, 75, 100].forEach((p) => (s += '<line class="gr" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(p) + '" y2="' + y(p) + '"/><text x="' + (L - 4) + '" y="' + (+y(p) + 3) + '" text-anchor="end">' + p + "</text>"));
    [[0, "12a"], [360, "6a"], [720, "12p"], [1080, "6p"], [1440, "12a"]].forEach((t, i) => (s += '<text x="' + x(t[0]) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? "start" : i === 4 ? "end" : "middle") + '">' + t[1] + "</text>"));
    if (c.week) s += '<path class="wk" d="' + line(c.week) + '"/>';
    if (c.yesterday) s += '<path class="yd" d="' + line(c.yesterday) + '"/>';
    s += '<path class="td" d="' + line(c.today) + '"/><circle class="dot" r="4" cx="' + x(c.nowMin) + '" cy="' + y(now) + '"/></svg>';
    const key = (cls, label, v) => '<div class="tm-key ' + cls + '"><i></i><span>' + label + "</span><b>" + (v == null ? "—" : v + "%") + "</b></div>";
    return '<div class="ad-card"><div class="ad-h">Score so far today</div><div class="tm-keys">' + key("td", "Today", now) +
      key("yd", "Yesterday, by now", c.yesterday ? G.valueAt(c.yesterday, c.nowMin) : null) +
      key("wk", c.days ? c.days + "-day average, by now" : "7-day average", c.week ? G.valueAt(c.week, c.nowMin) : null) + "</div>" + s +
      '<div class="ad-note">From tracked time only. Prayer, NF and NM ticks count in the Log score.' + (c.days < 7 ? " The average covers the days tracked so far." : "") + "</div></div>";
  }

  // ---------- used and left today
  function limits() {
    const today = todayStr(), m = G.minsUpTo(G.entriesOn(DB, today), day0(today), Date.now());
    const subs = G.subjects(m, pickedOf(today));
    const row = (label, value, note, pc, cls) => '<div class="tm-lim ' + cls + '"><div><b>' + esc(label) + "</b><span>" + value + '</span></div><div class="tm-bar"><i style="width:' + Math.min(100, pc) + '%"></i></div><em>' + note + "</em></div>";
    const max = ["DS", "SO.fri", "SB"].map((c) => { const a = allow(c); return row(a.name, mins(a.used) + " of " + mins(a.limit), a.out ? "Over by " + mins(a.used - a.limit) + (a.used > a.bad ? ", past the bad line (−2)" : ", bad line at " + mins(a.bad)) : mins(a.left) + " left", (100 * a.used) / a.limit, a.out ? "over" : "max"); });
    const goal = (label, v, t) => row(label, mins(v) + " of " + mins(t.good != null && v >= t.floor ? t.good : t.floor), v < t.floor ? mins(t.floor - v) + " to the floor" : t.good != null && v < t.good ? "Floor done. " + mins(t.good - v) + " to good" : "Done ✓", (100 * v) / (t.good != null && v >= t.floor ? t.good : t.floor), v >= t.floor ? "met" : "min");
    const self = subs.reduce((a, s) => a + (m["R_" + s] || 0) + (m["SP_" + s] || 0), m.AU || 0);
    const min = [goal("Self-study", self, S.FLOOR.P)];
    if (window.Exam.auditOn(today)) min.push(goal("Audit", m.AU || 0, S.FLOOR.AU));
    subs.forEach((s) => { if (S.isClassSubj(s)) min.push(goal(s + " class", m["C_" + s] || 0, S.FLOOR.C)); min.push(goal(s + " revision", m["R_" + s] || 0, S.FLOOR.R), goal(s + " practice", m["SP_" + s] || 0, S.FLOOR.SP)); });
    min.push(goal("Sleep", m.S || 0, S.FLOOR.S), goal("Fresh Up", m.H || 0, S.FLOOR.H));
    return '<div class="ad-card"><div class="ad-h">Limits today</div>' + max.join("") + '<div class="ad-h tm-h2">Still to reach</div>' + min.join("") + "</div>";
  }

  function timeline() {
    const today = dstr(Date.now()), date = view || today, from = day0(date), to = day0(nextDay(date, 1)), now = Date.now();
    const list = T.live(DB).filter((x) => x.s < to && (x.e == null ? now : x.e) > from).reverse();
    let h = '<div class="ad-card"><div class="trk-dn"><button class="ghost" data-day="-1" aria-label="Previous day">‹</button><div><b>' + (date === today ? "Today" : new Date(from).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })) +
      '</b></div><button class="ghost" data-day="1" aria-label="Next day"' + (date === today ? " disabled" : "") + ">›</button></div>";
    h += list.length ? list.map((x) => {
      const i = T.info(x.c);
      return '<button class="tm-row" data-edit="' + x.id + '" style="--c:' + i.color + '"><span class="tm-ic">' + i.icon + "</span><span><b>" + esc(i.name) + "</b><em>" + clock(x.s) + " – " + (x.e == null ? "now" : clock(x.e)) + "</em></span><strong>" + dur((x.e == null ? now : x.e) - x.s) + "</strong></button>";
    }).join("") : '<div class="ad-note">Nothing tracked on this day.</div>';
    return h + '<p><button class="ghost" data-add="1">+ Add missed time</button></p></div>';
  }
  function totals() {
    const today = dstr(Date.now()), date = view || today;
    const first = range === "week" ? nextDay(date, -((new Date(date + "T12:00:00").getDay() + 6) % 7)) : date;
    const t = T.totals(DB, day0(first), day0(nextDay(first, range === "week" ? 7 : 1)), Date.now()), g = {};
    Object.keys(t).forEach((c) => { const n = T.info(c).group; (g[n] = g[n] || { ms: 0, color: T.info(c).color, subs: [] }); g[n].ms += t[c]; if (T.info(c).name.indexOf("·") > 0) g[n].subs.push([T.info(c).name.split("· ")[1], t[c]]); });
    const names = Object.keys(g).sort((a, b) => g[b].ms - g[a].ms), all = names.reduce((a, n) => a + g[n].ms, 0);
    return '<div class="ad-card"><div class="ad-sub"><button data-range="day" class="' + (range === "day" ? "on" : "") + '">Day</button><button data-range="week" class="' + (range === "week" ? "on" : "") + '">Week</button></div>' +
      '<div class="ad-note">Tracked <b>' + dur(all) + "</b></div>" + names.map((n) => '<div class="tm-tot" style="--c:' + g[n].color + '"><div><b>' + esc(n) + "</b><span>" + dur(g[n].ms) + " · " + Math.round((100 * g[n].ms) / all) + '%</span></div><i style="width:' + (100 * g[n].ms) / all + '%"></i>' +
        (g[n].subs.length ? "<em>" + g[n].subs.map((s) => esc(s[0]) + " " + dur(s[1])).join(" · ") + "</em>" : "") + "</div>").join("") + "</div>";
  }
  function setupCard() {
    let h = '<div class="ad-card"><button class="ad-chh trk-oth" data-setup="1" aria-expanded="' + setup + '"><span class="ad-chev">' + (setup ? "▾" : "▸") + "</span><b>Nudges and status page</b></button>";
    if (!setup) return h + "</div>";
    if (!links) return h + '<div class="ad-note">' + (syncMsg.indexOf("not") === 0 ? "Could not load. Check the connection and sync key." : "Loading…") + "</div></div>";
    const o = location.origin, row = (label, url) => '<div class="tm-link"><span>' + label + '</span><button class="ghost" data-copy="' + esc(url) + '">Copy link</button></div>';
    h += '<p><button class="ghost" data-push="1">Turn on notifications on this device</button></p>' +
      '<div class="ad-note"><b>1. Status page</b>: send this to your accountability partner. View only.</div>' + row("Status page", o + "/status?k=" + links.status) +
      '<div class="ad-note"><b>2. Nudge timer</b>: on cron-job.org (free) make a job that opens this link every 1 minute.</div>' + row("Nudge link", o + "/api/time?do=nudge&t=" + links.hook) +
      '<div class="ad-note"><b>3. Auto-detect doomscrolling</b>: Shortcuts › Automation › App › pick Instagram, YouTube etc. › Run Immediately › action “Get Contents of URL”. One automation for “Is Opened”, one for “Is Closed”. Keep these two links private.</div>' +
      row("App opened", o + "/api/time?do=start&c=DS&t=" + links.hook) + row("App closed", o + "/api/time?do=back&c=DS&t=" + links.hook) +
      '<div class="ad-note"><b>4. Wake check</b>: “Get Contents of URL” on this link returns plain text: Sleep, another category, or Not tracking. View only.</div>' + row("Wake check", o + "/api/time?do=now&t=" + links.status);
    return h + "</div>";
  }
  function render() {
    if (!isShown()) return;
    box.innerHTML = bar() + graph() + tiles() + limits() + timeline() + totals() + setupCard() + '<div class="ad-sync">' + esc(hasKey() ? "☁ " + (syncMsg || "sync on") : "Saved on this device only.") + "</div>";
  }

  // ---------- edit / split / add
  let dlg = null;
  function editor(id) {
    const now = Date.now(), date = view || dstr(now);
    const s0 = id ? DB[id].s : Math.min(now - 30 * T.MIN, day0(date) + 12 * 3600000);
    const x = id ? DB[id] : { c: "DS", s: s0, e: s0 + 30 * T.MIN };
    if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.className = "tm-dlg";
    const opts = T.CATS.map((g) => '<optgroup label="' + esc(g.n) + '">' + (g.k ? [{ k: g.k, n: g.n, i: g.i }] : []).concat(g.subs || []).map((s) => '<option value="' + s.k + '"' + (s.k === x.c ? " selected" : "") + ">" + s.i + " " + esc(s.n) + (g.subs ? " (" + esc(g.n) + ")" : "") + "</option>").join("") + "</optgroup>").join("");
    const nudgeBy = (f) => '<span class="tm-pm"><button type="button" class="ghost" data-pm="' + f + '" data-v="-5">−5m</button><button type="button" class="ghost" data-pm="' + f + '" data-v="5">+5m</button></span>';
    dlg.innerHTML = "<h3>" + (id ? "Edit entry" : "Add missed time") + "</h3><label>Category<select name=\"c\">" + opts + "</select></label>" +
      '<label>Start<input type="datetime-local" name="s" value="' + local(x.s) + '">' + nudgeBy("s") + "</label>" +
      (x.e == null ? '<div class="ad-note">Still running.</div>' : '<label>End<input type="datetime-local" name="e" value="' + local(x.e) + '">' + nudgeBy("e") + "</label>") +
      (id ? '<label>Split at<input type="datetime-local" name="at" value="' + local(x.s + ((x.e == null ? now : x.e) - x.s) / 2) + '"></label><button type="button" class="ghost" data-do="split">Split into two</button>' : "") +
      (id ? "" : '<div class="ad-note">Anything already tracked in this window gets trimmed.</div>') + '<div class="tm-msg" role="alert"></div><div class="tm-btns">' + (id ? '<button type="button" class="ghost danger" data-do="del">Delete</button>' : "") + '<span></span><button type="button" class="ghost" data-do="x">Cancel</button><button type="button" class="trk-go" data-do="save">Save</button></div>';
    document.body.appendChild(dlg);
    const f = (n) => dlg.querySelector("[name=" + n + "]"), say = (m) => (dlg.querySelector(".tm-msg").textContent = m);
    // the picker drops seconds: keep the original value unless the minute was changed
    const read = (n, old) => (old != null && f(n).value === local(old) ? old : new Date(f(n).value).getTime());
    const close = () => { dlg.close(); dlg.remove(); dlg = null; };
    dlg.addEventListener("cancel", () => { dlg.remove(); dlg = null; });
    dlg.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      if (b.dataset.pm) { const i = f(b.dataset.pm), v = new Date(i.value).getTime(); if (v) i.value = local(v + +b.dataset.v * T.MIN); return; }
      const a = b.dataset.do, t = Date.now();
      if (a === "x") return close();
      if (a === "del") { if (confirm("Delete this entry?")) { close(); apply((db) => T.remove(db, id, t)); } return; }
      if (a === "split") {
        const at = new Date(f("at").value).getTime();
        if (!(at > x.s && at < (x.e == null ? t : x.e))) return say("The split time must be between the start and the end.");
        close(); return apply((db) => T.split(db, id, at, t));
      }
      const s = read("s", id ? x.s : null), e = x.e == null ? null : read("e", id ? x.e : null);
      if (!s || (e != null && !e)) return say("Fill in the times.");
      if (s > t || (e != null && e > t + 60000)) return say("Times cannot be in the future.");
      if (e != null && e <= s) return say("End must be after start.");
      if (e != null && e - s > T.DAY) return say("One entry cannot be longer than 24 hours.");
      const c = f("c").value;
      close(); apply((db) => T.place(db, { id: id || T.newId(t), c, s, e }, t));
    });
    dlg.showModal();
  }

  // ---------- start confirmation (time-wasters) and timers
  function modal(html) {
    if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.className = "tm-dlg"; dlg.innerHTML = html;
    document.body.appendChild(dlg);
    dlg.addEventListener("cancel", () => { dlg.remove(); dlg = null; });
    dlg.showModal();
    return dlg;
  }
  const shut = () => { if (dlg) { dlg.close(); dlg.remove(); dlg = null; } };
  const timerPick = (cur) => '<div class="ad-note">Timer (optional). It nudges you; tracking keeps running.</div><div class="tm-chips">' +
    [0, 5, 10, 15, 25, 45].map((v) => '<button type="button" class="ghost' + (v === (cur || 0) ? " on" : "") + '" data-min="' + v + '">' + (v ? v + "m" : "None") + "</button>").join("") +
    '</div><label>Other (minutes)<input type="number" name="min" min="1" max="1440" inputmode="numeric" value="' + (cur && [5, 10, 15, 25, 45].indexOf(cur) < 0 ? cur : "") + '"></label>';
  function timerDialog(cur, head, go, done) {
    let val = cur || 0;
    const d = modal(head + timerPick(cur) + '<div class="tm-btns"><span></span><button type="button" class="ghost" data-do="x">Cancel</button><button type="button" class="trk-go" data-do="go">' + go + "</button></div>");
    const inp = d.querySelector("[name=min]");
    inp.addEventListener("input", () => { val = Math.min(1440, Math.max(0, Math.floor(+inp.value || 0))); d.querySelectorAll("[data-min]").forEach((b) => b.classList.remove("on")); });
    d.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.min != null) { val = +b.dataset.min; inp.value = ""; d.querySelectorAll("[data-min]").forEach((o) => o.classList.toggle("on", o === b)); return; }
      shut(); if (b.dataset.do === "go") done(val);
    });
  }
  function askStart(code) {
    const r = T.running(DB);
    if (r && r.c === code) return;
    const begin = (t) => apply((db) => T.start(db, code, Date.now(), t || undefined));
    const a = allow(code);
    if (!a) return begin();
    const i = T.info(code);
    timerDialog(0, "<h3>Start " + esc(i.name) + '?</h3><p class="tm-used' + (a.out ? " over" : "") + '">Today: ' + mins(a.used) + " of " + mins(a.limit) + " used. " + (a.out ? "Limit used up." : mins(a.left) + " left.") + "</p>", "Start", (t) => {
      const now = allow(code);
      if (!now.out) return begin(t);
      const d = modal('<h3>Your limit is used up</h3><p class="tm-used over">' + esc(now.name) + " is at " + mins(now.used) + " today against a limit of " + mins(now.limit) + '.</p><p>Are you still doing it, even though the limit is over?</p><div class="tm-btns"><button type="button" class="ghost danger" data-do="yes">Yes, track it</button><span></span><button type="button" class="trk-go" data-do="no">No, back to study</button></div>');
      d.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; shut(); if (b.dataset.do === "yes") begin(t); });
    });
  }
  function askTimer(id) {
    const x = DB[id];
    timerDialog(x.t, "<h3>Timer for " + esc(T.info(x.c).name) + '</h3><p class="ad-note">Counted from when you started (' + clock(x.s) + ").</p>", "Set", (t) => apply((db) => T.setTimer(db, id, t, Date.now())));
  }
  // while the page is open: sound + banner when the timer runs out (closed page: the push nudge does it)
  let rung = lsGet("recall:time:rung") || "", audio = null;
  const unlock = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {} };
  function ring() {
    const r = T.running(DB);
    if (!r || !r.t || Date.now() < r.s + r.t * T.MIN || rung === r.id + ":" + r.t) return;
    rung = r.id + ":" + r.t; lsSet("recall:time:rung", rung);
    const text = r.t + " minutes are over. Back to studies.";
    try { [0, 0.4, 0.8].forEach((at) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(audio.destination); o.start(audio.currentTime + at); o.stop(audio.currentTime + at + 0.25); }); } catch (e) {}
    const d = document.createElement("button"); d.className = "tm-banner"; d.textContent = text + "  ✕"; d.onclick = () => d.remove(); document.body.appendChild(d);
    try { if (window.Notification && Notification.permission === "granted") new Notification("CaReviser", { body: text }); } catch (e) {}
  }

  // ---------- notifications
  const b64 = (s) => Uint8Array.from(atob((s + "===".slice((s.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  async function enablePush() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return alert("Notifications need the site opened from its Home Screen icon (iPadOS 16.4 or later). If you are already there, remove the icon, add it again and enter the sync key.");
    try {
      if ((await Notification.requestPermission()) !== "granted") return alert("Notifications are blocked. Allow them in Settings.");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(links.vapid) });
      const r = await api("?do=subscribe", { sub: sub.toJSON() });
      alert(r.sent ? "Done. You should get a test notification now." : "Saved, but the test notification could not be sent.");
    } catch (e) { alert("Could not turn on notifications: " + e.message); }
  }
  async function loadLinks() { if (links || !hasKey()) return; try { links = await api("?do=links"); } catch (e) { syncMsg = "not synced yet (" + e.message + ")"; } render(); }

  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled) return;
    const d = b.dataset, t = Date.now();
    unlock();
    if (d.start) { open = null; view = null; render(); askStart(d.start); }
    else if (d.timer) askTimer(d.timer);
    else if (d.open != null) { open = open === +d.open ? null : +d.open; render(); }
    else if (d.stop) apply((db) => T.stop(db, t));
    else if (d.edit) editor(d.edit);
    else if (d.add) editor(null);
    else if (d.day) { const n = nextDay(view || dstr(t), +d.day); view = n >= dstr(t) ? null : n; render(); }
    else if (d.range) { range = d.range; render(); }
    else if (d.setup) { setup = !setup; render(); if (setup) loadLinks(); }
    else if (d.push) enablePush();
    else if (d.copy) navigator.clipboard.writeText(d.copy).then(() => { b.textContent = "Copied"; }, () => prompt("Copy this link", d.copy));
  });
  setInterval(() => { if (!isShown()) return; const el = box.querySelector("[data-since]"); if (el) el.textContent = timer(Date.now() - +el.dataset.since); const l = box.querySelector("[data-left]"); if (l) l.textContent = leftText(+l.dataset.left); }, 1000);
  setInterval(ring, 1000);
  // keep the graph and the limits moving while a timer runs
  setInterval(() => { if (document.visibilityState === "visible" && isShown() && !dlg) render(); }, 60000);
  // pick up changes made by the Shortcut automation or another device
  setInterval(() => { if (document.visibilityState === "visible" && isShown() && !dlg) syncAll(); }, 30000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncAll(); });
  window.addEventListener("online", syncAll);
  function liveMins() {
    const r = T.running(DB); if (!r) return null;
    const today = todayStr(), m = G.minsUpTo(G.entriesOn(DB, today), day0(today), Date.now()), k = T.key(r.c);
    return m[k] ? { k, min: Math.min(1439, m[k]) } : null;
  }
  window.TimeUI = { show() { render(); syncAll(); }, render, liveMins };
  syncAll();
})();
