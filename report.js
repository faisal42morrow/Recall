// "Sunday report": one file with the progress the weekly review needs. It doubles as an Audit backup
// (Subjects › Audit › Forecast › Import backup accepts it). The sync key and habit ticks are not included.
(function () {
  "use strict";
  const b = document.getElementById("reportBtn");
  if (!b) return;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  b.addEventListener("click", () => {
    const d = new Date(), date = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const days = {};
    Object.entries(read("recall:tracker:v1").d || {}).forEach(([k, v]) => { days[k] = { s: v.s, m: Object.fromEntries(Object.entries(v.m || {}).filter(([n]) => !n.startsWith("PR_"))) }; });
    const out = { date, audit: read("recall:audit:v1"), afm: read("recall:afm:v1"), afmSpeed: localStorage.getItem("recall:afm:speed") || "1", days };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: "application/json" }));
    a.download = "recall-report-" + date + ".json";
    document.body.appendChild(a); a.click(); a.remove();
  });
})();
