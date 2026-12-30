# Feedback batch 2, step 5: meals out and special weeks (v43) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sean can count meals out against a target in one tap, pick easier meals, and mark a holiday or trip so the app stops judging that week.

**Architecture:** `meals-core.js` holds the pure rules for counting meals out, confirming a week and the target. Special-week rules go in `loop-core.js`, next to the week logic they change. `meals.js` and `special.js` hold storage and UI. The weekly check gains three rows through `weeklyCheckRows`.

**Tech Stack:** Plain HTML/CSS/JS, no build, no Node. No server changes.

**Spec:** `docs/superpowers/specs/2026-12-26-feedback-batch-2-design.md`: "Shared rules", "Step 5", "Order and verification", "Left to the builder" only.

## Decisions for Sean

The spec leaves these open. Each is what gets built unless you change it.

**Meals out**

1. **"Ate out" is a tile in the + sheet**, with Undo. The count, "Change target" and any "Ate out" taps still to fill in sit under More on Today. Today's taps also show in the Food tab's log.
2. **"Add what you ate" works later too.** Fill in Tuesday's tap on Thursday and the food lands on Tuesday. It counts as a meal out whatever food you pick. If you delete that food, the tap comes back.
3. **No double counting.** If you tap "Ate out" at lunch and then log a restaurant lunch the normal way, it fills that tap.
4. **The weekly check asks about the week that is ending**, and "Fix it" lets you type the right number. A meal you add after answering, like Sunday dinner, still counts.
5. **The offer of 5** comes in the weekly check. "Stay at 6" means it waits for two more confirmed weeks. You can set any target from 0 to 21 yourself; it applies from this week, and finished weeks keep the target they had.
6. **Calorie guide:** a past day this week with a tap you never filled in counts as at least your plan for that day, so the rest of the week doesn't look roomier than it is.

**Easier choices**

7. **"My Chipotle bowl" is the bowl alone** (730 kcal, 48 g protein). Your saved "My Chipotle order", with chips and queso (1,520 kcal), stays in My foods.
8. **Go-tos are restaurant orders.** You save one from the food tray with "Save as go-to", or tap the star on a saved meal. They come first in the food sheet for lunch and dinner. On Today's lunch and dinner items they come right under your planned meal, because the planned one isn't a meal out.
9. **The Wednesday item** is in Today's plan every Wednesday except in a special week. It pings only if you turn on the Meals switch.

**Special weeks**

10. **You set one under More on Today ("Holiday or trip?") or in the weekly check.** You pick the dates, a reason, and "No scale with me". You can edit it, end it early or remove it. While one is on, the week card says so.
11. **Paused on special days:** all meal and food-log pings, the Wednesday item, and the offers to add or drop something from your minimum. Games, planned training, "I'm up" and the weekly check still ping.
12. **"No scale with me"** moves the weigh-in under More and stops its ping. If you do weigh in, it still saves.
13. **A Zyn step you already picked** for a coming week is taken back if you mark that week special, and the app says so. January 4 at 6 a day is your starting step, so it always stays.
14. **A special week with 5 or more days shown up still adds to your run.** With fewer, it's skipped.

## Global Constraints

- **Ask Sean before every `git commit`, push, merge and deploy.** After an approved commit, update `docs/progress-log-detailed.md`.
- Target 6, then 5. Over is shown plainly ("7 of 6"), never in red. The 4.5 savings baseline stays.
- **History is never rewritten. No data is not zero.** Nothing is ever locked. Weeks run Monday to Sunday.
- **Wording:** warm, short, factual. Never "failed", "slip", "broke your streak" or "missed".
- New localStorage keys use the `coach-` prefix.
- `CACHE_NAME` and `APP_VERSION` move to **43 in Task 1 only**. New files go in `sw.js` `ASSETS` and `index.html`.
- Existing files are CRLF: use the Edit tool or `sub()`, never `sed -i`. Plain scripts share one global scope: grep a new top-level name first.
- **Logic tests:** `PYTHONIOENCODING=utf-8 python tests/run.py`. **UI:** `python .superpowers/sdd/par.py <names>` (light and dark), in the background, one sweep at a time.

## Shapes

| Where | Shape |
|---|---|
| `coach-meals-start` | date v43 first ran |
| `coach-ate-out` | `[{ id, date, at, filled? }]`; `filled` is the `mealKey` of the food that replaced it |
| `coach-meals-target` | `[{ from, target }]`, `from` a Monday, sorted; none before a date means 6 |
| `coach-meals-weeks` | `{ [monday]: { count, seen, at } }`; `seen` is the live count when he answered |
| `coach-go-tos` | `[mealId]`, at most 3; not stored yet means `["meal-chipotle-bowl"]` |
| `coach-special` | `[{ start, end, reason, noScale }]`, sorted by `start`, never overlapping |
| Food log entry / tray item | as now, plus `out: true` when it came from a go-to |

