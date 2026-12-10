// Audit index: Chapter 1. One file per chapter; each file just adds itself to window.AUDIT.
// Fields: id (never change once ticked) | t topic | pg pages in sir's notes | star = star mark in the notes |
//         pt = PT question labels | min = minutes for ONE quick re-read (editable estimate)
(window.AUDIT = window.AUDIT || { chapters: [] }).chapters.push({
  id: "ch1", n: 1, name: "Quality Control",
  topics: [
    { id: "ch1-01", t: "SQC 1 · Scope, objective & the six elements (A, B)", pg: "1", star: false, pt: [], min: 2 },
    { id: "ch1-02", t: "SQC 1 · Leadership responsibilities for quality (C)", pg: "1", star: true, pt: [], min: 2 },
    { id: "ch1-03", t: "SQC 1 · Ethical requirements, independence & familiarity threat (D)", pg: "2", star: true, pt: [], min: 4 },
    { id: "ch1-04", t: "SQC 1 · Acceptance & continuance: integrity, competence, conflict, withdrawal (E)", pg: "2–3", star: true, pt: ["PT2"], min: 5 },
    { id: "ch1-05", t: "SQC 1 · Human resources (F)", pg: "4", star: false, pt: [], min: 3 },
    { id: "ch1-06", t: "SQC 1 · Engagement performance: consistency, consultation, EQC review (G)", pg: "4–5", star: true, pt: [], min: 4 },
    { id: "ch1-07", t: "SQC 1 · EQC reviewer & difference of opinion (G)", pg: "5", star: true, pt: [], min: 3 },
    { id: "ch1-08", t: "SQC 1 · Engagement documentation (G)", pg: "5", star: true, pt: [], min: 3 },
    { id: "ch1-09", t: "SQC 1 · Monitoring (H)", pg: "6", star: true, pt: ["PT1"], min: 2 },
    { id: "ch1-10", t: "SA 220 · Introduction, objective & elements", pg: "6", star: false, pt: [], min: 3 },
    { id: "ch1-11", t: "SA 220 · Leadership, ethics, acceptance, team & performance (paras 4–8)", pg: "6–7", star: false, pt: ["PT4"], min: 5 },
    { id: "ch1-12", t: "SA 220 · EQC review (para 9 a–e)", pg: "7–8", star: true, pt: ["PT3", "PT4"], min: 4 },
    { id: "ch1-13", t: "SA 220 · Differences of opinion, monitoring & documentation (9 f, 10, 11)", pg: "8", star: true, pt: [], min: 4 },
    { id: "ch1-14", t: "SQC 1 vs SA 220", pg: "9", star: false, pt: [], min: 4 },
    { id: "ch1-15", t: "Peer Review Board vs QRB vs NFRA", pg: "9–10", star: true, pt: [], min: 5 },
  ],
});
