// Top navigation for the pages that sit next to Test / Browse: Today and Subjects (Audit, AFM).
// Test / Browse are driven by app.js and are left untouched; this file only shows or hides the other views.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const KEY = "recall:nav:subject";
  const own = ["todayView", "subjectsView"], theirs = ["testView", "browseView"];
  const views = () => [...document.querySelectorAll("[data-subj-view]")].map((v) => v.dataset.subjView);
  let subject = views().includes(lsGet(KEY)) ? lsGet(KEY) : "audit";
  let current = null;
  let last = $("tabBrowse").classList.contains("on") ? "tabBrowse" : "tabTest"; // which Practice page was open (app.js has already restored it)

  function badge() {
    const n = (window.AuditUI ? window.AuditUI.dueCount() : 0) + (window.AfmUI ? window.AfmUI.queueCount() : 0) + (window.HubExtra || []).reduce((a, f) => a + f(), 0), b = $("auditBadge");
    if (!b) return; b.textContent = n; b.classList.toggle("hidden", !n);
  }
  function paintSubject() {
    document.querySelectorAll("[data-subj-view]").forEach((v) => v.classList.toggle("hidden", v.dataset.subjView !== subject));
    document.querySelectorAll("[data-subj-go]").forEach((b) => b.classList.toggle("on", b.dataset.subjGo === subject));
  }
  function open(name) {
    current = name;
    theirs.concat(own).forEach((id) => $(id).classList.add("hidden"));
    $("tabTest").classList.remove("on"); $("tabBrowse").classList.remove("on"); $("practiceSwitch").classList.add("hidden");
    $("tabToday").classList.toggle("on", name === "today"); $("tabSubjects").classList.toggle("on", name === "subjects"); $("tabPractice").classList.remove("on");
    $(name === "today" ? "todayView" : "subjectsView").classList.remove("hidden");
    document.body.classList.add("hub-open");
    paintSubject();
    if (window.AuditUI) window.AuditUI.show();
    if (window.AfmUI) window.AfmUI.show();
    if (window.Tracker) window.Tracker.show(name);
    (window.HubOpen || []).forEach((f) => f(name));
    badge();
  }
  // Practice is open: hide Today / Subjects, show the Test | Browse list switch
  function leave() {
    current = null; own.forEach((id) => $(id).classList.add("hidden"));
    $("tabToday").classList.remove("on"); $("tabSubjects").classList.remove("on"); $("tabPractice").classList.add("on");
    $("practiceSwitch").classList.remove("hidden");
    document.body.classList.remove("hub-open");
  }
  $("tabToday").addEventListener("click", () => open("today"));
  $("tabSubjects").addEventListener("click", () => open("subjects"));
  $("tabPractice").addEventListener("click", () => { $(last).click(); }); // app.js shows the page, leave() below tidies up
  $("tabTest").addEventListener("click", () => { last = "tabTest"; leave(); });
  $("tabBrowse").addEventListener("click", () => { last = "tabBrowse"; leave(); });
  document.querySelectorAll("[data-subj-go]").forEach((b) => b.addEventListener("click", () => {
    subject = b.dataset.subjGo; lsSet(KEY, subject); paintSubject();
    const x = (window.HubSubjects || {})[subject];
    if (x) x.show(); else if (subject === "audit" && window.AuditUI) window.AuditUI.show(); else if (window.AfmUI) window.AfmUI.show();
  }));
  // while Today / Subjects is open, the flashcard keyboard shortcuts (1/2/3/space/N) must not act on a hidden session
  document.addEventListener("keydown", (e) => {
    if (current && !["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) e.stopImmediatePropagation();
  }, true);

  window.Hub = { badge, open };
  if (window.Gate && !window.Gate.owner) { // visitor: just two tabs, Practice and Browse
    const sw = $("practiceSwitch"); sw.className = "tabs";
    $("tabTest").textContent = "Practice"; $("tabBrowse").textContent = "Browse";
    leave();
  } else open("today"); // the site opens on Today
})();
