# Recall

Flashcards + browsable list for CA Final (GST, SAs, Ind AS). Static site + one tiny serverless function for syncing progress.

## Update a list
Edit `decks/gst.js` (append rows at the bottom). Vercel redeploys automatically on every commit.

## One-time sync setup (Vercel)
1. Vercel project -> **Storage** -> **Create / Connect** -> **Upstash Redis** (free plan). Connect it to this project; the REST URL/token env vars are added automatically.
2. Project -> **Settings -> Environment Variables** -> add `SYNC_KEY` = any long passphrase only you know.
3. **Deployments -> Redeploy** (env vars only apply to new deployments).
4. On every device open the site, tap **Set up sync**, enter the same `SYNC_KEY`.

Progress is stored per question; the newest answer always wins, so devices never overwrite each other with stale data. Works offline too: answers are queued and sent when you're back online.

## Editing cards from the site
Tap **✎ Enable edit** (top right) and enter your sync key. The key is checked by the server (`api/edits.js`), so it can't be bypassed in the browser. Then tap ✎ on any Browse row (or ✎ Edit during a test) to change the label, page numbers or Topic. Edits are stored in the same Redis as your progress (no new setup) and are applied on top of `decks/*.js` on every device that has sync on. "Reset to original" removes an edit.

## Today and Subjects tabs
Only shown on devices with a verified sync key (`gate.js`); visitors get Practice and Browse. Evening lectures end 7h15 before the next sunrise (45 min wake lead + 6 h sleep + 30 min buffer). IDT checklists (`afm/idt.js`) show on Sundays. 27 Apr to 2 May is FR only (`tracker/exam.js`).

**Today** (first tab) shows the AFM target for the day plus the Audit revisions due. **Subjects** holds **Audit** and **AFM**.

AFM: every video file is its own tick (`afm/afm.js`, generated from the schedule sheet; edit a lecture's `min` there if a length is wrong). The daily target is recomputed from what is still unwatched and the days left (`afm/plan.js`), so ticking ahead or skipping a day just moves the later targets. Progress syncs through `api/afm.js` (own Redis hash, same `SYNC_KEY`).

## Audit (spaced revision for Audit)
Lives under **Subjects › Audit**. **Index**: tick a topic when you finish it. **Forecast**: whether your daily minutes are enough until the exam. Topics due for revision, with Easy / Okay / Hard after each, show on the **Today** tab.

- Each chapter's topic index is one file, `audit/chN.js` (same format as `audit/ch1.js`), plus one `<script>` line in `index.html` before `audit/planner.js`. Never change a topic `id` after you have ticked it.
- Scheduling lives in `audit/planner.js`: a revision goes on the lightest day near its ideal date, so days don't pile up. Starred topics get shorter gaps, more repetitions and a bit more time.
- Progress syncs through `api/audit.js` (own Redis hash, same `SYNC_KEY`, no new setup). Without sync it is saved in the browser.
- Settings (minutes per day, exam date, first-read deadline) are on the Forecast sub-tab. The exam date defaults to a placeholder.

## Time tracker (Today › Track)
Tap a tile to start (the previous timer stops), tap a row to edit, split or delete. Categories, colours and symbols are in `time/core.js`.
Finished time is copied into that day's Log. The page also holds the Reality check, a graph of the score through the day (today, yesterday, 7-day average), today's limits, a confirmation before time-wasters and optional timers. Data syncs through `api/time.js` (same Redis and `SYNC_KEY`).

Set up once, from **Track › Nudges and status page**: turn on notifications on the Home Screen app; make a 1-minute job on cron-job.org
with the nudge link; add the two iOS Shortcuts automations. `/status?k=…` is the view-only page for an accountability partner; `/api/time?do=now&t=…` gives the current category as plain text for Shortcuts.

## AITT (Advanced ITT) MCQ practice: temporary, remove after the exam

Daily MCQ practice for the AITT test on 8 Jan 2027. It shows up as a card on Today › Study and as **Subjects › AITT**
(Practice / Progress / Settings). About 2,100 de-duplicated questions from four PDFs; each day the site picks your
10-12 (wrong ones come back after 1 and 3 days, the rest are spread evenly over the chapters).

It is built so that it can be deleted without touching anything else. After 8 Jan it also hides itself, so nothing breaks if you forget.

To remove it for good:
1. If you use sync: Subjects › AITT › Settings › **Wipe AITT progress** (clears the saved results in Redis).
2. Delete the folder `aitt/` and the file `api/aitt.js`.
3. In `index.html` delete the two blocks between `<!-- AITT:start` and `<!-- AITT:end -->` (a stylesheet in `<head>` and the scripts above `nav.js`).

Nothing else refers to AITT (`nav.js` only has generic hooks that do nothing when no section registers itself).
