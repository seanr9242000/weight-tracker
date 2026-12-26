# Feedback batch 2, step 3: weight from the scale (v41) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sean steps on the scale, closes VeSync, and the weight is in the app next time it opens.

**Architecture:** An iPhone Shortcut POSTs the newest Health sample to a `scale-weight` edge function. The function validates it (`parse.js`, DOM-free and tested in the browser) and calls one database function that checks the token's hash, saves to `weight_inbox` and marks that day's ping done. In the app, `scale-core.js` decides how inbox rows merge into entries, and `scale.js` does the token card, the fetch and the import.

**Tech Stack:** Plain HTML/CSS/JS, no build, no Node. Supabase Postgres and Edge Functions, deployed with `~/bin/supabase.exe`.

**Spec:** `docs/superpowers/specs/2026-12-26-feedback-batch-2-design.md`: "Shared rules", "Step 3", "Order and verification", "Left to the builder" only.

**Phone test, 2026-12-26: passed.** VeSync writes weight to Health. The "VeSync is closed" automation ran by itself, read the new weight in lb and reached Supabase. Not yet known: whether body fat and lean mass arrive too, so both are optional everywhere.

## Decisions for Sean

The spec leaves these open. Each is what gets built unless you change it.

1. **A "Scale" card on Today, under More**, between Reminders and Backup: Set up, Copy token, Reset link, the setup steps, and when the last weight arrived.
2. **Weights are rounded to 0.1 lb.**
3. **Body fat and lean mass only count if measured within 10 minutes of the weight.** Otherwise a day without them would pick up an old reading.
4. **A scale weight you delete stays deleted**, even though the Shortcut sends it again whenever VeSync closes.
5. **A scale weight replaces a "Skipped" weigh-in** for that date, since you did weigh in.
6. **The day is the phone's date when you stepped on the scale**, even if you open the app days later or in another time zone.
7. **Weights already in the app say "typed".** That is only a label; nothing stored changes.
8. **The body-fat trend is its own small card** under the weight trend: hidden with no readings, one figure with one, a line from two.
9. **"Didn't come through? Type it"** shows on the weigh-in item once the scale is set up, until that day has a weight.
10. **The token is part of your cloud backup**, so restoring brings the link back without touching the Shortcut. Restoring onto a second device moves the link to whichever opened last.

## Global Constraints

- **Ask Sean before every `git commit`, push, merge, and before deploying the migration or function.** After an approved commit, update `docs/progress-log-detailed.md`.
- **The token never goes in a URL, a log or an error message.** Weight and body fat go only to Sean's Supabase project.
- Rejected: weights outside 50–700 lb, samples over 48 hours old.
- **History is never rewritten. No data is not zero.** The first weight of the day wins.
- **Wording:** warm, short, factual. Never "failed", "slip", "broke your streak" or "missed".
- New localStorage keys use the `coach-` prefix.
- `CACHE_NAME` and `APP_VERSION` move to **41 in Task 2 only**. `scale-core.js` and `scale.js` go in `sw.js` `ASSETS` and `index.html`.
- Existing files are CRLF: use the Edit tool or `sub()`, never `sed -i`. Plain scripts share one global scope: grep a new top-level name first.
- **Logic tests:** `PYTHONIOENCODING=utf-8 python tests/run.py`. **UI:** `python .superpowers/sdd/ui.py --both <names>`.

## Shapes

| Where | Shape |
|---|---|
| `coach-scale-token` | plain string, 48 hex characters |
| `coach-scale-seen` | `measured_at` values already handled (ISO), newest 50 |
| `coach-scale-last` | ms time of the last import |
| Scale entry | `{ id, date, weight, unit: "lbs", at, source: "scale", bodyFat?, leanMass? }`; typed entries keep having no `source` |
| `weight_inbox` | `user_id, measured_at timestamptz, day date, weight_lb, body_fat_pct null, lean_mass_lb null`; key `(user_id, measured_at)` |
| `scale_links` | `token_hash` primary key, `user_id` unique |
| Shortcut POST | header `x-scale-token`; JSON `{ weight, measured, bodyFat, bodyFatAt, leanMass, leanMassAt }`, all text, dates ISO 8601 with offset |

## Review Focus