## Review Focus

1. A filled tap whose food is deleted or undone: it counts once throughout, and reads as open again (Tasks 1 and 2).
2. He confirms on Sunday afternoon and eats out that night: the week's count goes up by one, and so does the offer's math (Task 3).
3. A special period that covers parts of two weeks, or New Year: both weeks are skipped, days outside it still ping (Task 5).
4. He marks the week of January 4 special: the taper still starts at 6 and isn't asked to restart (Task 5).
5. The + sheet, food sheet or weekly check left open past midnight or into Monday: taps get the day they were made, and answers go to the week named on the row (Tasks 2 and 3).

---

### Task 1: Counting meals out

**Files:**
- Create: `meals-core.js`, `tests/meals-core.test.html`, `tests/ui/upgrade-v42.js`
- Modify: `savings-core.js` (`isMealOutEntry`, `foodDaySavings`, `savingsFor`), `food-core.js` (`dailyGuide`), `food.js` (its callers, `renderCheckin`), `savings.js` (`savingsData`), `coach.js` (keys, seeding `coach-meals-start`), `index.html`, `sw.js`, `version.js`

**Interfaces — produces:**
- `isMealOutEntry(entry, byId, mealsById)` is also true when `entry.out`, unless the entry is an energy drink or coffee.
- `openTaps(taps, log) -> [tap]`: taps with no `filled`, or whose `filled` key has no entry left in the log.
- `mealsOutOn(dates, { log, taps, byId, mealsById }) -> number`: the size of one set holding the `mealKey` of every meal-out entry, the `filled` key of every filled tap and the `id` of every open one.
- `matchTap(taps, log, { date, at }) -> tap | null`: the nearest open tap that date that is the same meal by `mealForTime`, or within 2 hours.
- `savingsFor` reads `data.taps` (default `[]`); an open tap costs `mealsOut.price`, a filled group costs its stored price or the default.
- `dailyGuide(settings, log, dateStr, openDates = new Set())`: a past day in `openDates` uses `max(logged kcal, plannedFor(d))`.
- In `meals.js` (Task 2) and used here through `typeof` guards: `mealsData()`, `openTapDates() -> Set`.

- [ ] **Step 1:** Logic tests in `meals-core.test.html`, `savings-core.test.html` and `food-core.test.html`:
  - two chain items in one tray → 1; the same two logged alone → 2; plus one tap → 3; a Dunkin' latte → 0
  - a filled tap whose food is a USDA item → 1; that food deleted → still 1, and the tap is open again
  - `matchTap`: tap 12:40, meal 13:30 → match; tap 12:40, meal 19:00 → null; another date → null; a filled tap → null
  - savings: a closed day with an open tap costs $13.50 more than without; an open day with a tap changes nothing; a filled tap with a price of $20 costs $20, once
  - `dailyGuide`: a past day with 600 kcal and an open tap uses the plan; with more than the plan, what was logged
- [ ] **Step 2:** Run the logic tests, see them fail, write the code, see them pass.
- [ ] **Step 3:** Write `upgrade-v42.js` from v42 data (gaps, a `lift-plan`, sessions, taper steps, logged Chipotle meals, a closed day): every stored key unchanged; `coach-meals-start` is today; the savings total is the same as before; the target is 6; a past Wednesday has no new item.
- [ ] **Step 4:** `renderCheckin` passes `proposeMaintenance` only the closed days not in `openTapDates()`. Bump to 43. Run `par.py upgrade-v42 savings meal-price food-checkin +logic`. Expected: all pass.
- [ ] **Step 5:** Ask Sean to commit.

### Task 2: "Ate out", the count and filling it in

**Files:** Create `meals.js`, `tests/ui/ate-out.js`. Modify `quickadd.js`, `food.js` (`openFoodSheet`, `logTray`, `logFood`, `renderTray`, `renderFoodLog`, `openEditEntry`), `coach.js` (`renderToday` calls `renderMealsOut`), `index.html`, `style.css`, `sw.js`

**Interfaces — produces:**
- `logAteOut()`, `renderMealsOut(dateStr)`, `ateOutRow(tap)`, `mealsData() -> { log, taps, byId, mealsById }`.
- `openFoodSheet({ ..., tap })`: its own tray, keyed `ate-out:<id>`; "Ate at" starts at the tap's time, entries get the tap's date and slot `"extra"`, and "Paid" always shows. Logging sets `tap.filled` to the group.
- `logTray` and `logFood` call `matchTap` for a meal-out log without a tap and fill the match.

