# Feedback batch 2, step 4: weekly sessions and the ankle (v42) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Any training counts toward a 3-a-week goal, every kind has a 10-minute version, and the app asks about the ankle after hard days.

**Architecture:** `train-core.js` holds the pure rules (what counts, what to suggest, timer phases, ankle questions). `train.js` holds the "Train today" sheet, the interval timer, the ankle question and storage. A planned day becomes one `train` item instead of a `lift` item from `coach-sessions-start`, so earlier days keep theirs. The lift plan gains a mode in `lift-core.js`.

**Tech Stack:** Plain HTML/CSS/JS, no build, no Node. No server changes.

**Spec:** `docs/superpowers/specs/2026-12-26-feedback-batch-2-design.md`: "Shared rules", "Step 4", "Order and verification", "Left to the builder" only.

## Decisions for Sean

The spec leaves these open. Each is what gets built unless you change it.

1. **"Train today" is a button on the "This week" card**, next to the session count. On days you picked in the weekly check it is also an item in the top part. Both open the same sheet.
2. **Everything can be logged by hand.** Each kind has "Already did it", with Undo, so nothing depends on using the timer.
3. **A 10-minute lift is a real workout**: the first 2 exercises of the day, 2 sets each, saved with your other workouts so your weights carry on.
4. **A tracked walk doesn't count by itself.** A run of 10+ minutes does, and so does picking "Brisk walk" as your 10-minute conditioning.
5. **Conditioning takes 20 minutes:** 5 warm-up, 8 rounds, 3 cool-down. The timer beeps at each change and has Pause and Skip. If you stop early, it asks whether to count it; it then counts for the week but doesn't add a round.
6. **Lift days now go in order** (the next one after your last), not by weekday. By weekday, lifting every Monday and Wednesday would never reach Upper B.
7. **Your own PT exercises** can be added by name in Edit plan. They sit in the prep block.
8. **The full-body card is on Train.** You can switch back and forth later in Edit plan.
9. **The ankle question comes once per training day**, even with two sessions that day, so "6 sessions" means 6 days. A day you didn't answer both times is left out: it neither counts nor resets.
10. **It doesn't ask while an ankle injury is on**, and starts asking again after one ends.
11. **When injured, "PT exercises" counts once a day** when you log it in the sheet. Ticking single PT items on the checklist doesn't count by itself.
12. **"Lift day" becomes "Training day"** on Today and in the water settings.
13. **Test clean-up, wider than planned:** instead of stubbing three scripts, the test harness blocks every call to your real Supabase project in all UI scripts. No test can write there, including future ones.

## Global Constraints

- **Ask Sean before every `git commit`, push, merge and deploy.** After an approved commit, update `docs/progress-log-detailed.md`.
- Goal 3 a week: 3+ reads "Full week", 2 reads "Good week", below that only the count. At most one of each kind per day. Weeks run Monday to Sunday.
- **History is never rewritten. No data is not zero.** Nothing is ever locked.
- **Wording:** warm, short, factual. Never "failed", "slip", "broke your streak" or "missed".
- New localStorage keys use the `coach-` prefix (the plan stays in `lift-plan`).
- `CACHE_NAME` and `APP_VERSION` move to **42 in Task 2 only**. `train-core.js` and `train.js` go in `sw.js` `ASSETS` and `index.html`.
- Existing files are CRLF: use the Edit tool or `sub()`, never `sed -i`. Plain scripts share one global scope: grep a new top-level name first.
- **Logic tests:** `PYTHONIOENCODING=utf-8 python tests/run.py`. **UI:** `python .superpowers/sdd/ui.py --both <names>`.

## Shapes

| Where | Shape |
|---|---|
| `coach-sessions-start` | date v42 first ran; the next day if today already has a lift checked, moved or removed |
| `coach-sessions` | `[{ id, date, at, kind: "play"\|"conditioning"\|"pt", short?, easy?, partial?, rounds? }]` |
| `coach-interval-active` | `{ id, date, kind, short?, easy?, rounds, phases: [{ name, sec, kind }], start, pausedAt }` |
| `coach-ankle` | `{ from, days: { [date]: { now?, morning? } } }`, answers `"fine"\|"sore"\|"swollen"`; `from` is null or the date asking was turned back on |
| `lift-plan` | `{ mode?: "full"\|"split", days: { fullA, fullB, upperA, lowerA, upperB, lowerB, safeA, safeB }, custom: { [id]: { name } } }`; only edited days are stored; no `mode` means not picked yet |
| Plan row | as now, plus `prep: true` on prep-block rows |
| `lift-sessions` / `lift-active` | as now, plus `short: true` |

## Review Focus

