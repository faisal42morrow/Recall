// AITT (Advanced ITT) daily MCQ practice: Today card + Subjects > AITT. Data is in aitt-data.js.
// REMOVE AFTER THE EXAM: see README, "AITT". After the exam date this file hides itself (nothing is shown or loaded into the UI).
// Progress is saved on this device and, if sync is on, in Redis through /api/aitt (same SYNC_KEY).
(function () {
  "use strict";
  const D = window.AITT_DATA, TD = document.getElementById("todayStudy"), SV = document.getElementById("subjectsView");
  if (!D || !TD || !SV) return;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const safe = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const LS = "recall:aitt:v1", PEND = "recall:aitt:pend", UI = "recall:aitt:ui", SK = "recall:v3:synckey";
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const today = () => ymd(new Date());
  const dn = (s) => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000);
  const ds = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  const fmtD = (s) => new Date(dn(s) * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "short", weekday: "short", timeZone: "UTC" });

  // After the exam the whole section disappears (button, card, badge). Deleting the files is then just tidying up.
  if (today() > D.exam) return;

  // ---------- data
  const SETS = D.sets, Q = D.q.map((r) => ({ id: r[0], set: r[1], topic: r[2], q: r[3], o: r[4], a: r[5] }));
  const byId = {}; Q.forEach((x) => (byId[x.id] = x));
  const tkey = (x) => x.set + ":" + x.topic;
  const topicQs = {}; Q.forEach((x) => (topicQs[tkey(x)] = topicQs[tkey(x)] || []).push(x));
  const topicName = (x) => SETS[x.set].topics[x.topic];
  const DB = Object.assign({ t: {}, p: {}, cfg: { cnt: 12, mix: "new", off: [] }, cts: 0 }, safe(lsGet(LS)));
  const pend = new Set(safe(lsGet(PEND)).k || []);
  const ui = Object.assign({ sub: "prac", open: null }, safe(lsGet(UI)));
  const saveUi = () => lsSet(UI, JSON.stringify(ui));
  const cfg = () => ({ cnt: DB.cfg.cnt || 12, mix: DB.cfg.mix || "new", off: DB.cfg.off || [] });
  const inc = (x) => !cfg().off.includes(SETS[x.set].id) && (cfg().mix !== "ns" || x.set === 0);
  const daysLeft = () => Math.max(0, dn(D.exam) - dn(today())); // practice days left, exam day itself excluded
  let ready = false, sess = null, flashId = null;

  // ---------- storage + sync
  function commit() { lsSet(LS, JSON.stringify(DB)); lsSet(PEND, JSON.stringify({ k: [...pend] })); flush(); }
  let syncMsg = "";
  const hasKey = () => !!lsGet(SK);
  const syncLine = () => (hasKey() ? "☁ " + (syncMsg || "sync on") : "Saved on this device only. Tap “Set up sync” (top right) to use AITT on all your devices.");
  const setSync = (m) => { syncMsg = m; document.querySelectorAll(".at-sync").forEach((el) => (el.textContent = syncLine())); };
  async function api(method, body) {
    const r = await fetch("/api/aitt", { method, headers: { "content-type": "application/json", "x-sync-key": lsGet(SK) || "" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401) throw new Error("auth");
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  }
  const syncErr = (e) => setSync(e.message === "auth" ? "wrong sync key" : "offline, will retry");
  const outOf = (k) => (k === "_cfg" ? Object.assign({}, DB.cfg, { ts: DB.cts }) : k.startsWith("_p-") ? DB.p[k.slice(3)] : DB.t[k]);
  let flushing = false;
  async function flush() {
    if (!hasKey() || !pend.size || flushing) return;
    flushing = true;
    const sent = [...pend].slice(0, 1000), out = {};
    sent.forEach((k) => { const v = outOf(k); if (v) out[k] = v; });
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
        if (k === "_cfg") { if ((r.ts || 0) > DB.cts) { DB.cfg = { cnt: r.cnt || 12, mix: r.mix || "new", off: r.off || [] }; DB.cts = r.ts; changed = true; } }
        else if (k.startsWith("_p-")) { const d = k.slice(3); if (!DB.p[d] || (r.ts || 0) > DB.p[d].ts) { DB.p[d] = r; changed = true; } }
        else if (!DB.t[k] || (r.ts || 0) > (DB.t[k].ts || 0)) { DB.t[k] = r; changed = true; }
      });
      if (changed) lsSet(LS, JSON.stringify(DB));
      setSync("synced");
      return changed;
    } catch (e) { syncErr(e); return false; }
  }
  async function syncAll() { await pull(); ready = true; await flush(); render(); }

  // ---------- today's questions
  function rng(seed) { let h = 1779033703 ^ seed.length; for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Mix: retries of questions you got wrong come first (at most a third of the day), the rest are new questions picked so that
  // every chapter/topic gets covered evenly (new-syllabus chapters count 3x unless you choose "everything equally").
  function pickNew(n, day, exclude) {
    const r = rng(day + ":" + Object.keys(DB.t).length), c = cfg(), w = (set) => (c.mix === "new" ? (set === 0 ? 3 : 1) : 1);
    const pool = {}, size = {}, seen = {};
    Object.keys(topicQs).forEach((k) => {
      const all = topicQs[k].filter(inc); if (!all.length) return;
      size[k] = all.length; seen[k] = all.filter((x) => DB.t[x.id]).length;
      pool[k] = all.filter((x) => !DB.t[x.id] && !exclude.has(x.id));
    });
    const out = [];
    while (out.length < n) {
      let best = null, bv = Infinity;
      Object.keys(pool).forEach((k) => { if (!pool[k].length) return; const v = seen[k] / size[k] / w(+k.split(":")[0]) + r() * 1e-6; if (v < bv) { bv = v; best = k; } });
      if (!best) break;
      const i = Math.floor(r() * pool[best].length), x = pool[best].splice(i, 1)[0];
      out.push(x.id); seen[best]++;
    }
    return out;
  }
  function build(day) {
    const c = cfg(), ex = new Set(), ids = [];
    const due = Object.keys(DB.t).filter((id) => byId[id] && inc(byId[id]) && DB.t[id].nx && DB.t[id].nx <= day).sort((a, b) => DB.t[a].nx.localeCompare(DB.t[b].nx));
    due.slice(0, Math.ceil(c.cnt / 3)).forEach((id) => { ids.push(id); ex.add(id); });
    pickNew(c.cnt - ids.length, day, ex).forEach((id) => { ids.push(id); ex.add(id); });
    if (ids.length < c.cnt) { // everything seen: oldest answered first
      Object.keys(DB.t).filter((id) => byId[id] && inc(byId[id]) && !ex.has(id)).sort((a, b) => (DB.t[a].d || "").localeCompare(DB.t[b].d || "")).slice(0, c.cnt - ids.length).forEach((id) => ids.push(id));
    }
    return ids;
  }
  function plan() {
    const day = today();
    if (!DB.p[day] || !DB.p[day].ids.length) { DB.p[day] = { ids: build(day), ts: Date.now() }; pend.add("_p-" + day); commit(); }
    return DB.p[day].ids.filter((id) => byId[id]);
  }
  const doneToday = (id) => !!(DB.t[id] && DB.t[id].d === today());
  const left = () => (ready ? plan().filter((id) => !doneToday(id)) : []);

  // ---------- answering
  function record(id, right) {
    const day = today(), o = DB.t[id] || { r: 1, n: 0, w: 0, s: 0, nx: null }, inCycle = o.nx != null;
    o.n = (o.n || 0) + 1; o.d = day; o.r = right ? 1 : 0; o.ts = Date.now();
    if (right) { if (inCycle) { o.s = (o.s || 0) + 1; o.nx = o.s === 1 ? ds(dn(day) + 3) : null; } else o.nx = null; }
    else { o.w = (o.w || 0) + 1; o.s = 0; o.nx = ds(dn(day) + 1); }
    DB.t[id] = o; pend.add(id); commit();
  }
  function startSession(ids, label) { sess = { ids, i: 0, label, picked: null, right: 0, wrong: [], done: false }; render(); }
  function answer(k) {
    if (!sess || sess.picked != null) return;
    const q = byId[sess.ids[sess.i]]; if (!q) return;
    sess.picked = k; const ok = k === q.a; record(q.id, ok);
    if (ok) sess.right++; else sess.wrong.push(q.id);
    render();
  }
  function next() { if (!sess) return; sess.picked = null; sess.i++; if (sess.i >= sess.ids.length) sess.done = true; render(); }
  function skip() { if (!sess || sess.picked != null) return; sess.i++; if (sess.i >= sess.ids.length) sess.done = true; render(); }
  function extra(n) {
    const ex = new Set(plan()), more = pickNew(n, today() + "x" + ex.size, ex);
    if (!more.length) { alert("No unseen questions left in the sets you have switched on."); return; }
    DB.p[today()] = { ids: plan().concat(more), ts: Date.now() }; pend.add("_p-" + today()); commit();
    startSession(more, "Extra questions");
  }
  const weakIds = () => Object.keys(DB.t).filter((id) => byId[id] && DB.t[id].r === 0).sort((a, b) => (DB.t[b].w || 0) - (DB.t[a].w || 0));
  const seenCount = () => Object.keys(DB.t).filter((id) => byId[id]).length;

  // ---------- pieces
  const bar = (frac, cls) => '<div class="af-bar"><i class="' + (cls || "") + '" style="width:' + Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%"></i></div>';
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const L = "ABCD";
  function sessionHtml() {
    if (sess.done) {
      const n = sess.ids.length, wr = sess.wrong;
      let h = '<div class="ad-card"><div class="ad-h">' + esc(sess.label) + ' · finished</div><div class="ad-big">' + sess.right + " / " + (sess.right + wr.length) + " right</div>" +
        '<div class="ad-note">' + (wr.length ? "The " + wr.length + " you missed will come back tomorrow and again after 3 days." : "Clean sweep.") + "</div></div>";
      if (wr.length) h += '<div class="ad-card"><div class="ad-h">Revise these</div>' + wr.map((id) => { const q = byId[id]; return '<div class="at-rev"><div class="at-q">' + esc(q.q) + '</div><div class="at-ans">✓ ' + esc(q.o[q.a]) + "</div></div>"; }).join("") + "</div>";
      return h + '<div class="ad-btns"><button class="start" data-act="endsess">Done</button>' + (n ? '<button class="ghost" data-act="more">+6 more questions</button>' : "") + "</div>";
    }
    const q = byId[sess.ids[sess.i]], p = sess.picked;
    let h = '<div class="at-top"><span>' + esc(sess.label) + " · " + (sess.i + 1) + " / " + sess.ids.length + '</span><button class="ad-link" data-act="endsess">End</button></div>' + bar(sess.i / sess.ids.length);
    h += '<div class="ad-card at-card"><div class="at-meta">' + esc(SETS[q.set].short) + " · " + esc(topicName(q)) + (DB.t[q.id] && DB.t[q.id].w ? ' · <span class="at-wk">missed before</span>' : "") + '</div><div class="at-q">' + esc(q.q) + "</div>" +
      q.o.map((t, k) => '<button class="at-o' + (p != null ? (k === q.a ? " ok" : k === p ? " no" : " dim") : "") + '" data-act="pick" data-k="' + k + '"' + (p != null ? " disabled" : "") + '><b>' + L[k] + "</b><span>" + esc(t) + "</span></button>").join("") + "</div>";
    if (p != null) h += '<div class="at-fb ' + (p === q.a ? "ok" : "no") + '">' + (p === q.a ? "Correct" : "Wrong. Right answer: " + L[q.a]) + '</div><button class="start at-next" data-act="next">' + (sess.i + 1 >= sess.ids.length ? "Finish" : "Next") + "</button>";
    else h += '<button class="ghost at-skip" data-act="skip">Skip</button>';
    return h;
  }
  function todayCard() {
    if (!ready) return '<div class="ad-card"><div class="ad-h">AITT · today</div><div class="ad-note">Loading…</div></div>';
    const ids = plan(), nd = ids.filter(doneToday).length, dl = daysLeft();
    let h = '<div class="ad-card af-card"><div class="ad-h">AITT · today</div><div class="ad-big">' + nd + " / " + ids.length + " MCQs</div>" + bar(ids.length ? nd / ids.length : 1, nd >= ids.length ? "full" : "") +
      '<div class="ad-note" style="margin-top:8px">' + (nd >= ids.length ? "<b>Today is done.</b> " : "<b>" + (ids.length - nd) + "</b> to go. ") + "Exam " + fmtD(D.exam) + " · <b>" + dl + "</b> practice " + (dl === 1 ? "day" : "days") + " left.</div>" +
      '<div class="ad-btns">' + (nd < ids.length ? '<button class="start" data-act="today">' + (nd ? "Continue" : "Start") + " today's MCQs</button>" : '<button class="ghost" data-act="more">+6 more</button>') + "</div></div>";
    return h;
  }
  function practiceHtml() {
    if (sess) return sessionHtml();
    if (!ready) return '<div class="ad-note">Loading…</div>';
    const ids = plan(), nd = ids.filter(doneToday).length, wk = weakIds().length;
    let h = todayCard();
    h += '<div class="ad-card"><div class="ad-h">More practice</div><div class="ad-btns" style="margin-top:8px"><button class="ghost" data-act="more">+6 new questions</button><button class="ghost" data-act="weak"' + (wk ? "" : " disabled") + ">Redo my wrong ones (" + wk + ")</button></div>" +
      '<div class="ad-note" style="margin-top:8px">Questions you get wrong return tomorrow and again 3 days later. Everything else is picked so every chapter gets covered evenly.</div></div>';
    h += '<div class="ad-card"><div class="ad-h">Today\'s list</div>' + ids.map((id, i) => { const q = byId[id], d = doneToday(id), t = DB.t[id]; return '<div class="at-li' + (d ? " done" : "") + '"><span>' + (d ? (t.r ? "✓" : "✗") : i + 1) + "</span><span>" + esc(q.q.length > 90 ? q.q.slice(0, 88) + "…" : q.q) + "</span></div>"; }).join("") + "</div>";
    return h + '<div class="ad-sync at-sync">' + esc(syncLine()) + "</div>";
  }
  function progressHtml() {
    const inS = Q.filter(inc), seen = inS.filter((x) => DB.t[x.id]), right = seen.filter((x) => DB.t[x.id].r), dl = daysLeft(), c = cfg();
    const nsCh = SETS[0].topics.length, per = 4;
    const minDay = Math.max(8, Math.ceil((nsCh * per) / Math.max(1, dl - 2)));
    const willDo = c.cnt * dl, nsShare = c.mix === "even" ? SETS[0].topics.length / Object.keys(topicQs).length : c.mix === "ns" ? 1 : 0.68;
    const start = seen.length ? seen.map((x) => DB.t[x.id].d).sort()[0] : today();
    const exp = c.cnt * (dn(today()) - dn(start) + (doneAll() ? 1 : 0)), st = !seen.length ? null : seen.length >= exp * 0.9 ? ["good", "On pace"] : seen.length >= exp * 0.7 ? ["tight", "Slightly behind"] : ["high", "Behind"];
    let h = '<div class="ad-card">' + (st ? '<span class="ad-pill ' + st[0] + '">' + st[1] + "</span>" : "") + '<div class="ad-big">' + seen.length + " questions done</div>" +
      '<div class="ad-note">Accuracy on last attempt <b>' + pct(right.length, seen.length) + "%</b> · " + (weakIds().length) + " wrong ones pending · " + dl + " practice days left. At " + c.cnt + "/day that is about <b>" + willDo + "</b> more, roughly <b>" + Math.round((willDo * nsShare) / nsCh) + "</b> per new-syllabus chapter.</div></div>";
    h += '<div class="ad-card"><div class="ad-h">Minimum to feel safe</div><div class="ad-note" style="margin-top:6px">At least <b>' + per + " questions from every new-syllabus chapter</b> (" + nsCh * per + " in all), then keep the last 2 days for redoing wrong ones. That works out to <b>" + minDay + "/day</b> from today. Your " + c.cnt + "/day " + (c.cnt >= minDay ? "covers it." : "is below it: raise the daily count in Settings.") + "</div></div>";
    h += '<div class="ad-card"><div class="ad-h">By source</div>' + SETS.map((s, si) => { const qs = Q.filter((x) => x.set === si), on = !c.off.includes(s.id) && (c.mix !== "ns" || si === 0), sn = qs.filter((x) => DB.t[x.id]), sr = sn.filter((x) => DB.t[x.id].r);
      return '<div class="at-set' + (on ? "" : " off") + '"><div class="at-row"><b>' + esc(s.name) + "</b><span>" + sn.length + " / " + qs.length + (sn.length ? " · " + pct(sr.length, sn.length) + "% right" : "") + "</span></div>" + bar(qs.length ? sn.length / qs.length : 0) + "</div>"; }).join("") + "</div>";
    // new-syllabus chapters
    const open = ui.open === 1;
    h += '<div class="ad-ch"><button class="ad-chh" data-act="chs" aria-expanded="' + open + '"><span class="ad-chev">' + (open ? "▾" : "▸") + "</span><b>New-syllabus chapters</b><span class=\"ad-sum\">" + nsCh + " chapters</span></button>";
    if (open) h += SETS[0].topics.map((name, ti) => { const qs = topicQs["0:" + ti], sn = qs.filter((x) => DB.t[x.id]), sr = sn.filter((x) => DB.t[x.id].r), acc = sn.length ? pct(sr.length, sn.length) : null;
      return '<div class="at-chr"><div class="at-row"><span>' + esc(name) + '</span><span class="' + (acc != null && acc < 60 ? "at-wk" : "") + '">' + sn.length + "/" + qs.length + (acc != null ? " · " + acc + "%" : "") + "</span></div>" + bar(sn.length / qs.length) + "</div>"; }).join("");
    return h + "</div>" + '<div class="ad-sync at-sync">' + esc(syncLine()) + "</div>";
  }
  const doneAll = () => { const p = DB.p[today()]; return !!(p && p.ids.length && p.ids.every(doneToday)); };
  function settingsHtml() {
    const c = cfg();
    let h = '<div class="ad-card"><div class="ad-h">Daily questions</div><div class="ad-form" style="grid-template-columns:1fr 1fr">' +
      '<label>Per day<input type="number" min="5" max="40" data-set="cnt" value="' + c.cnt + '"></label>' +
      '<label>Mix<select data-set="mix"><option value="new"' + (c.mix === "new" ? " selected" : "") + '>Mostly new syllabus</option><option value="even"' + (c.mix === "even" ? " selected" : "") + '>Everything equally</option><option value="ns"' + (c.mix === "ns" ? " selected" : "") + ">New syllabus only</option></select></label></div>" +
      '<div class="ad-note" style="margin-top:8px">Changes apply from tomorrow\'s list (today\'s list is already fixed).</div></div>';
    h += '<div class="ad-card"><div class="ad-h">Sources in the rotation</div>' + SETS.map((s, si) => '<label class="at-chk"><input type="checkbox" data-set="src" data-id="' + s.id + '"' + (c.off.includes(s.id) ? "" : " checked") + (c.mix === "ns" && si ? " disabled" : "") + "><span>" + esc(s.name) + " <i>(" + Q.filter((x) => x.set === si).length + ")</i></span></label>").join("") + "</div>";
    h += '<div class="ad-card"><div class="ad-h">Cleaning up</div><div class="ad-note" style="margin-top:6px">After ' + fmtD(D.exam) + ' this whole section hides itself. To remove it for good, follow the AITT note in the README (delete the aitt folder, api/aitt.js and one block in index.html). Wipe the saved results first if you use sync:</div>' +
      '<div class="ad-btns"><button class="ghost danger" data-act="wipe">Wipe AITT progress (this device + sync)</button></div></div>';
    return h + '<div class="ad-sync at-sync">' + esc(syncLine()) + "</div>";
  }
  function viewHtml() {
    if (sess) return sessionHtml();
    const tabs = [["prac", "Practice"], ["prog", "Progress"], ["set", "Settings"]];
    return '<div class="ad-sub">' + tabs.map((x) => '<button data-act="sub" data-v="' + x[0] + '" class="' + (ui.sub === x[0] ? "on" : "") + '">' + x[1] + "</button>").join("") + "</div>" + (ui.sub === "prog" ? progressHtml() : ui.sub === "set" ? settingsHtml() : practiceHtml());
  }
  function render() {
    V.innerHTML = viewHtml();
    T.innerHTML = sess ? sessionHtml() : todayCard();
    if (window.Hub) window.Hub.badge();
  }

  // ---------- wiring: Today card, Subjects button + view
  const T = document.createElement("div"); T.id = "todayAitt"; TD.insertBefore(T, TD.firstChild);
  const V = document.createElement("div"); V.id = "aittView"; V.className = "hidden"; V.setAttribute("data-subj-view", "aitt"); SV.appendChild(V);
  const sw = SV.querySelector(".subj-switch"); if (sw) { const b = document.createElement("button"); b.setAttribute("data-subj-go", "aitt"); b.textContent = "AITT"; sw.appendChild(b); }

  function onClick(e) {
    const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
    const a = b.dataset.act;
    if (a === "sub") { ui.sub = b.dataset.v; saveUi(); render(); }
    else if (a === "chs") { ui.open = ui.open === 1 ? 0 : 1; saveUi(); render(); }
    else if (a === "today") { const l = left(); if (l.length) startSession(l, "Today"); }
    else if (a === "more") extra(6);
    else if (a === "weak") { const w = weakIds().slice(0, 12); if (w.length) startSession(w, "Wrong ones"); }
    else if (a === "pick") answer(+b.dataset.k);
    else if (a === "next") next();
    else if (a === "skip") skip();
    else if (a === "endsess") { sess = null; render(); }
    else if (a === "wipe") wipe();
  }
  function onChange(e) {
    const t = e.target, s = t.dataset.set; if (!s) return;
    const c = DB.cfg = Object.assign({ cnt: 12, mix: "new", off: [] }, DB.cfg);
    if (s === "cnt") c.cnt = Math.max(5, Math.min(40, parseInt(t.value, 10) || 12));
    else if (s === "mix") c.mix = t.value;
    else if (s === "src") { const id = t.dataset.id; c.off = (c.off || []).filter((x) => x !== id); if (!t.checked) c.off.push(id); if (c.off.length >= SETS.length) { c.off = c.off.filter((x) => x !== id); } }
    DB.cts = Date.now(); pend.add("_cfg"); commit(); render();
  }
  async function wipe() {
    if (!confirm("Delete all AITT progress (on this device and in sync)? This cannot be undone.")) return;
    try { if (hasKey()) await api("DELETE"); } catch (e) { alert("Could not clear the synced copy (" + e.message + "). Try again when online."); return; }
    DB.t = {}; DB.p = {}; pend.clear(); sess = null; lsSet(LS, JSON.stringify(DB)); lsSet(PEND, JSON.stringify({ k: [] })); render();
  }
  [V, T].forEach((el) => { el.addEventListener("click", onClick); el.addEventListener("change", onChange); });
  $("syncBtn").addEventListener("click", () => setTimeout(() => {
    if (!hasKey()) return;
    pend.add("_cfg"); Object.keys(DB.t).forEach((id) => pend.add(id)); Object.keys(DB.p).forEach((d) => pend.add("_p-" + d)); lsSet(PEND, JSON.stringify({ k: [...pend] })); syncAll();
  }, 0));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncAll(); });
  window.addEventListener("online", syncAll);
  let lastDay = today();
  setInterval(() => { const n = today(); if (n !== lastDay) { lastDay = n; sess = null; render(); } }, 60000);

  (window.HubExtra = window.HubExtra || []).push(() => left().length);
  (window.HubOpen = window.HubOpen || []).push(() => { render(); });
  (window.HubSubjects = window.HubSubjects || {}).aitt = { show() { render(); syncAll(); } };
  window.AittUI = { render };
  syncAll();
})();