1. The Shortcut resends the same sample after import, or after Sean deletes the entry: nothing reappears (Task 2).
2. The app closes or the network drops between saving entries and deleting inbox rows: the next open adds no duplicate (Task 2).
3. Body fat is missing, empty, a fraction (`0.223`) or days old: the weight still saves, with no wrong figure (Task 1).
4. A late-night weigh-in, or an app opened in another time zone: it lands on the phone's date when measured (Tasks 1 and 2).
5. The app was reinstalled and restored with weights still waiting under the old account: they move with the link (Task 1).

---

### Task 1: Server

**Files:**
- Create: `supabase/migrations/20261226000000_scale_weight.sql`, `supabase/functions/scale-weight/index.ts`, `supabase/functions/scale-weight/parse.js`, `tests/scale-parse.test.html`
- Modify: `supabase/config.toml` (`[functions.scale-weight] verify_jwt = false`)

**Interfaces — produces:**
- `parseScaleSample(body, now) -> { ok: true, sample: { measured_at, day, weight_lb, body_fat_pct, lean_mass_lb } } | { ok: false, error }`. `parse.js` is a classic script that sets `globalThis.parseScaleSample`, so both Deno and the test page can load it.
- SQL `link_scale(p_token text)`, for `authenticated`: checks the 48-hex format and stores only the SHA-256; on a known hash moves the link, and any waiting inbox rows, to `auth.uid()`; removes the caller's other links.
- SQL `receive_scale_weight(p_hash, p_measured_at, p_day, p_weight, p_body_fat, p_lean) returns boolean`, for `service_role` only: false for an unknown hash; otherwise upserts the inbox row and sets that user and day's pending `weigh` ping to `done`.
- RLS: `weight_inbox` owner can select and delete, never insert or update; `scale_links` has no policies.

- [ ] **Step 1:** Write `scale-parse.test.html`, with `now` = 2026-12-26T19:10Z and `measured` = `2026-12-26T14:03:00-05:00`:
  - `"205.9029343901882"` → `weight_lb` 205.9, `day` `2026-12-26`, `measured_at` `2026-12-26T19:03:00.000Z`
  - `measured` `2026-12-25T23:58:00-05:00` → `day` `2026-12-25`
  - 49.9 and 700.1 rejected; 50 and 700 accepted; `""`, `"abc"` and a missing weight rejected
  - 48 h old accepted, 48 h 1 min rejected, 11 min in the future rejected; a date without an offset rejected
  - body fat `"0.223"` and `"22.3"` → 22.3; `""`, missing, `"0"` and `"90"` → null with the weight kept
  - `bodyFatAt` 9 min away kept, 11 min away or missing → null; the same for lean mass
  - lean mass above the weight → null
  - a null or array body → `ok: false`, no throw
- [ ] **Step 2:** Run the logic tests. Expected: the new page fails.
- [ ] **Step 3:** Write `parse.js`; run again. Expected: all pass.
- [ ] **Step 4:** Write the migration and `index.ts`. Replies: 405 not POST, 401 unknown or missing token, 400 `{ error }` for a bad sample, 200 `{ ok: true }`, 500 `{ error: "try again" }`. Hash with `crypto.subtle`; never log the body or header.
- [ ] **Step 5:** Ask Sean to commit.

### Task 2: Import on open

**Files:**
- Create: `scale-core.js`, `scale.js`, `tests/scale-core.test.html`, `tests/ui/scale.js`
- Modify: `index.html`, `sw.js`, `version.js`, `reminders.js` (await the import before the launch ping sync, so an old "pending" doesn't overwrite the server's "done")

**Interfaces — produces:**
- `mergeScaleRows(entries, rows, seen, makeId) -> { entries, seen, added: [entry], days: [date] }`, pure, rows handled oldest first.
- `newScaleToken(bytes24) -> string`
- `window.scaleRemote = { link(token), rows(), remove(measuredAts) }`, on window so UI tests can stub it, like `backupRemote`.
- `importScaleWeights() -> Promise`: link, fetch, merge, save, tick `weigh`, then delete the rows. Does nothing without a token; one run at a time; quiet when offline. Runs on launch and when the app returns to the foreground.

- [ ] **Step 1:** Write `scale-core.test.html`:
  - one row on an empty day → one entry with `source: "scale"`, `date` = the row's `day`, `at` = its measured time
  - two rows the same day → the earlier weight wins
  - a typed entry that day → its weight, `at` and `source` unchanged; body fat and lean mass added only where absent
  - `seen` contains the row → no change; merging the result again → no change
  - null body fat → no `bodyFat` key; input arrays not mutated; `seen` capped at 50
