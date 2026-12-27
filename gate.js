// Who sees what. Without a verified sync key the site is only Practice and Browse; Today and Subjects (and the exam-date
// hiding, reminders) are for the owner. The key is checked by the server, and remembered so the site still works offline.
// This hides pages in the browser only: the script files themselves are public, the synced data is protected by the key.
(function () {
  "use strict";
  const SK = "recall:v3:synckey", OK = "recall:v3:keyok";
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const owner = !!get(SK) && get(OK) === get(SK);
  window.Gate = { owner };
  if (!owner) document.documentElement.classList.add("guest");
  async function verify() {
    const key = get(SK);
    if (!key) set(OK, null);
    else {
      try {
        const r = await fetch("/api/edits", { method: "POST", headers: { "content-type": "application/json", "x-sync-key": key }, body: JSON.stringify({ check: true }) });
        if (r.ok) set(OK, key); else if (r.status === 401) set(OK, null);
      } catch (e) {} // offline: keep what we knew
    }
    if ((!!key && get(OK) === key) !== owner) location.reload();
  }
  document.addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("syncBtn");
    if (b) b.addEventListener("click", () => setTimeout(verify, 0));
    verify();
  });
})();
