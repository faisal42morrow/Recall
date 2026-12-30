// Reminders. While the site is open: a banner (and a system notification if allowed) for lecture start / end, and
// "log yesterday" every 90 minutes until it is logged. When the site is closed: a calendar file with alarms.
(function () {
  "use strict";
  const S = window.TrackerScore, box = document.getElementById("todayStudy");
  if (!S || !box || (window.Gate && !window.Gate.owner)) return;
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const pad = (n) => String(n).padStart(2, "0");
  const day = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const EVERY = 90 * 60000, LOG = "recall:remind:log", SENT = "recall:remind:sent";

  function banner(text) {
    let el = document.getElementById("rmBanner");
    if (!el) {
      el = document.createElement("button"); el.id = "rmBanner";
      el.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:60;padding:14px;border-radius:12px;border:0;background:#b42318;color:#fff;font:600 15px system-ui;text-align:left";
      el.addEventListener("click", () => el.remove()); document.body.appendChild(el);
    }
    el.textContent = text + "  ✕";
    try { if (window.Notification && Notification.permission === "granted") new Notification("CaReviser", { body: text }); } catch (e) {}
  }
  function check() {
    const now = new Date(), t = day(now), mins = now.getHours() * 60 + now.getMinutes();
    let db = {}; try { db = JSON.parse(get("recall:tracker:v1")).d || {}; } catch (e) {}
    const y = S.ds(S.dn(t) - 1);
    if (now.getHours() >= 6 && S.dn(y) >= S.dn(S.START) && (!S.logged(db[y]) || (db[y].nf == null && db[y].nm == null)) && now - (+get(LOG) || 0) >= EVERY) { set(LOG, +now); banner("Log yesterday's details. It takes two minutes."); }
    let sent = []; try { sent = JSON.parse(get(SENT)) || []; } catch (e) {}
    (window.AfmUI ? window.AfmUI.slots() : []).forEach((s) => {
      [["start", s.start, "Start " + s.name.toLowerCase() + " lecture now: " + s.label], ["end", s.end, s.name + " lecture should be over: " + s.label + ". Tick it."]].forEach((x) => {
        const id = t + s.name + x[0];
        if (mins >= x[1] && mins < x[1] + 15 && sent.indexOf(id) < 0) { sent.push(id); set(SENT, JSON.stringify(sent.slice(-12))); banner(x[2]); }
      });
    });
  }

  // calendar file: next 7 days of lecture start / end, plus three daily "log yesterday" alarms till the exams
  function ics() {
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    const at = (date, m) => date.replace(/-/g, "") + "T" + pad(Math.floor(m / 60)) + pad(m % 60) + "00";
    const ev = (uid, date, m, title, extra) => ["BEGIN:VEVENT", "UID:" + uid + "@careviser", "DTSTAMP:" + stamp, "DTSTART:" + at(date, m), "DURATION:PT5M", "SUMMARY:" + title.replace(/[,;\\]/g, "\\$&")]
      .concat(extra || [], ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"]);
    let out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CaReviser//EN"];
    (window.AfmUI ? window.AfmUI.upcoming(7) : []).forEach((s) => {
      out = out.concat(ev(s.date + "-" + s.name + "-start", s.date, Math.max(0, s.start), "Start lecture: " + s.label), ev(s.date + "-" + s.name + "-end", s.date, s.end, "Lecture ends: " + s.label));
    });
    [420, 510, 600].forEach((m) => (out = out.concat(ev("log-" + m, day(new Date()), m, "Log yesterday in CaReviser", ["RRULE:FREQ=DAILY;UNTIL=20270513T235959"]))));
    return out.concat("END:VCALENDAR").join("\r\n");
  }

  const card = document.createElement("div");
  card.className = "ad-card";
  card.innerHTML = '<div class="ad-h">Reminders</div><div class="ad-note">Alerts show here while the site is open. For alerts when it is closed, add them to your calendar (next 7 days of lectures, plus log reminders at 7:00, 8:30 and 10:00 AM). Add again each week.</div>' +
    '<p><button class="ghost" data-r="cal">Add to calendar</button> <button class="ghost" data-r="allow">Allow notifications</button></p>';
  box.appendChild(card);
  card.addEventListener("click", (e) => {
    const a = e.target.dataset.r;
    if (a === "cal") {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([ics()], { type: "text/calendar" })); link.download = "careviser-reminders.ics";
      document.body.appendChild(link); link.click(); link.remove();
    } else if (a === "allow") {
      if (!window.Notification) banner("This browser has no notifications here. Use Add to calendar.");
      else Notification.requestPermission().then((p) => banner(p === "granted" ? "Notifications on." : "Notifications are blocked."));
    }
  });
  window.Remind = { ics, check };
  setInterval(check, 30000);
  setTimeout(check, 2000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
})();
