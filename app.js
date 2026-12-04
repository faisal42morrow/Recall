(function () {
  const $ = (id) => document.getElementById(id);
  const decks = window.DECKS || [];
  const KEY = (d) => "recall:v2:" + d;
  const PREF = "recall:v2:prefs";
  const labels = { ok: "Answered", hard: "With difficulty", fail: "Could not answer", new: "New" };
  const rank = { fail: 0, hard: 1, new: 2, ok: 3 }; // weakest first

  const safeParse = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
  const prefs = Object.assign(
    { deck: decks[0] && decks[0].id, status: "all", kind: "all", act: "all", dir: "s2t", tab: "test", sort: "added", rev: false },
    safeParse(localStorage.getItem(PREF))
  );
  const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {} };

  let deck, cards, progress, current = null, lastId = null;
  const saveProgress = () => { try { localStorage.setItem(KEY(deck.id), JSON.stringify(progress)); } catch (e) {} };

  const cid = (c) => c.act + "|" + c.s;
  const stateOf = (c) => (progress[cid(c)] && progress[cid(c)].st) || "new";
  const esc = (s) => s.replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  // [[red ink]] -> <span class="r">
  const rich = (s) => esc(s).replace(/\[\[(.+?)\]\]/g, '<span class="r">$1</span>');
  const secHtml = (c) => (c.kind === "Section" ? esc(c.s) : `<span class="r">${esc(c.s)}</span>`);

  // ---------- sort keys
  const saKey = (c) => { const [a, b] = String(c.sa).split("."); return (+a || 0) * 1000 + (+b || 0); };
  function secKey(c) {
    // groups: sections first, then rules, then other; inside, by number, letter suffix, then sub-clause
    const m = c.s.match(/(\d+)\s*([A-Z]?)(?:\((\d+)\))?/) || [];
    const g = c.kind === "Section" ? 0 : c.kind === "Rule" ? 1 : 2;
    return g * 1e7 + (+m[1] || 0) * 1e4 + (m[2] ? (m[2].charCodeAt(0) - 64) * 100 : 0) + (+m[3] || 0);
  }

  function loadDeck(id) {
    deck = decks.find((d) => d.id === id) || decks[0];
    cards = deck.cards.map((c, i) => Object.assign({ i }, c));
    progress = safeParse(localStorage.getItem(KEY(deck.id)));
    prefs.deck = deck.id;
    fill("kindSel", "kind", "All types", [...new Set(cards.map((c) => c.kind))]);
    fill("actSel", "act", "All acts", [...new Set(cards.map((c) => c.act))]);
    refresh();
  }
  function fill(sel, key, allLabel, values) {
    $(sel).innerHTML = `<option value="all">${allLabel}</option>` + values.map((v) => `<option>${v}</option>`).join("");
    if (!values.includes(prefs[key])) prefs[key] = "all";
    $(sel).value = prefs[key];
  }

  function filtered() {
    return cards.filter((c) => {
      if (prefs.kind !== "all" && c.kind !== prefs.kind) return false;
      if (prefs.act !== "all" && c.act !== prefs.act) return false;
      const st = stateOf(c);
      if (prefs.status === "all") return true;
      if (prefs.status === "weak") return st === "hard" || st === "fail";
      return st === prefs.status;
    });
  }

  function renderStats() {
    const scope = cards.filter((c) => (prefs.kind === "all" || c.kind === prefs.kind) && (prefs.act === "all" || c.act === prefs.act));
    const n = { new: 0, ok: 0, hard: 0, fail: 0 };
    scope.forEach((c) => n[stateOf(c)]++);
    $("stats").innerHTML =
      `<span><b>${scope.length}</b> total</span><span><b>${n.new}</b> new</span>` +
      `<span style="color:var(--ok)"><b>${n.ok}</b> answered</span>` +
      `<span style="color:var(--hard)"><b>${n.hard}</b> difficult</span>` +
      `<span style="color:var(--fail)"><b>${n.fail}</b> couldn't</span>`;
  }

  function refresh() {
    renderStats();
    if (prefs.tab === "browse") renderTable(); else next();
  }

  // ---------- TEST
  function pick() {
    const p = filtered();
    if (!p.length) return null;
    if (p.length === 1) return p[0];
    let c;
    do { c = p[Math.floor(Math.random() * p.length)]; } while (cid(c) === lastId);
    return c;
  }
  function next() {
    renderStats();
    current = pick();
    $("answerBtns").classList.add("hidden");
    const card = $("card");
    if (!current) {
      $("scene").classList.add("hidden"); $("nextBtn").classList.add("hidden");
      $("empty").classList.remove("hidden"); $("cardState").textContent = "";
      return;
    }
    $("empty").classList.remove("hidden"); $("empty").classList.add("hidden");
    $("scene").classList.remove("hidden"); $("nextBtn").classList.remove("hidden");
    card.style.transition = "none"; card.classList.remove("flipped"); void card.offsetWidth; card.style.transition = "";
    lastId = cid(current);
    const meta = `<span>${current.act}</span><span>SumArt ${current.sa} · Chartbook ${current.cb}</span>`;
    $("fMeta").innerHTML = meta; $("bMeta").innerHTML = meta;
    const frontSec = prefs.dir === "s2t";
    setTimeout(() => { // set text after the reset so the old answer never shows mid-flip
      $("fText").innerHTML = frontSec ? secHtml(current) : rich(current.t);
      $("fText").classList.toggle("small", !frontSec);
      $("bText").innerHTML = frontSec ? rich(current.t) : secHtml(current);
      $("bText").classList.toggle("small", frontSec);
    }, 0);
    const p = progress[cid(current)];
    $("cardState").textContent = p ? `Last: ${labels[p.st]} · seen ${p.n}×` : "New card";
  }
  function flip() {
    if (!current || prefs.tab !== "test") return;
    const f = $("card").classList.toggle("flipped");
    $("answerBtns").classList.toggle("hidden", !f);
  }
  function answer(st) {
    if (prefs.tab !== "test" || !current || !$("card").classList.contains("flipped")) return;
    const k = cid(current), p = progress[k] || { n: 0 };
    progress[k] = { st, n: p.n + 1, ts: Date.now() };
    saveProgress();
    next();
  }

  // ---------- BROWSE
  function renderTable() {
    const q = $("q").value.trim().toLowerCase();
    let rows = filtered().filter((c) => !q || (c.s + " " + c.t + " " + c.sa + " " + c.cb).toLowerCase().includes(q));
    const key = {
      added: (c) => c.i, sa: (c) => saKey(c) + c.i / 1000, cb: (c) => c.cb + c.i / 1000,
      sec: secKey, status: (c) => rank[stateOf(c)] * 1e6 + c.i,
    }[prefs.sort];
    rows.sort((a, b) => key(a) - key(b));
    if (prefs.rev) rows.reverse();
    $("count").textContent = `${rows.length} of ${cards.length} rows`;
    $("tbody").innerHTML = rows.map((c) => {
      const st = stateOf(c);
      return `<tr><td class="sticky">${secHtml(c)}</td><td class="num">${esc(String(c.sa))}</td><td class="num">${c.cb}</td>` +
        `<td class="topic">${rich(c.t)}</td><td class="st"><span class="dot ${st}"></span>${labels[st]}</td></tr>`;
    }).join("");
    $("sortSel").value = prefs.sort;
    $("dirBtn").textContent = prefs.rev ? "↓" : "↑";
    document.querySelectorAll("th[data-sort]").forEach((th) => th.classList.toggle("on", th.dataset.sort === prefs.sort));
  }

  function setTab(t) {
    prefs.tab = t; savePrefs();
    $("testView").classList.toggle("hidden", t !== "test");
    $("browseView").classList.toggle("hidden", t !== "browse");
    $("tabTest").classList.toggle("on", t === "test");
    $("tabBrowse").classList.toggle("on", t === "browse");
    refresh();
  }

  // ---------- events
  $("card").addEventListener("click", flip);
  $("nextBtn").addEventListener("click", next);
  document.querySelectorAll("#answerBtns button").forEach((b) => b.addEventListener("click", () => answer(b.dataset.s)));
  document.addEventListener("keydown", (e) => {
    if (["SELECT", "INPUT"].includes(e.target.tagName)) return;
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
    else if (e.key === "1") answer("ok");
    else if (e.key === "2") answer("hard");
    else if (e.key === "3") answer("fail");
    else if (e.key.toLowerCase() === "n" && prefs.tab === "test") next();
  });
  $("tabTest").onclick = () => setTab("test");
  $("tabBrowse").onclick = () => setTab("browse");

  $("deckSel").innerHTML = decks.map((d) => `<option value="${d.id}">${d.name}</option>`).join("");
  $("deckSel").value = prefs.deck;
  $("deckSel").onchange = (e) => loadDeck(e.target.value);
  [["statusSel", "status"], ["kindSel", "kind"], ["actSel", "act"], ["dirSel", "dir"]].forEach(([id, k]) => {
    $(id).value = prefs[k];
    $(id).onchange = (e) => { prefs[k] = e.target.value; savePrefs(); refresh(); };
  });
  $("q").oninput = renderTable;
  $("sortSel").onchange = (e) => { prefs.sort = e.target.value; prefs.rev = false; savePrefs(); renderTable(); };
  $("dirBtn").onclick = () => { prefs.rev = !prefs.rev; savePrefs(); renderTable(); };
  document.querySelectorAll("th[data-sort]").forEach((th) => th.onclick = () => {
    const k = th.dataset.sort;
    if (prefs.sort === k) prefs.rev = !prefs.rev; else { prefs.sort = k; prefs.rev = false; }
    savePrefs(); renderTable();
  });

  // ---------- backup (progress lives in this browser only)
  $("exportBtn").onclick = () => {
    const all = {};
    decks.forEach((d) => (all[d.id] = safeParse(localStorage.getItem(KEY(d.id)))));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(all)], { type: "application/json" }));
    a.download = "recall-progress-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
  };
  $("importBtn").onclick = () => $("importFile").click();
  $("importFile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const data = safeParse(await f.text());
    Object.keys(data).forEach((id) => localStorage.setItem(KEY(id), JSON.stringify(data[id])));
    loadDeck(deck.id);
  };
  $("resetBtn").onclick = () => {
    if (confirm("Reset all progress for " + deck.name + "?")) { progress = {}; saveProgress(); refresh(); }
  };

  loadDeck(prefs.deck);
  setTab(prefs.tab);
})();
