// Audit tab: topic index with tick boxes, today's revision list, and a workload forecast.
// Scheduling maths lives in planner.js. Data is saved on this device and (if sync is on) in Redis via /api/audit.
(function () {
  "use strict";
  const P = window.AuditPlanner, V = document.getElementById("auditView");
  if (!P || !V || !document.getElementById("tabAudit")) return;
  const A = window.AUDIT || { chapters: [] };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const safe = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const LS = "recall:audit:v1", PEND = "recall:audit:pend", UI = "recall:audit:ui2", SK = "recall:v3:synckey";

  const pad = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const fmtD = (s, wk) => new Date(P.dn(s) * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "short", weekday: wk ? "short" : undefined, timeZone: "UTC" });
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && P.ds(P.dn(s)) === s;
  const mm = (x) => Math.round(x);

  // ---------- data
  const topics = [];
  A.chapters.forEach((ch) => ch.topics.forEach((tp) => topics.push(Object.assign({}, tp, { chId: ch.id, chN: ch.n, chName: ch.name }))));
  const byId = {}; topics.forEach((t) => (byId[t.id] = t));
  // whole-book map (audit/syllabus.js): which chapters exist, and how many pages each has
  const syl = A.syllabus || [], pagesOf = (s) => s.to - s.from + 1;
  const sylOf = (ch) => syl.find((s) => s.id === String(ch.n));
  const pagesIndexed = A.chapters.reduce((a, ch) => { const s = sylOf(ch); return a + (s ? pagesOf(s) : ch.topics.length / 1.5); }, 0);
  const defaultMpp = pagesIndexed ? topics.reduce((a, x) => a + x.min, 0) / pagesIndexed : 5; // my estimate, minutes per page
  const DB = Object.assign({ t: {}, cfg: {}, cts: 0 }, safe(lsGet(LS)));
  const pend = new Set(safe(lsGet(PEND)).k || []);
  const ui = Object.assign({ open: false, sub: "today", closed: [], up: false }, safe(lsGet(UI)));
  const saveUi = () => lsSet(UI, JSON.stringify(ui));
  const items = () => topics.map((tp) => ({ tp, st: DB.t[tp.id] && DB.t[tp.id].d0 ? DB.t[tp.id] : null }));
  const cfg = () => { const c = P.cfgOf(DB.cfg); P.setScale(c.mpp ? c.mpp / defaultMpp : 1); return c; };
  const blank = () => ({ d0: null, s: 0, last: null, due: null, ideal: null, w: null, ov: null, fin: false, l: [], ts: Date.now() });
  const put = (id, st) => { DB.t[id] = st; pend.add(id); };
  function commit() {
    lsSet(LS, JSON.stringify(DB)); lsSet(PEND, JSON.stringify({ k: [...pend] })); flush();
  }
  function setCfg(patch) {
    DB.cfg = Object.assign({}, DB.cfg, patch); DB.cts = Date.now(); pend.add("_cfg"); commit();
  }
  function settleNow() {
    const ch = P.settle(items(), cfg(), today()), ids = Object.keys(ch);
    ids.forEach((id) => put(id, ch[id]));
    if (ids.length) commit();
    return ids.length;
  }

  // ---------- sync (same SYNC_KEY as the rest of the site)
  let syncMsg = "";
  const hasKey = () => !!lsGet(SK);
  const setSync = (m) => { syncMsg = m; const el = V.querySelector(".ad-sync"); if (el) el.textContent = syncLine(); };
  const syncLine = () => (hasKey() ? "☁ " + (syncMsg || "sync on") : "Saved on this device only. Tap “Set up sync” (top right) to use Audit on all your devices.");
  async function api(method, body) {
    const r = await fetch("/api/audit", { method, headers: { "content-type": "application/json", "x-sync-key": lsGet(SK) || "" }, body: body ? JSON.stringify(body) : undefined });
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
        if (k === "_cfg") {
          if ((r.ts || 0) > DB.cts) { DB.cfg = {}; ["budget", "exam", "learnBy", "fullRev", "pages", "mpp"].forEach((f) => { if (r[f] != null) DB.cfg[f] = r[f]; }); DB.cts = r.ts; changed = true; }
        } else if (!DB.t[k] || (r.ts || 0) > (DB.t[k].ts || 0)) { DB.t[k] = r; changed = true; }
      });
      if (changed) lsSet(LS, JSON.stringify(DB));
      setSync("synced");
      return changed;
    } catch (e) { syncErr(e); return false; }
  }
  async function syncAll() {
    await pull(); settleNow(); await flush(); render(); updateBadge();
  }

  // ---------- actions
  let toastEl, toastT, undoFn = null;
  function toast(msg, undo) {
    if (!toastEl) {
      toastEl = document.createElement("div"); toastEl.id = "adToast"; document.body.appendChild(toastEl);
      toastEl.addEventListener("click", (e) => { if (e.target.dataset.act === "undo" && undoFn) { undoFn(); undoFn = null; toastEl.classList.add("hidden"); } });
    }
    undoFn = undo || null;
    toastEl.innerHTML = esc(msg) + (undo ? ' <button data-act="undo">Undo</button>' : "");
    toastEl.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.add("hidden"), 6000);
  }
  function restore(id, prev) { put(id, Object.assign({}, prev, { ts: Date.now() })); commit(); render(); updateBadge(); }
  function grade(id, g) {
    const tp = byId[id], st = DB.t[id]; if (!tp || !st || !st.d0) return;
    const prev = JSON.parse(JSON.stringify(st)), n = P.review(tp, st, g, items(), cfg(), today());
    put(id, n); commit(); render(); updateBadge();
    toast(n.due ? "Next revision: " + fmtD(n.due, true) : "All revisions done for this topic", () => restore(id, prev));
  }
  function toggle(id, checked) {
    const tp = byId[id], prev = DB.t[id] ? JSON.parse(JSON.stringify(DB.t[id])) : null; if (!tp) return;
    if (checked) {
      const n = P.learn(tp, today(), items(), cfg(), today());
      put(id, n); commit(); render(); updateBadge();
      toast(n.due ? "First revision: " + fmtD(n.due, true) : "Done", () => (prev ? restore(id, prev) : (put(id, blank()), commit(), render(), updateBadge())));
    } else {
      if (prev && prev.l && prev.l.length && !confirm("Remove this topic's completion and its revision history?")) { render(); return; }
      put(id, blank()); commit(); render(); updateBadge();
      if (prev && prev.d0) toast("Marked as not done", () => restore(id, prev));
    }
  }
  function editDate(id) {
    const tp = byId[id], st = DB.t[id]; if (!tp || !st || !st.d0) return;
    const v = prompt("Date you finished this topic (YYYY-MM-DD):", st.d0); if (v === null) return;
    const d = v.trim();
    if (!isDate(d) || d > today()) { alert("Use today's or an earlier date, like " + today() + "."); return; }
    if (st.l.length && !confirm("Changing the date restarts this topic's revision schedule. Continue?")) return;
    put(id, P.learn(tp, d, items(), cfg(), today())); commit(); render(); updateBadge();
  }
  function respread() {
    const ch = P.respread(items(), cfg(), today()), ids = Object.keys(ch);
    ids.forEach((id) => put(id, ch[id])); if (ids.length) commit();
    render(); toast(ids.length ? ids.length + " upcoming revisions moved to lighter days" : "Already balanced, nothing to move");
  }

  // ---------- views
  const tagsOf = (tp) => (tp.star ? '<span class="ad-tag star">★ important</span>' : "") + (tp.pt || []).map((p) => '<span class="ad-tag pt">' + esc(p) + "</span>").join("");

  function dueList(t) {
    return items().filter((x) => x.st && x.st.due && x.st.due <= t)
      .sort((a, b) => (b.st.ov ? 1 : 0) - (a.st.ov ? 1 : 0) || (b.tp.star ? 1 : 0) - (a.tp.star ? 1 : 0) || topics.indexOf(a.tp) - topics.indexOf(b.tp));
  }
  function renderToday(c, t) {
    const due = dueList(t), all = items(), learned = all.filter((x) => x.st).length;
    const m = due.reduce((a, x) => a + P.mins(byTp(x.tp), x.st.s), 0);
    let h = '<div class="ad-card"><div class="ad-h">Today · ' + fmtD(t, true) + "</div>";
    if (!learned) {
      h += '<div class="ad-big">Nothing to revise yet</div><div class="ad-note">Tick a topic in the <b>Index</b> tab when you finish it. Its revisions will show up here on the right days.</div></div>';
      return h;
    }
    const cls = m <= c.budget ? "good" : m <= c.budget * 1.25 ? "more" : "high";
    h += '<div class="ad-big">' + (due.length ? due.length + (due.length === 1 ? " topic" : " topics") + " · ~" + mm(m) + " min" : "All clear for today") + "</div>";
    if (due.length) {
      h += '<span class="ad-pill ' + cls + '">' + (m <= c.budget ? "within your " + c.budget + " min" : "~" + mm(m - c.budget) + " min over your " + c.budget + " min") + "</span>";
      if (m > c.budget) h += '<div class="ad-note" style="margin-top:8px">Short on time? Do the ★ topics first. Whatever you skip slides forward by itself, nothing piles up.</div>';
    } else {
      const next = all.filter((x) => x.st && x.st.due && x.st.due > t).map((x) => x.st.due).sort()[0];
      h += '<div class="ad-note">' + (next ? "Next revision: <b>" + fmtD(next, true) + "</b>." : "Every learned topic has finished its schedule.") + "</div>";
    }
    h += "</div>";
    due.forEach(({ tp, st }) => {
      const T = byTp(tp);
      h += '<div class="ad-item"><div class="ad-t">' + esc(T.t) + '</div><div class="ad-m"><span>' + esc(T.chName) + " · pg " + esc(T.pg) + "</span>" + tagsOf(T) +
        '<span>~' + mm(P.mins(T, st.s)) + " min · revision " + (st.s + 1) + "</span>" + (st.ov ? '<span class="ad-tag slip">slipped from ' + fmtD(st.ov) + "</span>" : "") + "</div>" +
        '<div class="ad-g"><button class="easy" data-act="grade" data-g="easy" data-id="' + esc(tp.id) + '">Easy</button><button class="ok" data-act="grade" data-g="ok" data-id="' + esc(tp.id) + '">Okay</button><button class="hard" data-act="grade" data-g="hard" data-id="' + esc(tp.id) + '">Hard</button></div></div>';
    });
    // next 7 days
    const per = {}; all.forEach(({ tp, st }) => { if (st && st.due && st.due > t) { const p = per[st.due] || (per[st.due] = { n: 0, m: 0 }); p.n++; p.m += P.mins(byTp(tp), st.s); } });
    const days = Object.keys(per).filter((d) => P.dn(d) <= P.dn(t) + 7).sort();
    if (days.length) {
      h += '<div class="ad-card"><button class="ad-chh" style="padding:0" data-act="up" aria-expanded="' + !!ui.up + '"><span class="ad-chev">' + (ui.up ? "▾" : "▸") + '</span><b class="ad-h">Coming up · next 7 days</b></button>' +
        (ui.up ? '<table class="ad-up">' + days.map((d) => "<tr><td>" + fmtD(d, true) + "</td><td>" + per[d].n + (per[d].n === 1 ? " topic" : " topics") + " · ~" + mm(per[d].m) + " min</td></tr>").join("") + "</table>" : "") + "</div>";
    }
    return h;
  }
  const byTp = (tp) => byId[tp.id] || tp;

  function chapterRows(ch, t) {
    return ch.topics.map((tp) => {
      const st = DB.t[tp.id] && DB.t[tp.id].d0 ? DB.t[tp.id] : null, n = st ? st.l.length : 0;
      let status = "";
      if (st) status = "<span>Learned " + fmtD(st.d0) + " · " + n + (n === 1 ? " revision" : " revisions") + " done · " + (st.due ? "next " + (st.due <= t ? "due today" : fmtD(st.due)) : "schedule finished") + '</span> <button class="ad-link" data-act="date" data-id="' + esc(tp.id) + '">change date</button>';
      return '<div class="ad-row' + (st ? " done" : "") + '"><input type="checkbox" aria-label="Mark done" data-chk="' + esc(tp.id) + '"' + (st ? " checked" : "") + '><div><div class="ad-t">' + esc(tp.t) + '</div><div class="ad-m"><span>pg ' + esc(tp.pg) + "</span>" + tagsOf(tp) + "<span>~" + mm(P.mins(tp, 0)) + " min</span>" + status + "</div></div></div>";
    }).join("");
  }
  function renderIndex(t) {
    const rows = syl.length ? syl : A.chapters.map((ch) => ({ id: String(ch.n), name: ch.name, from: 0, to: 0 }));
    if (!rows.length) return '<div class="ad-empty">No topics indexed yet.</div>';
    return '<div class="ad-note" style="margin:0 2px 10px">Tap a chapter to open it, then tick topics as you finish them. Greyed chapters get a topic list once their notes are indexed.</div>' + rows.map((s) => {
      const ch = A.chapters.find((c) => String(c.n) === s.id), label = "Ch " + esc(s.id) + " · " + esc(ch ? ch.name : s.name);
      if (!ch) return '<div class="ad-ch off"><div class="ad-off"><b>' + label + "</b><span>pp " + s.from + "–" + s.to + " · " + pagesOf(s) + " pages · not indexed yet</span></div></div>";
      const done = ch.topics.filter((x) => DB.t[x.id] && DB.t[x.id].d0).length, closed = ui.closed.includes(ch.id);
      return '<div class="ad-ch"><button class="ad-chh" data-act="ch" data-id="' + esc(ch.id) + '" aria-expanded="' + !closed + '"><span class="ad-chev">' + (closed ? "▸" : "▾") + "</span><b>" + label + '</b><span class="ad-sum">' + done + " / " + ch.topics.length + " learned</span></button>" + (closed ? "" : chapterRows(ch, t)) + "</div>";
    }).join("");
  }

  function renderForecast(c, t) {
    if (!topics.length) return '<div class="ad-empty">Index a chapter first.</div>';
    const meta = {
      pagesIndexed, tpp: topics.length / pagesIndexed,
      avgMin: topics.reduce((a, x) => a + x.min, 0) / topics.length, starFrac: topics.filter((x) => x.star).length / topics.length,
    };
    const f = P.forecast(items(), meta, c, t);
    const head = {
      good: c.budget + " min a day is comfortably enough.", tight: c.budget + " min a day is enough, but tight at the busiest time.",
      more: c.budget + " min a day will not be enough at the busiest time.", high: c.budget + " min a day is not enough.",
    }[f.status];
    let h = '<div class="ad-card"><span class="ad-pill ' + f.status + '">' + (f.status === "good" ? "On track" : f.status === "tight" ? "Tight" : "Needs more time") + '</span><div class="ad-big">' + head + "</div>";
    if (f.busy) h += '<div class="ad-note">Busiest week: <b>' + fmtD(f.busy.from) + " – " + fmtD(f.busy.to) + "</b>, about <b>" + mm(f.busy.avg) + " min/day</b>. For the whole period, plan about <b>" + f.need + " min/day</b>.</div>";
    if (f.status === "more" || f.status === "high") {
      h += '<div class="ad-note" style="margin-top:8px">Days over ' + c.budget + " min begin around <b>" + (f.firstOver ? fmtD(f.firstOver, true) : "later") + "</b>. To clear every revision on time, free up about <b>" + Math.max(5, Math.ceil((f.need - c.budget) / 5) * 5) + " min/day</b> from then (from new Audit topics or another subject).</div>";
    }
    h += "</div>";
    // weekly bars
    const weeks = [];
    for (let i = 0; i < f.days.length; i += 7) { const ch = f.days.slice(i, i + 7); weeks.push({ date: ch[0].date, avg: ch.reduce((a, x) => a + x.m, 0) / ch.length }); }
    const yMax = Math.max(c.budget * 1.4, ...weeks.map((w) => w.avg * 1.1));
    h += '<div class="ad-card"><div class="ad-h">Revision minutes per day, by week</div><div class="ad-bars">' +
      weeks.map((w) => '<i class="' + (w.avg <= c.budget ? "" : w.avg <= c.budget * 1.25 ? "more" : "high") + '" style="height:' + Math.max(2, (w.avg / yMax) * 100) + '%" title="' + fmtD(w.date) + ": " + mm(w.avg) + ' min/day"></i>').join("") +
      '<div class="ad-line" style="bottom:' + (c.budget / yMax) * 100 + '%"><span>' + c.budget + " min</span></div></div>" +
      '<div class="ad-axis">' + weeks.map((w, i) => "<span>" + (i % 4 === 0 ? fmtD(w.date) : "") + "</span>").join("") + "</div>" +
      '<div class="ad-note" style="margin-top:10px">' + f.N + " topics still to learn (" + (f.nVirtual ? (f.N - f.nVirtual) + " indexed + ~" + f.nVirtual + " estimated for the other ~" + Math.max(0, Math.round(c.pages - pagesIndexed)) + " pages, using the indexed chapters as the yardstick" : "all indexed") + "). To finish the first read by " + fmtD(c.learnBy) + " you need about <b>" + pagesPerDay(c, t) + " pages a day</b>. " +
      "Spaced revision runs until " + fmtD(P.ds(c.lim)) + "; after that you do full revision. This is an estimate and sharpens as you index more chapters.</div></div>";
    // settings
    h += '<div class="ad-card"><div class="ad-h">Settings</div><div class="ad-form">' +
      '<label>Revision minutes per day<input type="number" min="10" step="5" data-cfg="budget" value="' + c.budget + '"></label>' +
      '<label>Total pages incl. amendments<input type="number" min="50" max="3000" data-cfg="pages" value="' + c.pages + '"></label>' +
      '<label>Finish first read by<input type="date" data-cfg="learnBy" value="' + esc(c.learnBy) + '"></label>' +
      '<label>Exam date<input type="date" data-cfg="exam" value="' + esc(c.exam) + '"></label>' +
      '<label>Full-revision days before exam<input type="number" min="0" max="60" data-cfg="fullRev" value="' + c.fullRev + '"></label>' +
      '<label>Minutes to re-read one page<input type="number" min="0.5" max="30" step="0.5" data-cfg="mpp" value="' + (c.mpp == null ? defaultMpp.toFixed(1) : c.mpp) + '"></label></div>' +
      '<div class="ad-note" style="margin-top:8px">The exam date is a placeholder until you set the real Audit paper date. ' + defaultMpp.toFixed(1) + ' min/page is my starting estimate: time a real revision and set your own, and the forecast follows.</div>' +
      '<div class="ad-btns"><button class="ghost" data-act="respread">Re-balance upcoming days</button><button class="ghost" data-act="export">Export backup</button><button class="ghost" data-act="import">Import backup</button><input type="file" id="adImport" accept="application/json" hidden></div></div>';
    return h;
  }

  function pagesPerDay(c, t) {
    const learnedPages = items().filter((x) => x.st).length / (topics.length / pagesIndexed || 1);
    return Math.max(0, (c.pages - learnedPages) / Math.max(1, P.dn(c.learnBy) - P.dn(t))).toFixed(1);
  }

  function render() {
    if (V.classList.contains("hidden")) return;
    const c = cfg(), t = today(), tabs = [["today", "Today"], ["index", "Index"], ["forecast", "Forecast"]];
    V.innerHTML = '<div class="ad-sub">' + tabs.map((x) => '<button data-act="sub" data-v="' + x[0] + '" class="' + (ui.sub === x[0] ? "on" : "") + '">' + x[1] + "</button>").join("") + "</div>" +
      (ui.sub === "index" ? renderIndex(t) : ui.sub === "forecast" ? renderForecast(c, t) : renderToday(c, t)) + '<div class="ad-sync">' + esc(syncLine()) + "</div>";
  }
  function updateBadge() {
    const n = items().filter((x) => x.st && x.st.due && x.st.due <= today()).length, b = $("auditBadge");
    if (!b) return; b.textContent = n; b.classList.toggle("hidden", !n);
  }

  // ---------- events
  V.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act;
    if (a === "sub") { ui.sub = b.dataset.v; saveUi(); render(); }
    else if (a === "grade") grade(b.dataset.id, b.dataset.g);
    else if (a === "date") editDate(b.dataset.id);
    else if (a === "ch") { const i = ui.closed.indexOf(b.dataset.id); if (i >= 0) ui.closed.splice(i, 1); else ui.closed.push(b.dataset.id); saveUi(); render(); }
    else if (a === "up") { ui.up = !ui.up; saveUi(); render(); }
    else if (a === "respread") respread();
    else if (a === "export") {
      const el = document.createElement("a");
      el.href = URL.createObjectURL(new Blob([JSON.stringify(DB)], { type: "application/json" }));
      el.download = "audit-progress-" + today() + ".json"; el.click();
    } else if (a === "import") $("adImport").click();
  });
  V.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.dataset.chk) toggle(t.dataset.chk, t.checked);
    else if (t.dataset.cfg) {
      const k = t.dataset.cfg, v = t.type === "number" ? +t.value : t.value;
      if ((t.type === "number" && !(v >= +t.min)) || (t.type === "date" && !isDate(v))) { render(); return; }
      setCfg({ [k]: v }); render();
    } else if (t.id === "adImport" && t.files[0]) {
      const d = safe(await t.files[0].text()); let n = 0;
      Object.keys(d.t || {}).forEach((id) => { const r = d.t[id]; if (r && (!DB.t[id] || (r.ts || 0) > (DB.t[id].ts || 0))) { put(id, r); n++; } });
      if (d.cfg && (d.cts || 0) > DB.cts) { DB.cfg = d.cfg; DB.cts = d.cts; pend.add("_cfg"); }
      commit(); render(); updateBadge(); toast(n + " topics imported");
    }
  });
  // ---------- tab wiring (the Test / Browse code in app.js is left untouched)
  function show() {
    ["testView", "browseView"].forEach((id) => $(id).classList.add("hidden"));
    V.classList.remove("hidden");
    $("tabTest").classList.remove("on"); $("tabBrowse").classList.remove("on"); $("tabAudit").classList.add("on");
    document.body.classList.add("audit-open");
    ui.open = true; saveUi(); settleNow(); render(); updateBadge(); syncAll();
  }
  function hide() {
    V.classList.add("hidden"); $("tabAudit").classList.remove("on"); document.body.classList.remove("audit-open");
    ui.open = false; saveUi();
  }
  $("tabAudit").onclick = show;
  $("tabTest").addEventListener("click", hide);
  $("tabBrowse").addEventListener("click", hide);
  // while Audit is open, the flashcard keyboard shortcuts (1/2/3/space/N) must not act on a hidden session
  document.addEventListener("keydown", (e) => {
    if (!V.classList.contains("hidden") && !["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) e.stopImmediatePropagation();
  }, true);
  // setting up sync on the main button also starts syncing Audit
  $("syncBtn").addEventListener("click", () => setTimeout(() => {
    if (!hasKey()) return;
    pend.add("_cfg"); Object.keys(DB.t).forEach((id) => pend.add(id)); lsSet(PEND, JSON.stringify({ k: [...pend] })); syncAll();
  }, 0));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncAll(); });
  window.addEventListener("online", syncAll);
  let lastDay = today();
  setInterval(() => { const n = today(); if (n !== lastDay) { lastDay = n; settleNow(); render(); updateBadge(); } }, 60000);

  // ---------- boot
  settleNow(); updateBadge();
  if (ui.open) show(); else syncAll();
})();