1. Upgrading on a day with a lift already checked, or a workout in progress: nothing vanishes and it still counts (Task 2).
2. The phone locks or iOS closes the app mid-interval: the timer reopens at the right phase, and one abandoned hours ago is never logged by itself (Task 4).
3. A session removed by Undo on a planned day: the item comes back open and its ping is pending again (Task 3).
4. A session after midnight, or an app left open overnight: the session keeps the day it started, and the ankle question asks about the right day (Tasks 4 and 6).
5. He edited only an upper day before v42, which stored all four days: the untouched lower days still swap to normal leg work (Task 5).

---

### Task 1: Keep tests off the real server

**Files:** Modify `.claude/skills/phone-preview/preview.py` (`ERROR_CAPTURE`)

- [ ] **Step 1:** Confirm the problem from the code path only (`remindersOn()` → `syncPings` → `signInAnonymously`); don't run those three scripts first.
- [ ] **Step 2:** In `ERROR_CAPTURE`, wrap `window.fetch` before any app script runs: a URL whose host ends in `.supabase.co` rejects with `TypeError("blocked in tests")` and is counted in `window.__blockedCalls`; every other URL passes through.
- [ ] **Step 3:** Add to `tests/ui/pings.js`: after a reload with reminders on and a 2.5 s wait, `app().__blockedCalls > 0` (the sync was tried and stopped).
- [ ] **Step 4:** Run `ui.py --both pings growth upgrade-v38 scale backup restore online-search`. Expected: all pass.

### Task 2: Counting sessions and the planned day

**Files:**
- Create: `train-core.js`, `tests/train-core.test.html`, `tests/ui/upgrade-v41.js`
- Modify: `coach-core.js` (`loopItems`, `injuryItems`), `food-core.js` (`dayType`), `food-data.js` (two tips), `coach.js`, `index.html`, `sw.js`, `version.js`, `reminders.js` (status text)

**Interfaces — produces:**
- `trainedKinds(dateStr, data) -> [kind]`, distinct, in the order game, lift, play, conditioning, pt. `data = { checkins, workouts, runs, sessions }`. Game: `date|game` done. Lift: `date|lift` done or a workout that day. Conditioning: a session, or a run (`type === "run"`) with `durationSeconds >= 600`.
- `weekSessions(dateStr, data) -> { count, word: "Full week"|"Good week"|"", days: [{ date, kinds }] }`
- `suggestKinds({ dateStr, data, gameDates, injured }) -> [kind]`, suggested first, `gameDates` being this week's scheduled games.
- `loop.sessionsFrom` in `loadLoop()`; from that date `loopItems` pushes `{ id: "train", title: "Train today", kind: "train", time }` and keeps `post-lift` 50 minutes later. `TRAIN_TIMES` by weekday: 17:45 Monday to Friday, 10:30 Saturday and Sunday.
- `loadTraining() -> data` and `dayTypeFor(dateStr, items)` in `coach.js`; the second returns `"lift"` for a rest day on which something was logged.

- [ ] **Step 1:** Write `train-core.test.html`:
  - game + lift on one day → 2; two conditioning on one day → 1; a run of 599 s → none, 600 s → conditioning; a 40-minute walk → none
  - a skipped game or lift → none; a workout and a checked Lift the same day → 1
  - counts 0, 1, 2, 3, 5 → `""`, `""`, `"Good week"`, `"Full week"`, `"Full week"`; Sunday belongs to the week before Monday
  - suggestion, no training yet: one game → lift; after the lift → conditioning; two games → lift; no games → lift, then conditioning, then lift
  - a kind already done today is never first; every kind is always in the list
  - injured → only lift, pt and conditioning
  - `itemsForDate`: a planned day before `sessionsFrom` has `lift` and not `train`; from it on, `train` and not `lift`, at 17:45 on a Friday and 10:30 on a Saturday; a loop without `sessionsFrom` keeps `lift`; `dayType` of a `train` day is `"lift"`
- [ ] **Step 2:** Run the logic tests, see them fail, write the code, see them pass.
- [ ] **Step 3:** Write `upgrade-v41.js` from v41 data with gaps, a planned day earlier this week, one later this week, and a `lift-plan`: every stored key unchanged; the earlier day still has its Lift; the later one has "Train today"; this week's checked games and lifts count; with today's lift already checked, today keeps its Lift item and Rate it; a workout in progress reopens with its sets.
- [ ] **Step 4:** Wire it in, bump to 42. Run `ui.py --both upgrade-v41 minimum season water-pouches injury lift-plan pings feel-checkin`, updating the assertions that expect a planned `lift`. Expected: all pass.
- [ ] **Step 5:** Ask Sean to commit.

### Task 3: The "Train today" sheet

**Files:** Create `train.js`, `tests/ui/train.js`. Modify `index.html`, `style.css`, `coach.js` (week card, `train` item, `PLAN_IDS`), `lift.js` (`startWorkout`, `finishActive`), `season.js` (hint under the training days)