- [ ] **Step 1:** Write `tests/ui/ate-out.js`:
  - one tap on the tile → toast "Ate out, counted", "Meals out: 1 of 6" under More, calories unchanged; Undo → "0 of 6"
  - "Add what you ate" on a tap from two days ago → the entry has that date, the count stays, the row goes; deleting the entry brings the row back
  - tray Undo after filling brings the row back
  - a tap, then a Chipotle lunch through Find food → still 1
  - 7 taps → "7 of 6", computed color equal to the "3 of 6" one
  - "Change target" → 5 → "1 of 5"; a finished week keeps 6
  - a tap made after midnight in a sheet opened before it gets the new date
- [ ] **Step 2:** Run, see it fail, build it, run with `tray meal-sections meal-price energy-coffee redesign` added, see it pass. Check a screenshot at iPhone width.
- [ ] **Step 3:** Ask Sean to commit.

### Task 3: Confirming the week and the offer of 5

**Files:** Modify `meals-core.js`, `loop-core.js` (`weeklyCheckRows`), `season.js`, `coach.js` (`loadLoop`), `tests/meals-core.test.html`, `tests/loop-core.test.html`, `tests/ui/season.js`

**Interfaces — produces:**
- `mealsTargetOn(steps, dateStr) -> number`; `setMealsTarget(steps, monday, target) -> steps`, which replaces a step on the same Monday and keeps "stay" as a step.
- `mealsWeekCount(week, live) -> number`: `max(0, count + live - seen)`; without a `week`, `live`.
- `mealsOffer({ steps, weeks, liveOn, special, monday }) -> boolean`: the target before `monday` is above 5, and the two newest weeks before `monday` that aren't special are both confirmed, at or under 6, and not before the latest step's `from`.
- `loadLoop().mealsOut = { from, steps, weeks, liveOn }` and `.special`. New rows, after `zyn`: `meals-out` (about the week before `monday`; none if that week is special or ended before `coach-meals-start`) and `meals-target` (when `mealsOffer`).

- [ ] **Step 1:** Logic tests: 6 and 6 confirmed → offer; 6 and 7 → none; 6 confirmed and one unanswered → none; 6, special, 5 → offer; "Stay at 6" → none until two more; target already 5 → none; confirmed at 6 with a meal added after → 7, no offer; a corrected count of 4 with one meal added after → 5; a target change this week leaves last week's.
- [ ] **Step 2:** UI tests: on Sunday the row reads "Meals out this week: 4. Right?", on Monday "Meals out last week: 4. Right?"; "Yes" confirms; "Fix it" takes a number, and Today shows it; closing the sheet without answering confirms nothing; "Two weeks in a row at 6 or under. Try 5?" with "Try 5" and "Stay at 6"; after "Try 5" the coming week reads "0 of 5".
- [ ] **Step 3:** See them fail, build, see them pass with `par.py season ate-out taper +logic`.
- [ ] **Step 4:** Ask Sean to commit.

### Task 4: Go-tos, the shake and Wednesday

**Files:** Modify `food-data.js` (seed meal `meal-chipotle-bowl`), `food.js` (`renderMealPanel`, `renderSearch`, `renderMine`, `renderTray`, picks carry `out`), `meals.js`, `coach-core.js` (`LOOP_CHANGES`, `loopItems`), `coach.js` (`PLAN_IDS`), `style.css`, `tests/coach-core.test.html`; create `tests/ui/go-tos.js`

**Interfaces — produces:**
- `goTos() -> [meal]`, `toggleGoTo(mealId)`, `saveTrayAsGoTo(name)`. Tray items that are saved meals are saved as their foods, with add-ons; ones with no library food get a new one holding their numbers.
- `goToPick(meal)`: `mealPick(meal)` with `out: true` and its own tray key, so it never merges with the same meal picked as a normal one.
- `loop.mealsFrom`; from that date a Wednesday has `{ id: "no-cook", time: "18:00", kind: "food", title: "Grab 2 no-cook meals for Thursday and Friday", note: "Rotisserie chicken, Greek yogurt, a deli wrap." }`, in `PLAN_IDS`.
- Breakfast's title is "Shake before the energy drink" from the loop's start.