- [ ] **Step 2:** Run, see it fail, write `scale-core.js`, run, see it pass.
- [ ] **Step 3:** Write `tests/ui/scale.js` with a stubbed `scaleRemote`: a row for yesterday ticks yesterday's `weigh` and not today's; "Skipped" becomes done; days shown up goes up; `remove` is called after saving; when `remove` throws, a second open adds nothing; a deleted scale entry stays deleted when the row returns; no token means no calls; an offline `link` changes nothing.
- [ ] **Step 4:** Write `scale.js`, wire it in, bump to 41. Run logic tests and `ui.py --both scale minimum pings`. Expected: all pass.
- [ ] **Step 5:** Ask Sean to commit.

### Task 3: Scale card and setup steps

**Files:** Modify `index.html`, `scale.js`, `style.css`, `coach.js` (weigh item), `tests/ui/scale.js`

**Interfaces — consumes:** `scaleRemote.link`, `newScaleToken`, `importScaleWeights`.

- [ ] **Step 1:** Extend `tests/ui/scale.js`:
  - Set up links first and stores the token only once that works; offline shows "Couldn't reach the server. Try again when you're online." and stores nothing
  - Copy puts the exact token on the clipboard; the card shows only its last 4 characters
  - Reset link asks first, then links a new token; if that can't connect, the old one is kept
  - "Didn't come through? Type it" shows on the weigh item only with a token and no weight, and opens the typing form
  - a restored backup with a token calls `link` with the same token on launch
- [ ] **Step 2:** Run, see it fail, build it, run, see it pass in light and dark.
- [ ] **Step 3:** Put the setup steps in the card behind "Show setup steps". They edit the automation Sean already made:
  1. Keep **Wait** and **Find Health Samples** (Weight, latest, limit 1).
  2. Add **Get Details of Health Samples** for its Value and Start Date, then **Format Date** as ISO 8601 with time.
  3. Do the same for Body Fat Percentage and Lean Body Mass, if VeSync writes them.
  4. In **Get Contents of URL**, use the `scale-weight` address, POST, header `x-scale-token` with the pasted token, and the six JSON fields.
  5. Delete **Show Notification** once a weight has arrived.
- [ ] **Step 4:** Ask Sean to commit.

### Task 4: Labels and the body-fat trend

**Files:** Modify `app.js` (`renderList`, `renderChart`), `index.html`, `style.css`, `tests/ui/scale.js`

**Interfaces — produces:** `drawTrend(canvas, values, color)`, taken out of `renderChart` and used by both charts.

- [ ] **Step 1:** Extend the UI test: history rows say "from scale" or "typed"; a row with readings adds "22.3% body fat · 160.1 lb lean"; the body-fat card is hidden with no readings, shows one figure with one and a canvas with two; days without a reading are left out, not drawn as zero; deleting the last reading hides the card.
- [ ] **Step 2:** Run, see it fail, build it, run, see it pass. Check a screenshot at iPhone width in light and dark.
- [ ] **Step 3:** Ask Sean to commit.

### Task 5: Review, deploy, ship

- [ ] **Step 1:** Add `tests/ui/upgrade-v40.js`: v40 data with gaps opens with entries, check-ins and totals unchanged, no Scale calls and no body-fat card.
- [ ] **Step 2:** Full sweep: logic tests, both halves of `half.py`, then `backup` and `swipe-close` on their own. Expected: all pass, light and dark.
- [ ] **Step 3:** One fresh Opus review of the whole branch, security of the migration and function included. Fix what matters, rerun what it touched.
- [ ] **Step 4:** Update `README.md`, `docs/current-state.md` and both progress logs. Ask Sean to commit.
- [ ] **Step 5:** Ask Sean, then deploy the migration and function. Check with made-up requests only: no token and a wrong token → 401, GET → 405, and the public key can't read either table.
- [ ] **Step 6:** Ask Sean, then push and merge to `main`. Confirm the live files match.
- [ ] **Step 7:** Sean's phone check: "Updated to v41"; set up the card and paste the token; weigh in, close VeSync, open the app; the weight says "from scale" and the weigh-in is ticked; close VeSync again and nothing doubles; body fat shows if VeSync sends it.
