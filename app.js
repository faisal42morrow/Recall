(function () {
  const $ = (id) => document.getElementById(id);
  const decks = window.DECKS || [];
  const KEY = (d) => "recall:v3:" + d;
  const PREF = "recall:v3:prefs";

  const STL = { new: "Not attempted", ok: "Answered", hard: "With difficulty", fail: "Could not answer" };
  const rank = { fail: 0, hard: 1, new: 2, ok: 3 };
  // red-ink items in a Topic that become their own questions: [[m:text]]
  const SP = { m: "Mnemonics", r: "Rule numbers", f: "Form numbers", p: "Para numbers", n: "Notification numbers", c: "Circular numbers", o: "Other red-ink items" };
  const QL = { s2t: "Section → Topic", t2s: "Topic → Section", m: "Mnemonic", r: "Rule number", f: "Form number", p: "Para number", n: "Notification number", c: "Circular number", o: "Red-ink item" };
  const QGROUP = { s2t: "Section → Topic", t2s: "Topic → Section" }; // chip labels for non-special types
  const SPRE = /\[\[([a-z]):(.+?)\]\]/g;

  const safeParse = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const rich = (s) => esc(s).replace(/\[\[(?:[a-z]:)?(.+?)\]\]/g, '<span class="r">$1</span>');
  const plain = (s) => s.replace(/\[\[(?:[a-z]:)?(.+?)\]\]/g, "$1");
  const cloze = (t, pos) => { let i = -1; return t.replace(SPRE, (m) => (++i === pos ? "_____" : m)); };

  // ---------- prefs
  const saved = safeParse(localStorage.getItem(PREF));
  const defEx = { deck: [], ch: [], kind: [], act: [], qt: ["t2s"], st: [] };
  const prefs = Object.assign({ tab: "test", sort: "added", rev: false, has: "any" }, saved);
  prefs.ex = Object.assign({}, defEx, saved.ex || {});
  const EX = {};
  Object.keys(defEx).forEach((g) => (EX[g] = new Set(prefs.ex[g])));
  const savePrefs = () => {
    Object.keys(EX).forEach((g) => (prefs.ex[g] = [...EX[g]]));
    try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {}
  };

  // ---------- normalise decks -> cards -> questions
  const byDeck = {}, cards = [], allQ = [], qById = {};
  const QSUFFIX = /\|(s2t|t2s|[a-z]:\d+)$/;
  decks.forEach((d, di) => {
    byDeck[d.id] = d; d.idx = di; d.kinds = [];
    const raw = localStorage.getItem(KEY(d.id));
    d.progress = safeParse(raw);
    if (!raw) { // migrate v2 progress (one status per card) to the new per-question keys
      const old = safeParse(localStorage.getItem("recall:v2:" + d.id));
      Object.keys(old).forEach((k) => { d.progress[k + "|s2t"] = old[k]; d.progress[k + "|t2s"] = old[k]; });
      if (Object.keys(old).length) try { localStorage.setItem(KEY(d.id), JSON.stringify(d.progress)); } catch (e) {}
    }
    d.cards.forEach((c, i) => {
      c.deck = d.id; c.i = i; c.dk = di;
      const ch = c.ch !== undefined ? c.ch : d.chapterOf ? d.chapterOf(c) : null;
      c.chs = ch == null ? ["—"] : (Array.isArray(ch) ? ch : [ch]).map(String);
      c.sp = []; c.t.replace(SPRE, (m, ty, tx) => { c.sp.push({ type: ty, text: tx }); return m; });
      if (!d.kinds.includes(c.kind)) d.kinds.push(c.kind);
      const base = (c.act || "") + "|" + c.s;
      c.qs = [
        { id: base + "|s2t", qt: "s2t", c },
        { id: base + "|t2s", qt: "t2s", c },
      ];
      c.sp.forEach((sp, pos) => c.qs.push({ id: base + "|" + sp.type + ":" + pos, qt: sp.type, pos, sp, c }));
      c.qs.forEach((q) => { allQ.push(q); qById[d.id + "#" + q.id] = q; q.key = d.id + "#" + q.id; });
      cards.push(c);
    });
  });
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

  // ---------- cross-device sync (Vercel function /api/progress backed by Redis)
  const SK = "recall:v3:synckey", PEND = "recall:v3:pending";
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const pending = new Set(safeParse(lsGet(PEND)).k || []);
  const persistPending = () => lsSet(PEND, JSON.stringify({ k: [...pending] }));
  const setSync = (txt) => { $("syncBtn").textContent = "☁ " + txt; };
  async function api(method, body) {
    const r = await fetch("/api/progress", {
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
  async function syncNow() {
    if (!lsGet(SK)) { setSync("Set up sync"); return; }
    const changed = await pull();
    await flush();
    renderSummary();
    if (prefs.tab === "browse") renderTable();
    else if (changed && qi <= 1 && !$("card").classList.contains("flipped")) { buildQueue(); next(); }
  }
  $("syncBtn").onclick = async () => {
    const cur = lsGet(SK) || "";
    const v = prompt("Sync key (the SYNC_KEY you set in Vercel). Leave empty to turn sync off:", cur);
    if (v === null) return;
    const key = v.trim();
    lsSet(SK, key || null);
    if (!key) { setSync("Set up sync"); return; }
    markAllDirty();
    await syncNow();
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(); });
  window.addEventListener("online", syncNow);

  // ---------- paper filtering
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

  // ---------- paper UI
  let groupDefs = {};
  function buildGroups() {
    const live = liveDecks(), g = [];
    g.push({ id: "deck", title: "Subjects", items: decks.map((d) => ({ k: d.id, label: d.name })) });
    const chItems = [];
    live.forEach((d) => {
      const set = [...new Set(d.cards.flatMap((c) => c.chs))].sort((a, b) => chNum(a) - chNum(b) || a.localeCompare(b));
      set.forEach((ch) => chItems.push({ k: d.id + ":" + ch, label: ch === "N/A" || ch === "—" ? ch : (d.chLabel || "Ch") + " " + ch, sub: live.length > 1 ? d.name : "" }));
    });
    g.push({ id: "ch", title: "Chapters", items: chItems });
    const kinds = [...new Set(live.flatMap((d) => d.kinds))];
    g.push({ id: "kind", title: "Item type (what the first column is)", items: kinds.map((k) => ({ k, label: k })) });
    const acts = [...new Set(live.flatMap((d) => d.cards.map((c) => c.act).filter(Boolean)))];
    if (acts.length) g.push({ id: "act", title: "Act", items: acts.map((k) => ({ k, label: k })) });
    const present = new Set();
    live.forEach((d) => d.cards.forEach((c) => c.sp.forEach((s) => present.add(s.type))));
    const qItems = [{ k: "s2t", label: QGROUP.s2t }, { k: "t2s", label: QGROUP.t2s }];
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
  $("weakBtn").onclick = () => { EX.st = new Set(["new", "ok"]); paperChanged(); };

  function paperChanged() {
    savePrefs(); renderPaper(); renderHasSel(); renderSummary(); buildQueue();
    if (prefs.tab === "test") next(); else renderTable();
  }
  function renderSummary() {
    const n = pool().length;
    $("paperCount").textContent = n + (n === 1 ? " question" : " questions");
    const cnt = { new: 0, ok: 0, hard: 0, fail: 0 };
    let total = 0;
    allQ.forEach((q) => { if (passes(q, true)) { cnt[stateOfQ(q)]++; total++; } });
    $("stats").innerHTML =
      `<span><b>${total}</b> in scope</span><span><b>${cnt.new}</b> new</span>` +
      `<span style="color:var(--ok)"><b>${cnt.ok}</b> answered</span>` +
      `<span style="color:var(--hard)"><b>${cnt.hard}</b> difficult</span>` +
      `<span style="color:var(--fail)"><b>${cnt.fail}</b> couldn't</span>`;
  }

  // ---------- TEST: a shuffled paper, no repeats until it ends
  let queue = [], qi = 0, run = { ok: 0, hard: 0, fail: 0 }, current = null;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function buildQueue() { queue = shuffle(pool().map((q) => q.key)); qi = 0; run = { ok: 0, hard: 0, fail: 0 }; }

  function setFace(id, html, small) { $(id).innerHTML = html; $(id).classList.toggle("small", !!small); }
  function showQ(q) {
    const c = q.c, d = byDeck[c.deck];
    const chTxt = c.chs[0] === "—" ? "" : (c.chs[0] === "N/A" ? "Ch N/A" : (d.chLabel || "Ch") + " " + c.chs.join(", "));
    const colsTxt = (d.cols || []).filter((x) => c[x.k] != null).map((x) => x.label + " " + c[x.k]);
    const meta = `<span>${esc(d.short || d.name)}${c.act ? " · " + c.act : ""} · ${QL[q.qt]}</span><span>${esc([chTxt, ...colsTxt].filter(Boolean).join(" · "))}</span>`;
    $("fMeta").innerHTML = meta; $("bMeta").innerHTML = meta;
    if (q.qt === "s2t") { setFace("fText", secHtml(c), false); setFace("bText", rich(c.t), true); }
    else if (q.qt === "t2s") { setFace("fText", rich(c.t), true); setFace("bText", secHtml(c), false); }
    else {
      setFace("fText", `<div class="lbl">${secHtml(c)}</div>${rich(cloze(c.t, q.pos))}`, true);
      setFace("bText", `<div class="ans"><span class="r">${esc(q.sp.text)}</span></div><div class="ctx">${rich(c.t)}</div>`, true);
    }
  }
  function next() {
    renderSummary();
    $("answerBtns").classList.add("hidden");
    if (qi >= queue.length) {
      current = null;
      $("scene").classList.add("hidden"); $("nextBtn").classList.add("hidden");
      $("empty").classList.remove("hidden");
      $("empty").innerHTML = queue.length
        ? `Paper complete<br><br>✔ ${run.ok} answered · ~ ${run.hard} with difficulty · ✘ ${run.fail} couldn't answer<br><button id="restartBtn">Restart paper</button>`
        : `No questions match this paper.<br>Open “Set question paper” and widen the filters.`;
      $("cardState").textContent = "";
      return;
    }
    current = qById[queue[qi++]];
    $("empty").classList.add("hidden"); $("scene").classList.remove("hidden"); $("nextBtn").classList.remove("hidden");
    const card = $("card");
    card.style.transition = "none"; card.classList.remove("flipped"); void card.offsetWidth; card.style.transition = "";
    // set text after the un-flip so the next answer is never visible mid-turn
    setTimeout(() => showQ(current), 0);
    const p = byDeck[current.c.deck].progress[current.id];
    $("cardState").textContent = `Question ${qi} of ${queue.length}` + (p && p.st !== "new" ? ` · last: ${STL[p.st]} (${p.n}×)` : " · new");
  }
  $("empty").addEventListener("click", (e) => { if (e.target.id === "restartBtn") { buildQueue(); next(); } });
  function flip() {
    if (!current || prefs.tab !== "test") return;
    const f = $("card").classList.toggle("flipped");
    $("answerBtns").classList.toggle("hidden", !f);
  }
  function answer(st) {
    if (prefs.tab !== "test" || !current || !$("card").classList.contains("flipped")) return;
    const d = byDeck[current.c.deck], p = d.progress[current.id] || { n: 0 };
    d.progress[current.id] = { st, n: p.n + 1, ts: Date.now() };
    saveProgress(d); markDirty(current.key); flush(); run[st]++;
    next();
  }

  // ---------- BROWSE
  function renderHasSel() {
    const present = new Set();
    liveDecks().forEach((d) => d.cards.forEach((c) => c.sp.forEach((s) => present.add(s.type))));
    const opts = [["any", "Any row"], ["special", "Rows with any special item"]].concat(Object.keys(SP).filter((t) => present.has(t)).map((t) => [t, "Rows with " + SP[t].toLowerCase()]));
    if (!opts.some((o) => o[0] === prefs.has)) prefs.has = "any";
    $("hasSel").innerHTML = opts.map((o) => `<option value="${o[0]}">${o[1]}</option>`).join("");
    $("hasSel").value = prefs.has;
  }
  const numParse = (v) => { if (v == null || v === "") return 1e9; const n = String(v).match(/\d+/g) || []; return (+n[0] || 0) * 1000 + (+n[1] || 0); };
  function secKey(c) {
    const d = byDeck[c.deck];
    const m = c.s.match(/(\d+)\s*([A-Z]?)(?:\((\d+)\))?/) || [];
    const g = Math.max(0, d.kinds.indexOf(c.kind));
    return c.dk * 1e12 + g * 1e10 + (+m[1] || 0) * 1e6 + (m[2] ? (m[2].charCodeAt(0) - 64) * 1e3 : 0) + (+m[3] || 0);
  }
  function browseRows() {
    const q = $("q").value.trim().toLowerCase(), has = prefs.has;
    return cards.filter((c) => {
      if (EX.deck.has(c.deck)) return false;
      if (!c.chs.some((ch) => !EX.ch.has(c.deck + ":" + ch))) return false;
      if (EX.kind.has(c.kind)) return false;
      if (c.act && EX.act.has(c.act)) return false;
      if (EX.st.has(cardState(c))) return false;
      if (has === "special" && !c.sp.length) return false;
      if (SP[has] && !c.sp.some((s) => s.type === has)) return false;
      if (q && !(c.s + " " + plain(c.t) + " " + c.chs.join(" ") + " " + Object.values(c).join(" ")).toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function renderTable() {
    const rows = browseRows();
    const live = liveDecks();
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
    $("count").textContent = `${rows.length} of ${cards.length} rows`;
    const th = (k, label, cls) => `<th ${cls ? `class="${cls}"` : ""} ${k ? `data-sort="${k}"` : ""} ${k === prefs.sort ? 'style="color:var(--text)"' : ""}>${label}</th>`;
    $("thead").innerHTML = "<tr>" + th("sec", "Section", "sticky") + th("chapter", "Chapter") + colDefs.map((x) => th("col:" + x.k, x.label)).join("") + "<th>Topic</th>" + th("status", "Status") + "</tr>";
    $("tbody").innerHTML = rows.map((c) => {
      const st = cardState(c), d = byDeck[c.deck];
      return `<tr><td class="sticky sec">${secHtml(c)}${live.length > 1 ? `<div class="sub">${esc(d.short || d.name)}</div>` : ""}</td>` +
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

  function setTab(t) {
    prefs.tab = t; savePrefs();
    $("testView").classList.toggle("hidden", t !== "test");
    $("browseView").classList.toggle("hidden", t !== "browse");
    $("tabTest").classList.toggle("on", t === "test");
    $("tabBrowse").classList.toggle("on", t === "browse");
    if (t === "test") { if (!current && qi === 0) buildQueue(); next(); } else renderTable();
  }

  // ---------- events
  $("card").addEventListener("click", flip);
  $("nextBtn").addEventListener("click", next);
  document.querySelectorAll("#answerBtns button").forEach((b) => b.addEventListener("click", () => answer(b.dataset.s)));
  document.addEventListener("keydown", (e) => {
    if (["SELECT", "INPUT"].includes(e.target.tagName)) return;
    if (e.key === " " || e.key === "Enter") { if (e.target.tagName === "BUTTON") return; e.preventDefault(); flip(); }
    else if (e.key === "1") answer("ok");
    else if (e.key === "2") answer("hard");
    else if (e.key === "3") answer("fail");
    else if (e.key.toLowerCase() === "n" && prefs.tab === "test") next();
  });
  $("tabTest").onclick = () => setTab("test");
  $("tabBrowse").onclick = () => setTab("browse");
  $("q").oninput = renderTable;
  $("hasSel").onchange = (e) => { prefs.has = e.target.value; savePrefs(); renderTable(); };
  $("sortSel").onchange = (e) => { prefs.sort = e.target.value; prefs.rev = false; savePrefs(); renderTable(); };
  $("dirBtn").onclick = () => { prefs.rev = !prefs.rev; savePrefs(); renderTable(); };

  // ---------- backup (progress lives in this browser only)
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
    syncNow();
    paperChanged();
  };
  $("resetBtn").onclick = () => {
    const live = liveDecks();
    if (live.length && confirm("Reset all progress for: " + live.map((d) => d.name).join(", ") + "?")) {
      const now = Date.now();
      live.forEach((d) => {
        d.progress = {};
        d.cards.forEach((c) => c.qs.forEach((q) => { d.progress[q.id] = { st: "new", n: 0, ts: now }; markDirty(q.key); }));
        saveProgress(d);
      });
      flush();
      paperChanged();
    }
  };

  renderPaper(); renderHasSel(); renderSummary(); buildQueue();
  setTab(prefs.tab);
  setSync(lsGet(SK) ? "syncing…" : "Set up sync");
  syncNow();
})();
