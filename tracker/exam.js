// May 2027 exam dates. From 3 PM on an exam day only the NEXT paper is shown across the site.
(function (root) {
  "use strict";
  const LIST = [["FR", "2027-05-03"], ["AFM", "2027-05-05"], ["AAPE", "2027-05-07"], ["DT", "2027-05-09"], ["IDT", "2027-05-11"], ["IBS", "2027-05-13"]];
  const FR_FROM = "2027-04-27"; // the 6 days before the first paper (FR, the longest subject) are FR only
  // the one subject to show at this moment, null = show all, "" = exams over
  function only(now) {
    let i = -1;
    LIST.forEach((x, n) => { if (now >= new Date(x[1] + "T15:00:00")) i = n; });
    return i < 0 ? (now >= new Date(FR_FROM + "T00:00:00") ? "FR" : null) : LIST[i + 1] ? LIST[i + 1][0] : "";
  }
  const show = (s, now) => { const o = only(now || new Date()); return o === null || o === s; };
  // for scoring: is Audit still expected on this date?
  const auditOn = (date) => !date || date < FR_FROM || (date >= LIST[1][1] && date <= LIST[2][1]);
  const api = { LIST, FIRST: LIST[0][1], FR_FROM, only, show, auditOn };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Exam = api;
  if (typeof document === "undefined") return;
  const DECK = { gst: "IDT", sa: "AAPE", indas: "FR" }, start = only(new Date());
  if (root.Gate && !root.Gate.owner) return; // visitors always see every list
  if (start !== null) {
    const css = [];
    if (!show("AFM")) css.push("#todayAfm,#afmView,[data-subj-go=afm]");
    if (!show("AAPE")) css.push("#todayAudit,#auditView,[data-subj-go=audit]");
    const keep = (window.DECKS || []).filter((d) => !DECK[d.id] || show(DECK[d.id]));
    if (keep.length) window.DECKS = keep; else css.push("#tabPractice,#testView,#browseView,#practiceSwitch");
    const el = document.createElement("style");
    el.textContent = css.length ? css.join(",") + "{display:none!important}" : "";
    document.head.appendChild(el);
  }
  setInterval(() => { if (only(new Date()) !== start) location.reload(); }, 60000);
})(typeof window !== "undefined" ? window : globalThis);