- [ ] **Step 1:** Logic tests: the shake title on all 7 weekdays; the Wednesday item from `mealsFrom` on, not the Wednesday before, and not on a special day; `pingPlan` leaves it out unless `meals` is on.
- [ ] **Step 2:** UI tests: the lunch panel shows "My Chipotle bowl · 730 kcal · 48 g P" and one tap logs it, checks lunch off and counts 1 meal out; the food sheet for dinner lists go-tos first with nothing typed, and breakfast doesn't; a tray of a USDA food and a takeout pick → "Save as go-to" → a named go-to with the same calories, and logging it counts as one meal out; a fourth is refused with "Three go-tos at most. Take one off first."; starring "Eggs, shake, yogurt" leaves an old log of it uncounted; the Wednesday item checks off with one tap.
- [ ] **Step 3:** See them fail, build, see them pass with `par.py go-tos food-flow snacks-search tray pings feel-checkin +logic`, updating assertions that look for "Protein shake" as the checklist title.
- [ ] **Step 4:** Ask Sean to commit.

### Task 5: Special weeks

**Files:** Create `special.js`, `tests/ui/special.js`. Modify `loop-core.js`, `taper-core.js`, `coach.js`, `season.js`, `reminders.js`, `quickadd.js`, `meals.js`, `index.html`, `style.css`, `sw.js`, `tests/loop-core.test.html`, `tests/taper-core.test.html`

**Interfaces — produces:**
- `specialOn(list, dateStr) -> special | null`; `weekIsSpecial(list, monday) -> boolean`, any day in it.
- `saveSpecial(list, next, replacing) -> { list } | { error }`: refuses an end before the start, more than 60 days, or an overlap. `endSpecial(list, special, todayStr) -> list`: ends yesterday, or is removed if it started today or later.
- `shownUpStats(checkins, weightDates, todayStr, special = [])`: a special week under 5 days neither ends nor adds to a run.
- `pingPlan({ ..., special = [] })`: on special days no `meal` or `food` item pings, grown ones included; on no-scale days no `weigh` ping, and the evening one reads "One tap and today counts."
- `growthOffer({ ..., special = () => false })`: none on a special day; it looks at the last 14 days that aren't special and needs all 14 since `loopStart`.
- `dropTaperStep(steps, special, todayStr) -> steps`: without steps whose Monday is after today and whose week is special, never the first one.
- `coveredDates()` in `coach.js`: weight dates plus no-scale days, used wherever `isShownUp`, `shownUpStats` or `pingPlan` takes `weightDates`.
- `specialForm({ value, onSave })`, used by the Today sheet and the weekly check's `special` row ("Anything special this week? A holiday or a trip?"), prefilled Monday to Sunday.

- [ ] **Step 1:** Logic tests: every rule above; plus Dec 30 to Jan 3 makes both weeks special only if both hold a day of it (Dec 28 week yes, Jan 4 week no); Jan 2 to 5 makes both; runs of 5+, special with 2, 5+ → 2 weeks; special with 6 → 3; the taper row is absent for a special week and there for the next; a special week of January 4 keeps the first step; a picked step down on January 11 is dropped.
- [ ] **Step 2:** UI tests: set one from Today → the week card reads "Special week: Trip, until Jan 3", the count reads "Meals out: 3 · special week", sessions show only the number; "I'm up" alone completes a no-scale day and the weigh-in is under More; + doesn't suggest weighing in; a weigh-in still saves; edit, end early and remove each update Today; setting it in the weekly check removes the Zyn row and tells him if a step was taken back; overlap and backwards dates show a message; at 9 of 6 "Busy week? Mark it special." opens the form with that week's dates, at 8 of 6 it isn't there.
- [ ] **Step 3:** See them fail, build, see them pass with `par.py special minimum season taper growth pings train ate-out +logic`.
- [ ] **Step 4:** Ask Sean to commit.

### Task 6: Review and ship

- [ ] **Step 1:** `par.py all +logic`, then `shift.py` 5, 6, 8 and 12 days ahead (Sunday, the taper's Monday, a Wednesday, the January 10 weekly check).
- [ ] **Step 2:** One fresh Opus review of the whole branch. Fix what matters, rerun what it touched.
- [ ] **Step 3:** Update `README.md`, `docs/current-state.md` and both progress logs. Ask Sean to commit.
- [ ] **Step 4:** Ask Sean, then push and merge to `main`. Confirm with `live.py` that the live files match.
- [ ] **Step 5:** Give Sean the phone checklist: "Updated to v43"; tap "Ate out" and fill it in; log the Chipotle bowl from lunch; the shake's new name; the Wednesday item; mark a special week and take it off; the meals-out question in Sunday's weekly check.
