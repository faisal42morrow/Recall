// Audit index: Chapter 8. One file per chapter; each file just adds itself to window.AUDIT.
// Fields: id (never change once ticked) | t topic | pg pages in sir's notes | star = star mark in the notes |
//         pt = PT question labels | min = minutes for ONE quick re-read (editable estimate)
(window.AUDIT = window.AUDIT || { chapters: [] }).chapters.push({
  id: "ch8", n: 8, name: "Specialised Areas",
  topics: [
    { id: "ch8-01", t: "SA 800/805/810 intro · SA 800 scope & meaning of SPFW (A-B)", pg: "120", star: false, pt: [], min: 4 },
    { id: "ch8-02", t: "SA 800 · Acceptance: framework acceptability (C)", pg: "121", star: false, pt: [], min: 3 },
    { id: "ch8-03", t: "SA 800 · Planning & performing (D)", pg: "121–122", star: false, pt: ["PT1"], min: 4 },
    { id: "ch8-04", t: "SA 800 · Framework description & auditor's report (E)", pg: "122", star: false, pt: [], min: 4 },
    { id: "ch8-05", t: "SA 800 · EOM alert & restriction on use (F-G)", pg: "122–123", star: false, pt: [], min: 3 },
    { id: "ch8-06", t: "SA 805 · Scope, objective, single FS & element (A)", pg: "123–124", star: false, pt: [], min: 4 },
    { id: "ch8-07", t: "SA 805 · Acceptance & practicability (B)", pg: "124", star: false, pt: [], min: 4 },
    { id: "ch8-08", t: "SA 805 · Framework acceptability, planning & performing (C-D)", pg: "124–125", star: false, pt: [], min: 4 },
    { id: "ch8-09", t: "SA 805 · Form of opinion (E)", pg: "125–126", star: true, pt: [], min: 4 },
    { id: "ch8-10", t: "SA 805 · Forming opinion & reporting (F1-6)", pg: "126", star: true, pt: [], min: 3 },
    { id: "ch8-11", t: "SA 805 · Implications of matters in complete-FS report (F7-11)", pg: "127", star: false, pt: [], min: 4 },
    { id: "ch8-12", t: "SA 805 · Separate opinions, AO/DOO on complete FS (F12-17)", pg: "127–128", star: false, pt: [], min: 4 },
    { id: "ch8-13", t: "SA 810 · Scope, meaning & acceptance (A-C)", pg: "128–129", star: false, pt: [], min: 3 },
    { id: "ch8-14", t: "SA 810 · Acceptability of applied criteria (D-E)", pg: "129", star: true, pt: [], min: 4 },
    { id: "ch8-15", t: "SA 810 · Management's responsibilities (F)", pg: "130", star: false, pt: [], min: 3 },
    { id: "ch8-16", t: "SA 810 · Nature of procedures (G)", pg: "130–131", star: true, pt: ["PT2"], min: 4 },
    { id: "ch8-17", t: "SA 810 · Form of opinion (H)", pg: "131", star: false, pt: [], min: 3 },
    { id: "ch8-18", t: "SA 810 · Auditor's report elements (I)", pg: "131–132", star: false, pt: [], min: 4 },
    { id: "ch8-19", t: "SA 810 · Reporting when consistent with audited FS, incl. AO/DOO (J)", pg: "132–133", star: true, pt: [], min: 4 },
    { id: "ch8-20", t: "SA 810 · Inconsistent FS, restriction, comparatives, supplementary info (K-N)", pg: "133", star: false, pt: [], min: 3 },
    { id: "ch8-21", t: "SA 810 · Other information & auditor association (O-P)", pg: "133–134", star: false, pt: [], min: 3 },
    { id: "ch8-22", t: "SA 810 · Timing & subsequent events (Q)", pg: "134", star: false, pt: [], min: 2 },
  ],
});
