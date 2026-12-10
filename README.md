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

## Audit tab (spaced revision for Audit)
Third tab. **Index**: tick a topic when you finish it. **Today**: what is due, with Easy / Okay / Hard after each revision. **Forecast**: whether your daily minutes are enough until the exam.

- Each chapter's topic index is one file, `audit/chN.js` (same format as `audit/ch1.js`), plus one `<script>` line in `index.html` before `audit/planner.js`. Never change a topic `id` after you have ticked it.
- Scheduling lives in `audit/planner.js`: a revision goes on the lightest day near its ideal date, so days don't pile up. Starred topics get shorter gaps, more repetitions and a bit more time.
- Progress syncs through `api/audit.js` (own Redis hash, same `SYNC_KEY`, no new setup). Without sync it is saved in the browser.
- Settings (minutes per day, exam date, first-read deadline) are on the Forecast sub-tab. The exam date defaults to a placeholder.
