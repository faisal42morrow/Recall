// Top navigation for the pages that sit next to Test / Browse: Today and Subjects (Audit, AFM).
// Test / Browse are driven by app.js and are left untouched; this file only shows or hides the other views.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const KEY = "recall:nav:subject";
  const own = ["todayView", "subjectsView"], theirs = ["testView", "browseView"];
  let subject = lsGet(KEY) === "afm" ? "afm" : "audit";
  let current = null;

  function badge() {
    const n = (window.AuditUI ? window.AuditUI.dueCount() : 0) + (window.AfmUI ? window.AfmUI.queueCount() : 0), b = $("auditBadge");
    if (!b) return; b.textContent = n; b.classList.toggle("hidden", !n);
  }
  function paintSubject() {
    $("auditView").classList.toggle("hidden", subject !== "audit");
    $("afmView").classList.toggle("hidden", subject !== "afm");
    document.querySelectorAll("[data-subj-go]").forEach((b) => b.classList.toggle("on", b.dataset.subjGo === subject));
  }
  function open(name) {
    current = name;
    theirs.concat(own).forEach((id) => $(id).classList.add("hidden"));
    $("tabTest").classList.remove("on"); $("tabBrowse").classList.remove("on");
    $("tabToday").classList.toggle("on", name === "today"); $("tabSubjects").classList.toggle("on", name === "subjects");
    $(name === "today" ? "todayView" : "subjectsView").classList.remove("hidden");
    document.body.classList.add("hub-open");
    paintSubject();
    if (window.AuditUI) window.AuditUI.show();
    if (window.AfmUI) window.AfmUI.show();
    badge();
  }
  function leave() {
    current = null; own.forEach((id) => $(id).classList.add("hidden"));
    $("tabToday").classList.remove("on"); $("tabSubjects").classList.remove("on");
    document.body.classList.remove("hub-open");
  }
  $("tabToday").addEventListener("click", () => open("today"));
  $("tabSubjects").addEventListener("click", () => open("subjects"));
  $("tabTest").addEventListener("click", leave);
  $("tabBrowse").addEventListener("click", leave);
  document.querySelectorAll("[data-subj-go]").forEach((b) => b.addEventListener("click", () => {
    subject = b.dataset.subjGo; lsSet(KEY, subject); paintSubject();
    if (subject === "audit" && window.AuditUI) window.AuditUI.show(); else if (window.AfmUI) window.AfmUI.show();
  }));
  // while Today / Subjects is open, the flashcard keyboard shortcuts (1/2/3/space/N) must not act on a hidden session
  document.addEventListener("keydown", (e) => {
    if (current && !["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) e.stopImmediatePropagation();
  }, true);

  window.Hub = { badge, open };
  open("today"); // the site opens on Today
})();