**Interfaces — produces:**
- `openTrainSheet()`, `logSession(fields)`, `removeSession(id)`; `markLiftDone(dateStr, at)` taken out of `finishActive` and shared with "Already did it".
- `syncTrainItem(dateStr)`, called by `renderToday`: any session that day checks the `train` item as `{ status: "done", at, auto: true }`; none left removes an `auto` one.
- `startWorkout(dateStr, { short })`, with `newWorkout(..., short)` keeping the first 2 exercises at 2 sets.

- [ ] **Step 1:** Write `tests/ui/train.js`:
  - the button is there on an unplanned day; the item is in the top part on a planned one; both open the sheet with the suggested kind first and tagged "Suggested"
  - rows: Lift (Start · day name, 10-minute version, Already did it), Conditioning (Start · 8 rounds, Easy intervals, Brisk walk, Already did it), Play (I played, 10-minute version), Game (Add today's game, hidden once there is one)
  - "I played" saves `kind: "play"`, the week card reads "1 session this week", the water goal rises by the training-day extra, and the planned item shows done
  - 2 sessions → "2 sessions · Good week"; 3 → "3 sessions · Full week"
  - Undo removes it, the item is open again and `pingRows` has it pending
  - the 10-minute lift opens with 2 exercises × 2 sets and counts as a lift
  - yesterday's unused planned day leaves no trace today
  - `?item=train` opens the sheet; the weekly check says "One game: add a lift, and conditioning or play." or the two-game line
- [ ] **Step 2:** Run, see it fail, build it, run, see it pass in light and dark. Check a screenshot at iPhone width.
- [ ] **Step 3:** Ask Sean to commit.

### Task 4: The interval timer

**Files:** Modify `train-core.js`, `train.js`, `index.html`, `style.css`, `updates.js` (hold a reload while it runs), `backup-core.js` (exclude `coach-interval-active`), `tests/train-core.test.html`; create `tests/ui/intervals.js`

**Interfaces — produces:**
- `conditioningRounds(sessions, monday) -> 8..10`: 8 plus one for each earlier week with a conditioning session that isn't short, easy or partial.
- `intervalPhases(type, rounds) -> [{ name, sec, kind }]` for `"full"` (300, then rounds × 30/60, then 180), `"easy"` (120, 5 × 30/60, 30), `"walk"`, `"cardio"` (600 each) and `"ball"` (Ball handling 300, Form shooting 300).
- `intervalAt(phases, elapsedSec) -> { index, left, done, round }`

- [ ] **Step 1:** Logic tests: full with 8 rounds totals 1200 s; every short type totals 600 s; `intervalAt` at 0, 299, 300, 330, the last second and past the end; rounds 8 with nothing, 9 after one earlier week, still 9 with two sessions in that week, 10 at most, unchanged by this week's.
- [ ] **Step 2:** UI test, moving `start` back instead of waiting: phase name, countdown, "Round 3 of 8" and what's next; Pause freezes it across a reload; Skip moves one phase; the end shows "Done" with Save, and Save logs the date it started; a timer from 5 hours ago shows Done and logs nothing until Save; Stop offers Keep going, Discard and Count it, which saves `partial: true`; minimized, a bar reopens it.
- [ ] **Step 3:** See both fail, build, see both pass. It reuses `beep`, `unlockAudio` and `keepAwake` from `lift.js`; no beep for a phase that changed more than 2 s ago.
- [ ] **Step 4:** Ask Sean to commit.

### Task 5: Full body and the lift plan

**Files:** Modify `lift-core.js`, `lift.js`, `index.html`, `style.css`, `tests/lift-core.test.html`, `tests/ui/lift-plan.js`, `tests/ui/workout.js`

**Interfaces — produces:**
- New exercises: leg press, goblet squat, dumbbell Romanian deadlift, plank and single-leg balance (`unit: "sec"`), calf raises, small jumps, each main lift with swaps. The names of existing exercises don't change.
- `liftPlan(stored) -> { mode, days }` with all eight days. Without a mode, `lowerA/B` are today's ankle-safe days and `safeA/B` equal them; with one, unedited `lowerA/B` are normal leg work.
- `pickLiftMode(stored, mode) -> stored`: on the first pick, edited lower days are copied to `safeA/B`, and lower days equal to the old default are dropped.
- `liftOrder(plan, injury) -> [day]`: `full` → fullA, fullB; else the four days; an ankle injury → upperA, safeA, upperB, safeB in any mode.
- `liftDayFor(plan, sessions, injury) -> day`: next in the order after the latest session that is in it (`lowerA`/`safeA` and `lowerB`/`safeB` count as the same place), else the first.
- `workoutRows(plan, day, injury) -> rows`: no `prep` rows on any day but `safeA/B` while injured.

| Day | Rows |
|---|---|
| Full A | leg press 3 × 8–10, bench press 3 × 6–8, seated cable row 3 × 8–10, dumbbell Romanian deadlift 3 × 8–10, plank 3 × 30–45 s |
| Full B | goblet squat 3 × 8–10, lat pulldown 3 × 8–10, seated dumbbell shoulder press 3 × 8–10, seated leg curl 3 × 10–12, dead bug 3 × 10–12 |
| Prep, on both | small jumps 2 × 10, single-leg balance 2 × 30 s, calf raises 2 × 12–15; no rest timer |
| Lower A, normal | leg press 3 × 8–10, Romanian deadlift 3 × 8–10, leg extension 3 × 10–12, seated leg curl 3 × 10–12, calf raises 3 × 12–15, machine crunch 3 × 12–15 |
| Lower B, normal | goblet squat 3 × 10–12, seated leg curl 3 × 10–12, leg extension 2 × 12–15, hip abduction 2 × 12–15, hip adduction 2 × 12–15, calf raises 3 × 12–15, dead bug 3 × 10–12 |

- [ ] **Step 1:** Logic tests: the table above; every swap id exists; nothing picked → today's days exactly; a stored plan with an edited upper day and untouched lowers → normal lowers after "split"; an edited lower day is kept and copied to `safeA`; a second pick doesn't copy again; each order and its wrap, including switching mode mid-history; prep dropped for an ankle and for a wrist; seconds read "30, 40 sec"; a custom exercise survives `liftPlan`.
- [ ] **Step 2:** UI tests: the card shows until he picks, not while injured; "Switch to full body" → Lifts says Full A, and Full B after one workout; "Keep Upper/Lower" → normal legs; Edit plan shows the active days and can switch mode; "Add my own" adds a named prep exercise that can be logged; Reset keeps the mode; history and deleted workouts work as before; an old Lower A workout still shows its name.
- [ ] **Step 3:** See them fail, build, see them pass with `ui.py --both lift-plan workout rest-timer train injury`.
- [ ] **Step 4:** Ask Sean to commit.

### Task 6: The ankle and Injury mode

**Files:** Modify `train-core.js`, `train.js`, `injury.js`, `coach-core.js` (note on the `train` item), `coach.js`, `index.html`, `style.css`, `tests/train-core.test.html`, `tests/ui/injury.js`; create `tests/ui/ankle.js`

**Interfaces — produces:**
- `ankleAsk({ todayStr, ankle, kindsOn, injuries, sessionsFrom, up }) -> { date, when: "now"|"morning" } | null`. A day with game, play or conditioning asks "now"; the next day asks "morning" once he's up, unless that day has its own question.
- `ankleStopped(ankle, injuries) -> boolean`: 6 days in a row, fine both times, since `from` and since the last ankle injury ended. Once reached it stays stopped.
- `ankleAdvice(ankle, todayStr) -> "sore"|"swollen"|null`, from the newest answer in the last 7 days.

- [ ] **Step 1:** Logic tests: lift or PT only → no question; the first day before `sessionsFrom` → none; morning not asked two days later; 5 fine days → still asks, 6 → stops; a sore morning resets; an unanswered day neither counts nor resets; turning it back on asks again; none during an ankle injury, still asks during a wrist one, asks again after an ankle one ends.
- [ ] **Step 2:** UI tests: the question is below the minimum; Fine closes it; A bit sore shows "Make the next one easier." there and in the Train sheet; Swollen or painful shows "Rest it and check with your PT" and a link that opens the injury form with "ankle" filled in; every button in the sheet still works; Undo brings the question back; the Injury card says it stopped and "Ask again" restarts it. With an ankle injury the sheet has only Lift, PT exercises and Easy cardio, Lift starts the ankle-safe day with no prep, and all three count toward the week; with a wrist injury his plan stays, without prep and with "Work around your wrist".
- [ ] **Step 3:** See them fail, build, see them pass in light and dark.
- [ ] **Step 4:** Ask Sean to commit.

### Task 7: Review and ship

- [ ] **Step 1:** Full sweep: logic tests, both halves of `half.py`, then `backup` and `swipe-close` on their own. Then `shift.py` 10, 11 and 15 days ahead (first game, the day after, the January 10 weekly check).
- [ ] **Step 2:** One fresh Opus review of the whole branch. Fix what matters, rerun what it touched.
- [ ] **Step 3:** Update `README.md`, `docs/current-state.md` and both progress logs. Ask Sean to commit.
- [ ] **Step 4:** Ask Sean, then push and merge to `main`. Confirm with `live.py` that the live files match.
- [ ] **Step 5:** Give Sean the phone checklist: "Updated to v42"; the button and the week count; a 10-minute session; the timer with the phone locked once; the full-body card; the ankle question that evening and the next morning; a 5:45 PM ping on a planned day.
