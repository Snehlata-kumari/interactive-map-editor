---
name: verify
description: Run this repo's checks and verify a change in the running app. Use before saying a change is done.
---

1. Run the checks (or delegate to the `verifier` agent to keep output out of context):
   `npm run -s type-check && npm run -s lint && npm test 2>&1 | tail -20 && npm run -s check:structure`
   Run `npm run build` only for route, config or server/client boundary changes.
2. Changed `lib/` pure code → add a test in `tests/*.test.mts`.
3. UI change → look at it. A dev server on :3001 is usually already running (it is the
   user's: don't stop it). Use your own tab, import test data via JSON ▾ → Import,
   **never press Save**, check 1440px and 390px, then close the browser.
4. Add the `HISTORY.md` entry (top: date, what and why, files).
5. Report real output; say what was not checked.
