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
