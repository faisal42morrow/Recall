(function () {
  const $ = (id) => document.getElementById(id);
  const decks = window.DECKS || [];
  const KEY = (d) => "recall:v3:" + d;
  const PREF = "recall:v3:prefs";

  const STL = { new: "Not attempted", ok: "Answered", hard: "With difficulty", fail: "Could not answer", skip: "Skipped" };
  const rank = { fail: 0, hard: 1, new: 2, ok: 3 };
  // red-ink items in a Topic that become their own questions: [[m:text]]
  const SP = { m: "Mnemonics", r: "Rule numbers", f: "Form numbers", p: "Para numbers", n: "Notification numbers", c: "Circular numbers", o: "Other red-ink items" };
  const QL = { s2t: "Section → Topic", t2s: "Topic → Section", m: "Mnemonic", r: "Rule number", f: "Form number", p: "Para number", n: "Notification number", c: "Circular number", o: "Red-ink item" };
  const SPRE = /\[\[([a-z]):(.+?)\]\]/g;

  const safeParse = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const rich = (s) => esc(s).replace(/\[\[(?:[a-z]:)?(.+?)\]\]/g, '<span class="r">$1</span>').replace(/\{(.+?)\}/g, '<b class="hl">$1</b>');
  const plain = (s) => s.replace(/\[\[(?:[a-z]:)?(.+?)\]\]/g, "$1").replace(/\{(.+?)\}/g, "$1");
  const cloze = (t, pos) => { let i = -1; return t.replace(SPRE, (m) => (++i === pos ? "_____" : m)); };
  // anything that is not CGST (e.g. IGST) gets a blue look
  const isNC = (c) => !!c.act && c.act !== "CGST";
  const pill = (c) => `<b class="actpill">${esc(c.act)}</b>`;

  // ---------- prefs
  const saved = safeParse(localStorage.getItem(PREF));
  const defEx = { deck: [], ch: [], kind: [], act: [], qt: ["t2s"], st: [] };
  const prefs = Object.assign({ tab: "test", sort: "added", rev: false, has: "any", n: "all", ord: "rand" }, saved);
  prefs.ex = Object.assign({}, defEx, saved.ex || {});
  prefs.b = Object.assign({ subj: "all", kind: "all", act: "all", ch: "all", st: "all" }, saved.b || {});
  const EX = {};
  Object.keys(defEx).forEach((g) => (EX[g] = new Set(prefs.ex[g])));
  const savePrefs = () => {
    Object.keys(EX).forEach((g) => (prefs.ex[g] = [...EX[g]]));
    try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {}
  };

  // ---------- normalise decks -> cards -> questions (build() can be re-run after edits)
  const byDeck = {}, cards = [], allQ = [], qById = {}, cardById = {};
  const QSUFFIX = /\|(s2t|t2s|[a-z]:\d+)$/;
  const EDK = "recall:v3:edits", EDP = "recall:v3:editspend";
  const edits = safeParse(localStorage.getItem(EDK)); // "deck#act|origSection" -> {s,t,<cols>,ts} | {reset:true,ts}
  decks.forEach((d, di) => {
    byDeck[d.id] = d; d.idx = di;
    const raw = localStorage.getItem(KEY(d.id));
    d.progress = safeParse(raw);
    if (!raw) { // migrate v2 progress (one status per card) to the per-question keys
      const old = safeParse(localStorage.getItem("recall:v2:" + d.id));
      Object.keys(old).forEach((k) => { d.progress[k + "|s2t"] = old[k]; d.progress[k + "|t2s"] = old[k]; });
      if (Object.keys(old).length) try { localStorage.setItem(KEY(d.id), JSON.stringify(d.progress)); } catch (e) {}
    }
  });
  function build() {
    cards.length = 0; allQ.length = 0;
    Object.keys(qById).forEach((k) => delete qById[k]);
    Object.keys(cardById).forEach((k) => delete cardById[k]);
    decks.forEach((d, di) => {
      d.kinds = [];
      const fields = ["s", "t"].concat((d.cols || []).map((x) => x.k));
      d.cards.forEach((c, i) => {
        if (!c.o) { c.o = {}; fields.forEach((k) => (c.o[k] = c[k])); c.id = (c.act || "") + "|" + c.s; } // id = ORIGINAL label, so progress survives renames
        c.eid = d.id + "#" + c.id; cardById[c.eid] = c;
        const e = edits[c.eid], ov = e && !e.reset ? e : null;
        fields.forEach((k) => { c[k] = ov && ov[k] != null && ov[k] !== "" ? ov[k] : c.o[k]; });
        c.edited = !!ov;
        c.deck = d.id; c.i = i; c.dk = di;
        const ch = c.ch !== undefined ? c.ch : d.chapterOf ? d.chapterOf(c) : null;
        c.chs = ch == null ? ["—"] : (Array.isArray(ch) ? ch : [ch]).map(String);
        c.sp = []; c.t.replace(SPRE, (m, ty, tx) => { c.sp.push({ type: ty, text: tx }); return m; });
        if (!d.kinds.includes(c.kind)) d.kinds.push(c.kind);
        const base = c.id;
        c.qs = [
          { id: base + "|s2t", qt: "s2t", c },
          { id: base + "|t2s", qt: "t2s", c },
        ];
        c.sp.forEach((sp, pos) => c.qs.push({ id: base + "|" + sp.type + ":" + pos, qt: sp.type, pos, sp, c }));
        c.qs.forEach((q) => { allQ.push(q); qById[d.id + "#" + q.id] = q; q.key = d.id + "#" + q.id; });
        cards.push(c);
      });
    });
  }
  build();
  const saveProgress = (d) => { try { localStorage.setItem(KEY(d.id), JSON.stringify(d.progress)); } catch (e) {} };
  const stateOfQ = (q) => (byDeck[q.c.deck].progress[q.id] || {}).st || "new";
  const cardState = (c) => {
    const s = c.qs.map(stateOfQ).filter((x) => x !== "new");
    return s.length ? s.sort((a, b) => rank[a] - rank[b])[0] : "new";
  };
  const secHtml = (c) => {
    const d = byDeck[c.deck];
    return d.noRed || c.kind === "Section" ? esc(c.s) : `<span class="r">${esc(c.s)}</span>`;
  };
  const chNum = (ch) => (/^\d+$/.test(ch) ? +ch : 1e6);
  const chLabel = (d, ch) => (ch === "N/A" || ch === "—" ? ch : (d.chLabel || "Ch") + " " + ch);

  // ---------- cross-device sync (Vercel function /api/progress backed by Redis)
  const SK = "recall:v3:synckey", PEND = "recall:v3:pending";
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const pending = new Set(safeParse(lsGet(PEND)).k || []);
  const persistPending = () => lsSet(PEND, JSON.stringify({ k: [...pending] }));
  const setSync = (txt) => { $("syncBtn").textContent = "☁ " + txt; };
  async function api(method, body, path) {
    const r = await fetch(path || "/api/progress", {
      method, headers: { "content-type": "application/json", "x-sync-key": lsGet(SK) || "" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401) throw new Error("auth");
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  }
  const syncErr = (e) => setSync(e.message === "auth" ? "wrong key" : "offline, will retry");
  function markDirty(key) { if (lsGet(SK)) { pending.add(key); persistPending(); } }
  function markAllDirty() {
    decks.forEach((d) => Object.keys(d.progress).forEach((id) => pending.add(d.id + "#" + id)));
    persistPending();
  }
  async function flush() {
    if (!lsGet(SK) || !pending.size) return;
    const items = {};
    pending.forEach((k) => {
      const q = qById[k], p = q && byDeck[q.c.deck].progress[q.id];
      if (p) items[k] = p; else pending.delete(k);
    });
    const sent = Object.keys(items);
    if (!sent.length) { persistPending(); return; }
    try { await api("POST", { items }); sent.forEach((k) => pending.delete(k)); persistPending(); setSync("synced"); }
    catch (e) { syncErr(e); }
  }
  async function pull() {
    if (!lsGet(SK)) return 0;
    setSync("syncing…");
    try {
      const { items } = await api("GET");
      const touched = new Set();
      Object.keys(items || {}).forEach((k) => {
        const q = qById[k]; if (!q) return;
        const d = byDeck[q.c.deck], loc = d.progress[q.id], rem = items[k];
        if (!loc || (rem.ts || 0) > (loc.ts || 0)) { d.progress[q.id] = rem; touched.add(d); }
      });
      touched.forEach(saveProgress);
      setSync("synced");
      return touched.size;
    } catch (e) { syncErr(e); return 0; }
  }
  const epend = new Set(safeParse(lsGet(EDP)).k || []);
  const persistEP = () => lsSet(EDP, JSON.stringify({ k: [...epend] }));
  const saveEdits = () => lsSet(EDK, JSON.stringify(edits));
  async function pullEdits() {
    if (!lsGet(SK)) return false;
    try {
      const { items } = await api("GET", null, "/api/edits");
      let changed = false;
      Object.keys(items || {}).forEach((k) => {
        const rem = items[k], loc = edits[k];
        if (!loc || (rem.ts || 0) > (loc.ts || 0)) { edits[k] = rem; changed = true; }
      });
      if (changed) saveEdits();
      return changed;
    } catch (e) { return false; }
  }
  async function flushEdits() {
    if (!lsGet(SK) || !epend.size) return;
    const items = {};
    epend.forEach((k) => { if (edits[k]) items[k] = edits[k]; else epend.delete(k); });
    const sent = Object.keys(items);
    if (!sent.length) { persistEP(); return; }
    try { await api("POST", { items }, "/api/edits"); sent.forEach((k) => epend.delete(k)); persistEP(); }
    catch (e) { /* stays queued, retried on next sync */ }
  }
  let needRebuild = false;
  function rebuild() {
    if (view === "session") { needRebuild = true; return; }
    needRebuild = false; build(); renderPaper(); updateSetup();
    if (prefs.tab === "browse") renderTable();
  }
  async function syncNow() {
    if (!lsGet(SK)) { setSync("Set up sync"); return; }
    if (await pullEdits()) rebuild();
    await flushEdits();
    await pull();
    await flush();
    if (view === "setup") updateSetup();      // never disturb a running session
    if (prefs.tab === "browse") renderTable();
  }
  $("syncBtn").onclick = async () => {
    const cur = lsGet(SK) || "";
    const v = prompt("Sync key (the SYNC_KEY you set in Vercel). Leave empty to turn sync off:", cur);
    if (v === null) return;
    const key = v.trim();
    lsSet(SK, key || null);
    if (!key) { setSync("Set up sync"); try { sessionStorage.removeItem("recall:edit"); } catch (e) {} setEditUi(); return; }
    setEditUi();
    markAllDirty();
    await syncNow();
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(); });
  window.addEventListener("online", syncNow);

  // ---------- question paper (setup)
  function passes(q, ignoreStatus) {
    const c = q.c;
    if (EX.deck.has(c.deck)) return false;
    if (!c.chs.some((ch) => !EX.ch.has(c.deck + ":" + ch))) return false;
    if (EX.kind.has(c.kind)) return false;
    if (c.act && EX.act.has(c.act)) return false;
    if (EX.qt.has(q.qt)) return false;
    if (!ignoreStatus && EX.st.has(stateOfQ(q))) return false;
    return true;
  }
  const pool = () => allQ.filter((q) => passes(q, false));
  const liveDecks = () => decks.filter((d) => !EX.deck.has(d.id));

  let groupDefs = {};
  function buildGroups() {
    const live = liveDecks(), g = [];
    g.push({ id: "deck", title: "Subjects", items: decks.map((d) => ({ k: d.id, label: d.name })) });
    const chItems = [];
    live.forEach((d) => {
      const set = [...new Set(d.cards.flatMap((c) => c.chs))].sort((a, b) => chNum(a) - chNum(b) || a.localeCompare(b));
      set.forEach((ch) => chItems.push({ k: d.id + ":" + ch, label: chLabel(d, ch), sub: live.length > 1 ? d.name : "" }));
    });
    g.push({ id: "ch", title: "Chapters", items: chItems });
    const kinds = [...new Set(live.flatMap((d) => d.kinds))];
    g.push({ id: "kind", title: "Item type (what the first column is)", items: kinds.map((k) => ({ k, label: k })) });
    const acts = [...new Set(live.flatMap((d) => d.cards.map((c) => c.act).filter(Boolean)))];
    if (acts.length) g.push({ id: "act", title: "Act", items: acts.map((k) => ({ k, label: k })) });
    const present = new Set();
    live.forEach((d) => d.cards.forEach((c) => c.sp.forEach((s) => present.add(s.type))));
    const qItems = [{ k: "s2t", label: QL.s2t }, { k: "t2s", label: QL.t2s }];
    Object.keys(SP).forEach((t) => present.has(t) && qItems.push({ k: t, label: SP[t] }));
    g.push({ id: "qt", title: "Question types", items: qItems });
    g.push({ id: "st", title: "Status", items: ["new", "ok", "hard", "fail"].map((k) => ({ k, label: STL[k] })) });
    groupDefs = {};
    g.forEach((x) => (groupDefs[x.id] = x));
    return g;
  }
  function renderPaper() {
    $("paperBody").innerHTML = buildGroups().map((g) => {
      let last = null;
      const chips = g.items.map((it) => {
        const lab = it.sub && it.sub !== last ? `<div class="sublbl">${esc(it.sub)}</div>` : "";
        last = it.sub || last;
        return lab + `<button class="chip ${EX[g.id].has(it.k) ? "" : "on"}" data-g="${g.id}" data-k="${esc(it.k)}">${esc(it.label)}</button>`;
      }).join("");
      return `<div class="grp"><div class="gh"><b>${g.title}</b><span><button data-all="${g.id}">All</button><button data-none="${g.id}">None</button></span></div><div class="chips">${chips}</div></div>`;
    }).join("");
  }
  $("paperBody").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.g) { const s = EX[b.dataset.g], k = b.dataset.k; s.has(k) ? s.delete(k) : s.add(k); }
    else if (b.dataset.all) groupDefs[b.dataset.all].items.forEach((it) => EX[b.dataset.all].delete(it.k));
    else if (b.dataset.none) groupDefs[b.dataset.none].items.forEach((it) => EX[b.dataset.none].add(it.k));
    else return;
    paperChanged();
  });
  document.querySelector(".presets").addEventListener("click", (e) => {
    const p = e.target.dataset.preset; if (!p) return;
    EX.st = new Set(p === "weak" ? ["new", "ok"] : p === "new" ? ["ok", "hard", "fail"] : []);
    paperChanged();
  });
  function paperChanged() { savePrefs(); renderPaper(); updateSetup(); }

  function takeCount() { const n = pool().length; return prefs.n === "all" ? n : Math.min(n, +prefs.n); }
  function updateSetup() {
    const n = pool().length, take = takeCount();
    $("paperCount").textContent = n + (n === 1 ? " question" : " questions");
    const cnt = { new: 0, ok: 0, hard: 0, fail: 0 };
    let total = 0;
    allQ.forEach((q) => { if (passes(q, true)) { cnt[stateOfQ(q)]++; total++; } });
    $("stats").innerHTML =
      `<span><b>${total}</b> in scope</span><span><b>${cnt.new}</b> new</span>` +
      `<span style="color:var(--ok)"><b>${cnt.ok}</b> answered</span>` +
      `<span style="color:var(--hard)"><b>${cnt.hard}</b> difficult</span>` +
      `<span style="color:var(--fail)"><b>${cnt.fail}</b> couldn't</span>`;
    $("startBtn").textContent = take ? `Start test session · ${take} question${take === 1 ? "" : "s"}` : "No questions match this paper";
    $("startBtn").disabled = !take;
  }
  $("cntSel").onchange = (e) => { prefs.n = e.target.value; savePrefs(); updateSetup(); };
  $("ordSel").onchange = (e) => { prefs.ord = e.target.value; savePrefs(); };

  // ---------- TEST SESSION
  let view = "setup";            // setup | session | result
  let S = null, current = null; // S = { keys, i, res }
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function showView() {
    const t = prefs.tab === "test";
    $("testView").classList.toggle("hidden", !t);
    $("browseView").classList.toggle("hidden", t);
    $("tabTest").classList.toggle("on", t);
    $("tabBrowse").classList.toggle("on", !t);
    ["setup", "session", "result"].forEach((v) => $(v).classList.toggle("hidden", view !== v));
  }
  // Spread related questions apart: the same card's questions (topic->answer / answer->topic / cloze) never come back to back,
  // and neighbouring sections of one family (Sec 31(1)..(7), Rule 46/46A) are kept apart too. Stays random; keeps "weakest first" priority.
  const GAP_CARD = 8, GAP_FAM = 2;
  const famOf = (c) => c.deck + "|" + (c.act || "") + "|" + ((c.s.match(/^\D*?\s*\d+/) || [c.s])[0]);
  function spread(keys) {
    const rest = keys.slice(), out = [], lastCard = new Map(), lastFam = new Map();
    while (rest.length) {
      const n = out.length;
      let pick = -1, best = 0, bestScore = -1;
      for (let i = 0; i < rest.length; i++) {
        const c = qById[rest[i]].c, f = famOf(c);
        const dc = n - (lastCard.has(c.eid) ? lastCard.get(c.eid) : -1e9);
        const df = n - (lastFam.has(f) ? lastFam.get(f) : -1e9);
        if (dc > GAP_CARD && df > GAP_FAM) { pick = i; break; }
        const score = Math.min(dc, GAP_CARD + 1) * 100 + Math.min(df, GAP_FAM + 1); // nothing clean left: take the one furthest from its relatives
        if (score > bestScore) { bestScore = score; best = i; }
      }
      if (pick < 0) pick = best;
      const k = rest.splice(pick, 1)[0], c = qById[k].c;
      lastCard.set(c.eid, n); lastFam.set(famOf(c), n);
      out.push(k);
    }
    return out;
  }
  function startFromPaper() {
    let keys = pool().map((q) => q.key);
    if (prefs.ord === "rand") shuffle(keys);
    else if (prefs.ord === "weak") { shuffle(keys); keys.sort((a, b) => rank[stateOfQ(qById[a])] - rank[stateOfQ(qById[b])]); }
    if (prefs.n !== "all") keys = keys.slice(0, +prefs.n);
    if (keys.length) startSession(keys, prefs.ord !== "seq");
  }
  function startSession(keys, spreadIt) {
    S = { keys: spreadIt ? spread(keys) : keys.slice(), i: 0, res: {} };
    view = "session"; showView(); showCurrent();
  }
  // On a mnemonic question, hide the expansion lines ("TIEE = {T}S, ..." / "A = ...") so they don't give the answer away
  const EXPLINE = /^[^=]{1,40}\s=\s/;
  function hideExpansions(t) {
    const out = []; let hid = false;
    t.split("\n").forEach((l) => {
      if (EXPLINE.test(plain(l).trim())) { if (!hid) out.push("…"); hid = true; } else { out.push(l); hid = false; }
    });
    return out.join("\n");
  }
  function setFace(id, html, small) { $(id).innerHTML = html; $(id).classList.toggle("small", !!small); }
  function showQ(q) {
    const c = q.c, d = byDeck[c.deck];
    const chTxt = c.chs[0] === "—" ? "" : chLabel(d, c.chs.join(", "));
    const colsTxt = (d.cols || []).filter((x) => c[x.k] != null).map((x) => x.label + " " + c[x.k]);
    const actHtml = c.act ? " · " + (isNC(c) ? pill(c) : esc(c.act)) : "";
    const meta = `<span>${esc(d.short || d.name)}${actHtml} · ${QL[q.qt]}</span><span>${esc([chTxt, ...colsTxt].filter(Boolean).join(" · "))}</span>`;
    $("fMeta").innerHTML = meta; $("bMeta").innerHTML = meta;
    $("card").classList.toggle("nc", isNC(c));
    if (q.qt === "s2t") { setFace("fText", secHtml(c), false); setFace("bText", rich(c.t), true); }
    else if (q.qt === "t2s") { setFace("fText", rich(c.t), true); setFace("bText", secHtml(c), false); }
    else {
      setFace("fText", `<div class="lbl">${secHtml(c)}</div>${rich(q.qt === "m" ? hideExpansions(cloze(c.t, q.pos)) : cloze(c.t, q.pos))}`, true);
      setFace("bText", `<div class="ans"><span class="r">${esc(q.sp.text)}</span></div><div class="ctx">${rich(c.t)}</div>`, true);
    }
  }
  function showCurrent() {
    current = qById[S.keys[S.i]];
    $("answerBtns").classList.add("hidden");
    const card = $("card");
    card.style.transition = "none"; card.classList.remove("flipped"); void card.offsetWidth; card.style.transition = "";
    setTimeout(() => showQ(current), 0); // set text after the un-flip so the next answer never shows mid-turn
    $("sProg").textContent = `${S.i + 1} / ${S.keys.length}`;
    $("pfill").style.width = (S.i / S.keys.length) * 100 + "%";
    const p = byDeck[current.c.deck].progress[current.id];
    $("cardState").textContent = p && p.st !== "new" ? `Last: ${STL[p.st]} (${p.n}×)` : "New question";
  }
  function advance() { S.i++; S.i >= S.keys.length ? finish() : showCurrent(); }
  function flip() {
    if (view !== "session" || prefs.tab !== "test") return;
    const f = $("card").classList.toggle("flipped");
    $("answerBtns").classList.toggle("hidden", !f);
  }
  function answer(st) {
    if (view !== "session" || prefs.tab !== "test" || !$("card").classList.contains("flipped")) return;
    const d = byDeck[current.c.deck], p = d.progress[current.id] || { n: 0 };
    d.progress[current.id] = { st, n: p.n + 1, ts: Date.now() };
    saveProgress(d); markDirty(current.key); flush();
    S.res[current.key] = st;
    advance();
  }
  function skip() { if (view !== "session") return; S.res[current.key] = "skip"; advance(); }
  function finish() {
    view = "result"; current = null;
    if (needRebuild) rebuild();
    const r = { ok: 0, hard: 0, fail: 0, skip: 0, left: 0 };
    S.keys.forEach((k) => { const v = S.res[k]; v ? r[v]++ : r.left++; });
    const missed = S.keys.filter((k) => S.res[k] === "hard" || S.res[k] === "fail");
    S.missed = missed;
    const li = missed.map((k) => {
      const q = qById[k], t = plain(q.c.t).replace(/\s+/g, " ");
      return `<li><b>${esc(q.c.s)}</b><i>${QL[q.qt]} · ${S.res[k] === "fail" ? "couldn't answer" : "with difficulty"}</i><div class="tp">${esc(t.length > 110 ? t.slice(0, 110) + "…" : t)}</div></li>`;
    }).join("");
    $("result").innerHTML =
      `<div class="rcard"><div class="rscore">${r.ok}<span>of ${S.keys.length} answered cleanly</span></div>` +
      `<div class="rline"><span style="color:var(--ok)">✔ ${r.ok}</span><span style="color:var(--hard)">~ ${r.hard} with difficulty</span><span style="color:var(--fail)">✘ ${r.fail} couldn't</span>` +
      `<span class="m">skipped ${r.skip} · not reached ${r.left}</span></div>` +
      (missed.length ? `<ul class="missed">${li}</ul>` : "") + `</div>` +
      `<div class="rbtns">` +
      (missed.length ? `<button class="start" data-act="retry">Retry missed (${missed.length})</button>` : "") +
      `<button class="next" data-act="again">Run this paper again</button>` +
      `<button class="next" data-act="setup">Back to setup</button></div>`;
    showView();
    updateSetup();
  }
  $("result").addEventListener("click", (e) => {
    const a = e.target.dataset.act; if (!a) return;
    if (a === "retry") startSession(shuffle(S.missed.slice()), true);
    else if (a === "again") startSession(shuffle(S.keys.slice()), true);
    else { view = "setup"; showView(); updateSetup(); }
  });
  $("startBtn").onclick = startFromPaper;
  $("endBtn").onclick = () => { if (confirm("End this session now? Answers so far are kept.")) finish(); };
  $("nextBtn").onclick = skip;
  $("card").addEventListener("click", flip);
  document.querySelectorAll("#answerBtns button").forEach((b) => b.addEventListener("click", () => answer(b.dataset.s)));
  document.addEventListener("keydown", (e) => {
    if (["SELECT", "INPUT"].includes(e.target.tagName) || view !== "session" || prefs.tab !== "test") return;
    if (e.key === " " || e.key === "Enter") { if (e.target.tagName === "BUTTON") return; e.preventDefault(); flip(); }
    else if (e.key === "1") answer("ok");
    else if (e.key === "2") answer("hard");
    else if (e.key === "3") answer("fail");
    else if (e.key.toLowerCase() === "n") skip();
  });

  // ---------- BROWSE (own filters, independent of the test paper)
  const B = () => prefs.b;
  const scopeCards = () => cards.filter((c) => B().subj === "all" || c.deck === B().subj);
  const statusOk = (st, want) => want === "all" || (want === "weak" ? st === "hard" || st === "fail" : st === want);
  function opt(sel, items, cur) {
    $(sel).innerHTML = items.map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join("");
    $(sel).value = items.some((o) => o[0] === cur) ? cur : items[0][0];
    return $(sel).value;
  }
  function renderBrowseControls() {
    const b = B(), sc = scopeCards();
    $("subjTabs").innerHTML = [`<button class="chip ${b.subj === "all" ? "on" : ""}" data-subj="all">All subjects · ${cards.length}</button>`]
      .concat(decks.map((d) => `<button class="chip ${b.subj === d.id ? "on" : ""}" data-subj="${esc(d.id)}">${esc(d.name)} · ${d.cards.length}</button>`)).join("");
    b.kind = opt("bKind", [["all", "All types"]].concat([...new Set(sc.map((c) => c.kind))].map((k) => [k, k])), b.kind);
    const acts = [...new Set(sc.map((c) => c.act).filter(Boolean))];
    $("bAct").classList.toggle("hidden", !acts.length);
    b.act = acts.length ? opt("bAct", [["all", "All acts"]].concat(acts.map((a) => [a, a])), b.act) : "all";
    if (b.subj === "all") { $("bCh").classList.add("hidden"); b.ch = "all"; }
    else {
      $("bCh").classList.remove("hidden");
      const d = byDeck[b.subj];
      const chs = [...new Set(d.cards.flatMap((c) => c.chs))].sort((x, y) => chNum(x) - chNum(y) || x.localeCompare(y));
      b.ch = opt("bCh", [["all", "All chapters"]].concat(chs.map((ch) => [ch, chLabel(d, ch)])), b.ch);
    }
    b.st = opt("bSt", [["all", "Any status"], ["new", "Not attempted"], ["ok", "Answered"], ["hard", "With difficulty"], ["fail", "Could not answer"], ["weak", "Difficult + couldn't answer"]], b.st);
    const present = new Set(); sc.forEach((c) => c.sp.forEach((s) => present.add(s.type)));
    const has = [["any", "Any row"], ["special", "Rows with any special item"]].concat(Object.keys(SP).filter((t) => present.has(t)).map((t) => [t, "Rows with " + SP[t].toLowerCase()]));
    prefs.has = opt("hasSel", has, prefs.has);
  }
  $("subjTabs").addEventListener("click", (e) => {
    const s = e.target.dataset.subj; if (s == null) return;
    Object.assign(prefs.b, { subj: s, kind: "all", act: "all", ch: "all" });
    savePrefs(); renderTable();
  });
  [["bKind", "kind"], ["bAct", "act"], ["bCh", "ch"], ["bSt", "st"]].forEach(([id, k]) => ($(id).onchange = (e) => { prefs.b[k] = e.target.value; savePrefs(); renderTable(); }));

  const numParse = (v) => { if (v == null || v === "") return 1e9; const n = String(v).match(/\d+/g) || []; return (+n[0] || 0) * 1000 + (+n[1] || 0); };
  function secKey(c) {
    const d = byDeck[c.deck];
    const m = c.s.match(/(\d+)\s*([A-Z]?)(?:\((\d+)\))?/) || [];
    const g = Math.max(0, d.kinds.indexOf(c.kind));
    return c.dk * 1e12 + g * 1e10 + (+m[1] || 0) * 1e6 + (m[2] ? (m[2].charCodeAt(0) - 64) * 1e3 : 0) + (+m[3] || 0);
  }
  function browseRows() {
    const b = B(), q = $("q").value.trim().toLowerCase(), has = prefs.has;
    return scopeCards().filter((c) => {
      if (b.kind !== "all" && c.kind !== b.kind) return false;
      if (b.act !== "all" && c.act !== b.act) return false;
      if (b.ch !== "all" && !c.chs.includes(b.ch)) return false;
      if (!statusOk(cardState(c), b.st)) return false;
      if (has === "special" && !c.sp.length) return false;
      if (SP[has] && !c.sp.some((s) => s.type === has)) return false;
      if (q && !(c.s + " " + plain(c.t) + " " + c.chs.join(" ") + " " + Object.values(c).join(" ")).toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function renderTable() {
    renderBrowseControls();
    const rows = browseRows(), multi = B().subj === "all";
    const colDefs = [];
    rows.forEach((c) => (byDeck[c.deck].cols || []).forEach((x) => { if (c[x.k] != null && !colDefs.some((y) => y.k === x.k)) colDefs.push(x); }));
    const sortOpts = [["added", "As written"], ["chapter", "Chapter"]].concat(colDefs.map((x) => ["col:" + x.k, x.label + " page"]), [["sec", "Section / number"], ["status", "Weakest first"]]);
    if (!sortOpts.some((o) => o[0] === prefs.sort)) prefs.sort = "added";
    $("sortSel").innerHTML = sortOpts.map((o) => `<option value="${o[0]}">Sort: ${o[1]}</option>`).join("");
    $("sortSel").value = prefs.sort;
    $("dirBtn").textContent = prefs.rev ? "↓" : "↑";
    const keyOf = {
      added: (c) => c.dk * 1e6 + c.i,
      chapter: (c) => Math.min(...c.chs.map(chNum)) * 1e7 + c.dk * 1e5 + c.i,
      sec: secKey,
      status: (c) => rank[cardState(c)] * 1e9 + c.dk * 1e6 + c.i,
    };
    const kf = prefs.sort.startsWith("col:") ? (c) => numParse(c[prefs.sort.slice(4)]) * 1e4 + c.i : keyOf[prefs.sort];
    rows.sort((a, b) => kf(a) - kf(b));
    if (prefs.rev) rows.reverse();
    $("count").textContent = `${rows.length} of ${scopeCards().length} rows`;
    const th = (k, label, cls) => `<th ${cls ? `class="${cls}"` : ""} ${k ? `data-sort="${k}"` : ""} ${k === prefs.sort ? 'style="color:var(--text)"' : ""}>${label}</th>`;
    $("thead").innerHTML = "<tr>" + th("sec", "Section", "sticky") + th("chapter", "Chapter") + colDefs.map((x) => th("col:" + x.k, x.label)).join("") + "<th>Topic</th>" + th("status", "Status") + "</tr>";
    $("tbody").innerHTML = rows.map((c) => {
      const st = cardState(c), d = byDeck[c.deck];
      return `<tr class="${isNC(c) ? "nc" : ""}"><td class="sticky sec">${secHtml(c)}${editOn ? `<button class="ed" data-eid="${esc(c.eid)}" title="Edit">✎</button>` : ""}${c.edited ? `<div class="sub">edited</div>` : ""}${isNC(c) ? `<div class="sub">${pill(c)}</div>` : ""}${multi ? `<div class="sub">${esc(d.short || d.name)}</div>` : ""}</td>` +
        `<td class="num">${esc(c.chs.join(", "))}</td>` +
        colDefs.map((x) => `<td class="num">${c[x.k] != null ? esc(c[x.k]) : ""}</td>`).join("") +
        `<td class="topic">${rich(c.t)}</td><td class="st"><span class="dot ${st}"></span>${STL[st]}</td></tr>`;
    }).join("");
    document.querySelectorAll("th[data-sort]").forEach((el) => (el.onclick = () => {
      const k = el.dataset.sort;
      if (prefs.sort === k) prefs.rev = !prefs.rev; else { prefs.sort = k; prefs.rev = false; }
      savePrefs(); renderTable();
    }));
  }
  $("q").oninput = renderTable;
  $("hasSel").onchange = (e) => { prefs.has = e.target.value; savePrefs(); renderTable(); };
  $("sortSel").onchange = (e) => { prefs.sort = e.target.value; prefs.rev = false; savePrefs(); renderTable(); };
  $("dirBtn").onclick = () => { prefs.rev = !prefs.rev; savePrefs(); renderTable(); };

  // ---------- tabs
  function setTab(t) {
    prefs.tab = t; savePrefs(); showView();
    if (t === "browse") renderTable(); else if (view === "setup") updateSetup();
  }
  $("tabTest").onclick = () => setTab("test");
  $("tabBrowse").onclick = () => setTab("browse");

  // ---------- backup (progress lives in this browser unless sync is on)
  $("exportBtn").onclick = () => {
    const all = {};
    decks.forEach((d) => (all[d.id] = d.progress));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(all)], { type: "application/json" }));
    a.download = "recall-progress-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
  };
  $("importBtn").onclick = () => $("importFile").click();
  $("importFile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const data = safeParse(await f.text());
    Object.keys(data).forEach((id) => {
      const d = byDeck[id]; if (!d) return;
      Object.keys(data[id]).forEach((k) => {
        if (QSUFFIX.test(k)) d.progress[k] = data[id][k];
        else { d.progress[k + "|s2t"] = data[id][k]; d.progress[k + "|t2s"] = data[id][k]; } // old export format
      });
      saveProgress(d);
      Object.keys(d.progress).forEach((id) => markDirty(d.id + "#" + id));
    });
    await syncNow();
    updateSetup(); if (prefs.tab === "browse") renderTable();
  };
  $("resetBtn").onclick = () => {
    // browse tab -> the subject being browsed; test tab -> the subjects ticked in the paper
    const targets = prefs.tab === "browse" ? (B().subj === "all" ? decks : [byDeck[B().subj]]) : liveDecks();
    if (targets.length && confirm("Reset all progress for: " + targets.map((d) => d.name).join(", ") + "?")) {
      const now = Date.now();
      targets.forEach((d) => {
        d.progress = {};
        d.cards.forEach((c) => c.qs.forEach((q) => { d.progress[q.id] = { st: "new", n: 0, ts: now }; markDirty(q.key); }));
        saveProgress(d);
      });
      flush();
      updateSetup(); if (prefs.tab === "browse") renderTable();
    }
  };

  // ---------- EDIT MODE (unlocked only when the server accepts your sync key)
  let editOn = false, edCard = null;
  try { editOn = sessionStorage.getItem("recall:edit") === "1" && !!lsGet(SK); } catch (e) {}
  const checkKey = async (key) => {
    const r = await fetch("/api/edits", { method: "POST", headers: { "content-type": "application/json", "x-sync-key": key }, body: JSON.stringify({ check: true }) });
    return r.ok;
  };
  function setEditUi() {
    const hasKey = !!lsGet(SK);
    if (!hasKey) editOn = false;
    $("editBtn").classList.toggle("hidden", !hasKey);
    $("editBtn").textContent = editOn ? "✎ Edit: ON" : "✎ Enable edit";
    $("editBtn").classList.toggle("active", editOn);
    $("edCur").classList.toggle("hidden", !editOn);
    if (prefs.tab === "browse") renderTable();
  }
  $("editBtn").onclick = async () => {
    if (editOn) { editOn = false; try { sessionStorage.removeItem("recall:edit"); } catch (e) {} setEditUi(); return; }
    let key = lsGet(SK) || "", ok = false;
    try {
      ok = key ? await checkKey(key) : false;
      if (!ok) {
        const v = prompt("Enter your sync key to unlock editing:");
        if (v === null) return;
        key = v.trim(); ok = await checkKey(key);
        if (!ok) { alert("That key doesn't match, so editing stays locked."); return; }
        lsSet(SK, key); markAllDirty(); syncNow();
      }
    } catch (e) { alert("Can't reach the server right now. Try again when you're online."); return; }
    editOn = true; try { sessionStorage.setItem("recall:edit", "1"); } catch (e) {}
    setEditUi();
  };
  const TAGS = [["m", "Mnemonic"], ["r", "Rule"], ["f", "Form"], ["p", "Para"], ["n", "Notif"], ["c", "Circular"], ["o", "Other"], ["", "Red only"]];
  $("edTb").innerHTML = TAGS.map(([k, l]) => `<button type="button" class="tg" data-open="[[${k ? k + ":" : ""}" data-close="]]">${l}</button>`).join("") +
    `<button type="button" class="tg hlb" data-open="{" data-close="}">Letter</button><button type="button" class="tg" data-clear="1">Clear tags</button>`;
  $("edTb").addEventListener("mousedown", (e) => e.preventDefault()); // keep the text selection
  $("edTb").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const ta = $("edT"), a = ta.selectionStart, z = ta.selectionEnd, v = ta.value, sel = v.slice(a, z);
    let ins, pos;
    if (b.dataset.clear) { if (!sel) return; ins = plain(sel); pos = a + ins.length; }
    else {
      const o = b.dataset.open, c = b.dataset.close;
      ins = o + sel + c; pos = sel ? a + ins.length : a + o.length; // nothing selected -> caret lands inside, just type
    }
    ta.value = v.slice(0, a) + ins + v.slice(z);
    ta.focus(); ta.setSelectionRange(pos, pos); edPrev();
  });
  const edPrev = () => { $("edPrev").innerHTML = rich($("edT").value); };
  $("edT").addEventListener("input", edPrev);
  const spSeq = (t) => [...t.matchAll(/\[\[([a-z]):/g)].map((m) => m[1]).join("");
  function openEditor(c) {
    if (!c) return;
    edCard = c; const d = byDeck[c.deck];
    $("edTitle").textContent = "Edit " + c.o.s + (c.act ? " · " + c.act : "");
    $("edS").value = c.s; $("edT").value = c.t;
    $("edCols").innerHTML = (d.cols || []).map((x) => `<label>${esc(x.label)}<input id="edc_${x.k}" value="${esc(c[x.k] == null ? "" : c[x.k])}"></label>`).join("");
    $("edMsg").textContent = ""; $("edReset").classList.toggle("hidden", !c.edited);
    edPrev(); $("edDlg").showModal();
  }
  $("tbody").addEventListener("click", (e) => { const b = e.target.closest(".ed"); if (b) openEditor(cardById[b.dataset.eid]); });
  $("edCur").onclick = () => { if (current) openEditor(current.c); };
  $("edCancel").onclick = () => $("edDlg").close();
  function afterEdit() {
    $("edDlg").close();
    const wasSession = view === "session";
    if (wasSession) needRebuild = false;
    needRebuild = false; build(); renderPaper(); updateSetup();
    if (wasSession && S) { current = qById[S.keys[S.i]] || current; showQ(current); }
    if (prefs.tab === "browse") renderTable();
    flushEdits();
  }
  $("edSave").onclick = () => {
    const c = edCard, d = byDeck[c.deck];
    const o = { ts: Date.now(), s: $("edS").value.trim(), t: $("edT").value.replace(/\s+$/, "") };
    (d.cols || []).forEach((x) => (o[x.k] = $("edc_" + x.k).value.trim()));
    const cnt = (re) => (o.t.match(re) || []).length;
    if (!o.s || !o.t) { $("edMsg").textContent = "Section and Topic can't be empty."; return; }
    if (cnt(/\[\[/g) !== cnt(/\]\]/g) || cnt(/\{/g) !== cnt(/\}/g)) { $("edMsg").textContent = "A tag isn't closed: every [[ needs ]] and every { needs }."; return; }
    if (spSeq(o.t) !== spSeq(c.t) && !confirm("This adds, removes or reorders special items. Progress on that card's special-item questions may shift. Save anyway?")) return;
    const same = o.s === c.o.s && o.t === c.o.t && (d.cols || []).every((x) => o[x.k] === String(c.o[x.k] == null ? "" : c.o[x.k]));
    edits[c.eid] = same ? { reset: true, ts: o.ts } : o;
    saveEdits(); epend.add(c.eid); persistEP(); afterEdit();
  };
  $("edReset").onclick = () => {
    if (!confirm("Go back to the original text for this row?")) return;
    edits[edCard.eid] = { reset: true, ts: Date.now() };
    saveEdits(); epend.add(edCard.eid); persistEP(); afterEdit();
  };

  // ---------- boot
  $("cntSel").value = prefs.n; $("ordSel").value = prefs.ord;
  renderPaper(); updateSetup(); showView();
  if (prefs.tab === "browse") renderTable();
  setEditUi();
  setSync(lsGet(SK) ? "syncing…" : "Set up sync");
  syncNow();
})();
