// Sunrise times for the sleep plan, from api.aladhan.com, saved on this device so they are fetched once per date.
(function () {
  "use strict";
  const P = window.AfmPlan;
  if (!P || (window.Gate && !window.Gate.owner)) return;
  const KEY = "recall:sun:v1", URL_ = "https://api.aladhan.com/v1/timings/";
  const Q = "?latitude=17.3960935&longitude=78.3819946&method=1&school=1";
  let DB = {}; try { DB = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const busy = {}, subs = [];
  async function load(date) {
    if (DB[date] || busy[date]) return;
    busy[date] = 1;
    try {
      const j = await (await fetch(URL_ + date.split("-").reverse().join("-") + Q)).json();
      const m = /^(\d{1,2}):(\d{2})/.exec(j.data.timings.Sunrise);
      if (m) {
        DB[date] = +m[1] * 60 + +m[2];
        try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {}
        subs.forEach((f) => f());
      }
      delete busy[date];
    } catch (e) { setTimeout(() => delete busy[date], 60000); } // offline: try again later
  }
  // sunrise on a date: saved value, else the nearest saved day (it moves about a minute a day), else null
  function get(date) {
    load(date);
    if (DB[date]) return { min: DB[date], exact: true };
    const near = Object.keys(DB).sort((a, b) => Math.abs(P.dn(a) - P.dn(date)) - Math.abs(P.dn(b) - P.dn(date)))[0];
    return near && Math.abs(P.dn(near) - P.dn(date)) <= 15 ? { min: DB[near], exact: false } : null;
  }
  window.Sun = { get, onLoad: (f) => subs.push(f) };
})();
