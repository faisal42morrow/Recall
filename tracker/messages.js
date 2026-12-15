// Warnings and motivation for the Reality page. Pure functions: numbers in, text out.
// Each message has a level: 3 = worst, 2 = bad, 1 = warning, 0 = good news. Wording is picked by the date, so it
// stays the same all day and changes tomorrow.
(function (root) {
  "use strict";
  const S = root.TrackerScore || (typeof require !== "undefined" ? require("./score.js") : null);
  const h = (m) => { m = Math.round(m); const x = Math.floor(m / 60), y = m % 60; return x ? x + "h" + (y ? " " + String(y).padStart(2, "0") + "m" : "") : m + "m"; };
  const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

  // ctx: { today, hour, stats, afm: {need, left, target}|null, jan31, feb28, mar31, exam }  (all day counts include today)
  function build(c) {
    const st = c.stats, seed = S.dn(c.today), out = [], add = (lvl, tag, text) => out.push({ lvl, tag, text });
    // you log a day the NEXT morning, so the day we judge is today only if it is already logged, otherwise yesterday
    const ts = st.refScore, hr = c.hour, isT = st.ref === c.today, R = isT ? "today" : "yesterday", Rc = R[0].toUpperCase() + R.slice(1);
    const dsToday = ts ? ts.leaks.DS.min : 0, soToday = ts ? ts.leaks.SO.min : 0, reToday = ts ? ts.leaks.RE.min : 0, sbToday = ts ? ts.leaks.SB.min : 0;
    const selfToday = ts ? ts.self : 0, P = S.FLOOR.P;

    // 1. yesterday not logged yet (morning)
    if (st.pend) {
      add(2, "Log yesterday", pick([
        "Yesterday is still blank. Open Tally and log it BEFORE you touch anything else today. A day you don't write down is a day you get to lie to yourself about.",
        "Nothing for yesterday yet. Log it first, every morning, no exceptions. You can't fix what you refuse to look at.",
      ], seed));
    }
    // 2. ghost days
    if (st.ghost > 0) {
      add(st.ghost >= 3 ? 3 : 2, "Ghost days", st.ghost + (st.ghost === 1 ? " day" : " days") + " since " + S.START.slice(8) + " Dec with NOTHING recorded, scored 0. That's " + st.ghost + (st.ghost === 1 ? " day" : " days") + " you disappeared on yourself. Backfill them from Tally if you actually worked, otherwise own the zero, you lazy shit.");
    }
    // 3. doomscrolling
    if (dsToday > S.LEAKS.DS.warn) {
      const bad = dsToday > S.LEAKS.DS.bad, hrs = h(dsToday);
      add(bad ? 3 : 1, "Doomscrolling", bad
        ? pick([
          hrs + " of doomscrolling " + R + ". You fed an algorithm for " + hrs + " while " + c.jan31 + " days burn down to 31 Jan. Delete the fucking app, you absolute clown.",
          hrs + " of staring at a screen for nothing. That's a full AFM lecture you didn't watch so some stranger's reel could rot your brain. Pathetic.",
          "DOOMSCROLLING: " + hrs + ". Do you think the examiner gives marks for knowing what's trending? Get the fuck off your phone.",
        ], seed)
        : hrs + " of doomscrolling " + R + ". This is how a bad day starts. Put the phone in another room, right now.");
    } else if (st.last7.DS / Math.max(1, st.last7.days) > 40 && st.last7.days >= 3) {
      const t7 = st.last7.DS;
      add(2, "Doomscrolling", "This week you burned " + h(t7) + " doomscrolling. That is " + Math.floor(t7 / 60) + " AFM lectures' worth of time you'll never get back. Stop fucking lying to yourself that it's \"just a break\".");
    }
    // 4. social / rest / study break
    if (soToday > S.LEAKS.SO.warn) add(soToday > S.LEAKS.SO.bad ? 2 : 1, "Social", h(soToday) + " on Social " + R + ". Your friends are not writing your exam. Nobody ever got a rank for being great company. Cut it.");
    if (reToday > S.LEAKS.RE.warn) add(reToday > S.LEAKS.RE.bad ? 2 : 1, "Rest", h(reToday) + " of Rest " + R + ". Rest is what you earn AFTER the floor, not instead of it. Get up.");
    if (sbToday > S.LEAKS.SB.warn) add(sbToday > S.LEAKS.SB.bad ? 2 : 1, "Study breaks", h(sbToday) + " of \"study break\" " + R + ". A break that long is just procrastination with a nicer name.");
    // 5. today's study vs floor
    if (ts && ts.logged && (!isT || hr >= 20) && selfToday < P.floor) {
      add(3, "Below the floor", "Self-study " + R + ": " + h(selfToday) + ". The FLOOR is " + h(P.floor) + ". The bare fucking minimum, and you couldn't clear it. That shortfall rolls onto the days ahead, it doesn't vanish.");
    } else if (isT && hr >= 15 && ts && ts.logged && selfToday < P.floor / 2) {
      add(1, "Slow day", "Only " + h(selfToday) + " of self-study so far, " + h(P.floor - selfToday) + " short of the floor. The evening is where you win or lose this. Move.");
    }
    // 6. owed hours since the start
    if (st.past > 0) {
      const gapF = st.shouldFloor - st.actual, gapG = st.shouldGood - st.actual;
      if (gapF > 0) add(gapF > P.floor ? 3 : 2, "Hours owed", "Since " + S.START.slice(8) + " Dec you should have put in AT LEAST " + h(st.shouldFloor) + " of self-study. You did " + h(st.actual) + ". You are " + h(gapF) + " in debt below the floor, and that debt does not vanish, it lands on the days before 31 Jan.");
      else if (gapG > 0) add(1, "Hours owed", "You cleared the floor, but the target is " + h(st.shouldGood) + " and you've done " + h(st.actual) + ". Floor keeps you alive, target gets you through. " + h(gapG) + " short of the target.");
    }
    // 7. AFM
    if (c.afm && c.afm.left > 0 && c.afm.need > 0) {
      add(c.afm.need >= 120 ? 2 : 1, "AFM lectures", "AFM: " + h(c.afm.need) + " still owed today, " + h(c.afm.left) + " left in the whole batch, " + c.jan31 + " days to 31 Jan. Every hour you skip gets dumped on a future you who's already tired.");
    }
    // 8. no practice
    if (st.last7.days >= 4 && st.last7.practice === 0) {
      add(2, "No practice", "ZERO practice logged this week. Reading is not studying. The exam makes you WRITE, and you've written fuck all.");
    }
    // 9. sleep
    const sl = ts ? ts.items.find((i) => i.k === "S").min : 0;
    if (sl > 0 && sl < S.FLOOR.S.floor) {
      add(1, "Sleep", "Sleep " + R + ": " + h(sl) + ". You can't memorise on fumes, and you'll blank in the exam hall. Fix tonight.");
    } else if (st.last7.sleepLow >= 3) add(2, "Sleep", st.last7.sleepLow + " nights this week under 6 hours. You're not grinding, you're slowly wrecking the machine you need on exam day.");
    // 10. NF / NM
    if (st.last7.nfRed + st.last7.nmRed >= 2) add(2, "Discipline", "NF/NM went red " + (st.last7.nfRed + st.last7.nmRed) + " times this week. If you can't control yourself for one day, how the hell do you plan to sit 3 hours in an exam hall?");
    // 11. deadlines (always)
    add(c.jan31 <= 21 ? 3 : c.jan31 <= 35 ? 2 : 1, "Deadlines",
      c.jan31 + " days to 31 Jan: AFM classes, DT and FR first revision. " + c.feb28 + " days to 28 Feb: Audit first read. Exam in " + c.exam + " days. Count them. Then stop fucking around.");
    // 12. good news / motivation
    if (st.streak >= 3) add(0, "Streak", st.streak + " days in a row at 70% or better. THIS is what clearing CA Final looks like. Don't you dare break it tomorrow.");
    else if (ts && ts.pct >= 85) add(0, "Good day", Rc + ": " + ts.pct + "%. That's a real day's work. Bank it, sleep properly, and do exactly the same tomorrow.");
    else if (ts && ts.pct >= 60) add(0, "Okay day", Rc + ": " + ts.pct + "%. Floors are mostly cleared. Now go after the 'good' column, that's where passing marks are made.");
    add(0, "Why", pick([
      "You are not tired, you're avoiding it. The paper is in May whether you're ready or not. Nobody is coming to do this for you.",
      "The version of you in the exam hall in May is built out of today's boring hours. Build him.",
      "Every one of these days looks small. Add them up and it is the attempt. Don't be the one who says \"if only I had started in December\".",
      "Motivation is a lie. Floors are the system. Hit the floor, every single day, no negotiation.",
    ], seed));
    return out.sort((a, b) => b.lvl - a.lvl);
  }
  // headline for the top of the page, from the average of the last 3 finished days
  function verdict(st) {
    const a = st.avg3;
    if (a == null) return st.pend ? { lvl: 1, big: "Log yesterday first.", sub: "Nothing can be judged until yesterday is in." } : { lvl: 1, big: "Day one. Don't fuck it up.", sub: "No finished days to judge yet." };
    const sub = "Recent days averaged " + a + "%" + (st.week != null ? " · this week " + st.week + "%" : "") + (st.month != null ? " · month " + st.month + "%" : "");
    if (a < 30) return { lvl: 3, big: "You're fucking failing.", sub };
    if (a < 55) return { lvl: 2, big: "Pathetic. You can do better and you know it.", sub };
    if (a < 75) return { lvl: 1, big: "Mediocre. Mediocre doesn't clear.", sub };
    if (a < 90) return { lvl: 0, big: "Getting there. Don't coast.", sub };
    return { lvl: 0, big: "Locked in. Stay locked in.", sub };
  }
  const api = { build, verdict, h };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TrackerMsg = api;
})(typeof window !== "undefined" ? window : globalThis);
