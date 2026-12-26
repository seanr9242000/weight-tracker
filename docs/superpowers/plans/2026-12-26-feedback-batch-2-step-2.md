# Feedback batch 2, step 2: Zyn taper and honest savings (v40) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The taper restarts on 2027-01-04 at 6 a day and only moves when Sean chooses, and every Zyn figure uses confirmed days only.

**Architecture:** A new DOM-free `taper-core.js` holds the rules: which step applies, what he can change to, which days are tracked, best week, nicotine-free days, and the wording that depends on them. `coach.js` seeds storage and renders the Habits card, the bars and the "Yesterday" line; `season.js` gets one more weekly-check row; `savings-core.js` counts only the days it is given.

**Tech Stack:** Plain HTML/CSS/JS, no build, no Node. Supabase is unchanged.

**Spec:** `docs/superpowers/specs/2026-12-26-feedback-batch-2-design.md`: "Why", "Shared rules", "Step 2", "Order and verification" only.

## Decisions for Sean

The spec leaves these open. Each is what gets built unless you change it.

1. **"Change step" also starts on a Monday**, like the weekly check: one step down or one step up, from the coming Monday (or today, if it's Monday). Until then the card shows "4 a day from Mon, Jan 11" and you can change your mind.
2. **Today can't be confirmed until tomorrow.** Otherwise a zero confirmed at 9 AM would hide a pouch at noon. The bars show today plus the 7 days before it; those 7 can be tapped.
3. **Days waiting for you say so.** A past day shows "Confirm 4" if pouches were logged, or "Add" if none were. It has no bar and counts nowhere until you tap it.
4. **A logged pouch ends the nicotine-free run even before that day is confirmed.** Blank days still do nothing either way. When your step isn't 0, that tile shows "–".
5. **Until January 4 there's no limit**, just a count and "Taper starts Mon, Jan 4 at 6 a day". Past days in the bars keep their old labels.
6. **The Plan card lists the five steps without dates for the ones ahead**, since you decide when to move.
7. **Before you check off brushing** the item says "Brush teeth. First pouch 30 min later". After, it says "First pouch after 8:10 AM". At 0 it says "Brush teeth. Gum if you want it". The evening item doesn't change.
8. **The doctor line replaces the "Worth a call" card**, so it's always there but only one line. 1-800-QUIT-NOW is tappable.
9. **The savings note** shows in Savings and above the Habits stats until you tap "Got it", and only if some days really stopped counting.

## Global Constraints

- **Ask Sean before every `git commit`, push and merge.** After an approved commit, update `docs/progress-log-detailed.md`.
- **Wording:** warm, short, factual. Never "failed", "slip", "broke your streak" or "missed" in anything this step adds or touches.
- **History is never rewritten. No data is not zero.** Weeks run Monday to Sunday (`weekDates`).
- `coach-taper-start` is never changed once set. Nothing returns him to the start of the taper.
- New keys use the `coach-` prefix so backup covers them.
- `CACHE_NAME` and `APP_VERSION` move to **40 in Task 1 only**. `taper-core.js` goes in `sw.js` `ASSETS` and in `index.html` after `loop-core.js`.
- Existing files are CRLF: use the Edit tool or `sub()`, never `sed -i`. Plain scripts share one global scope: grep a new top-level name first. `coach.js` renders once before `food.js`, `season.js` and `savings.js` load.
- **Logic tests:** `PYTHONIOENCODING=utf-8 python tests/run.py`. **UI:** `python .superpowers/sdd/ui.py --both <names>`. **Shifted clock:** `python .superpowers/sdd/shift.py N [names]`. From 2026-12-26, January 4 is day +9 and January 11 is +16.

## Storage

| Key | Shape |
|---|---|
| `coach-taper-steps` | `[{ from, allowance, firstPouch }]`, sorted by `from`; `firstPouch` is minutes after brushing, `"lunch"` or `null` |
| `coach-pouch-totals` | `{ [date]: number }`, confirmed totals |
| `coach-tracked-from` | the day v40 first ran; from then on only confirmed days are tracked |
| `coach-zyn-note` | `"1"` once the savings note is dismissed |

Seeding, on load, each only when its key is absent: `coach-tracked-from` = today; `coach-taper-start` = `2027-01-04`; `coach-taper-steps` = `[{ from: "2027-01-04", ...TAPER_STEPS[0] }]`, but **only if today is on or before 2027-01-04**. Later than that the key stays absent and the app asks.

## Review Focus

1. **A day logged but never confirmed.** It counts nowhere, though its pouch still ends a nicotine-free run. Pinned in Task 1.
2. **Restoring a v39 backup onto v40, before and after January 4.** No steps in it: seeds before, asks after, and logs stay intact. Pinned in Task 5.
3. **Opening "This week" midweek.** The Zyn row is locked, so days already lived keep their number. Pinned in Task 3.
4. **Changing his mind before Monday**, including back to "stay". No leftover or duplicate step. Pinned in Task 1.
5. **Typing yesterday's number while the once-a-minute refresh runs.** The field keeps focus and text. Pinned in Task 4.

---

### Task 1: The rules (`taper-core.js`), v40

**Files:** Create `taper-core.js`, `tests/taper-core.test.html` (head copied from `tests/loop-core.test.html`; loads coach-core, food-core, loop-core, taper-core). Modify `index.html`, `sw.js`, `version.js`, `coach-core.js` and its test (remove `quitDate`, `nicotineFreeStreak` and their tests; `taperStepFor` stays for old dates).

**Produces:**
- `TAPER_PLAN_START = "2027-01-04"`, `TAPER_BEST_SEED = 3`, `TAPER_STEPS = [{ allowance: 6, firstPouch: 30 }, { allowance: 4, firstPouch: 60 }, { allowance: 3, firstPouch: "lunch" }, { allowance: 2, firstPouch: "lunch" }, { allowance: 0, firstPouch: null }]`
- `taperStepOn(steps, date) -> step | null`: the latest `from` on or before `date`
- `taperLabelOn(steps, oldStart, date) -> number | null`: allowance; dates before `TAPER_PLAN_START` use `taperStepFor(oldStart, date)`
- `taperChoice(steps, monday) -> { from: monday, current, value, options } | null`: `current` is the allowance on the Sunday before, `value` the one on that Monday, `options` = down, stay, up (allowances, only those that exist). `null` if no step applied on that Sunday.
- `nextTaperChoice(steps, today) -> same`: this Monday if today is a Monday and that isn't `null`, else the next one
- `setTaperStep(steps, monday, allowance) -> steps`: replaces any step at `monday`; adds none if it equals the step before it
- `trackedPouches(logged, totals, trackedFrom, today) -> { [date]: n }`: totals win; before `trackedFrom` logged days with 1+ count; today and later never
- `bestZynWeek(tracked, today) -> average | null`: lowest average of a finished Monday–Sunday week with all 7 tracked
- `bestZyn(tracked, today) -> number`: the lower of that and `TAPER_BEST_SEED`
- `nicotineFreeDays(steps, tracked, logged, today) -> number | null`: `null` unless today's allowance is 0. Counts from the `from` of the current unbroken run of 0 steps. Tracked zero +1; tracked or logged pouch ends it (a confirmed total beats the log); otherwise skip. A pouch today makes it 0.
- `brushTitle(step, brushedAt | null) -> string`, `taperDayLine(used, step, tomorrowStep) -> string`, `firstPouchText(step) -> string`

- [ ] **Step 1: Write the failing tests**

```js
const S6 = { from: "2027-01-04", allowance: 6, firstPouch: 30 };
const S4 = { from: "2027-01-11", allowance: 4, firstPouch: 60 };
eq("before the plan", taperStepOn([S6], "2027-01-03"), null);
eq("latest on or before", [taperStepOn([S6, S4], "2027-01-10").allowance, taperStepOn([S6, S4], "2027-01-11").allowance], [6, 4]);
eq("old plan labels old dates", taperLabelOn([S6], "2026-10-12", "2026-10-13"), 6);
eq("old plan stops at the new one", [taperLabelOn([S6], "2026-10-12", "2027-01-03"), taperLabelOn([S6], "2026-10-12", "2027-01-04")], [0, 6]);
eq("late start: no label in between", taperLabelOn([{ ...S4, from: "2027-01-08" }], "2026-10-12", "2027-01-06"), null);

eq("week 1: nothing to choose", taperChoice([S6], "2027-01-04"), null);
eq("week 2", taperChoice([S6], "2027-01-11"), { from: "2027-01-11", current: 6, value: 6, options: [4, 6] });
eq("one up after a step down", taperChoice([S6, S4], "2027-01-18").options, [3, 4, 6]);
eq("at zero", taperChoice([{ ...S6, allowance: 0, firstPouch: null }], "2027-01-11").options, [0, 2]);
eq("no answer means stay", taperStepOn([S6], "2027-03-01").allowance, 6);
eq("choose down", setTaperStep([S6], "2027-01-11", 4), [S6, S4]);
eq("change of mind leaves nothing", setTaperStep([S6, S4], "2027-01-11", 6), [S6]);
eq("same answer twice", setTaperStep([S6, S4], "2027-01-11", 4), [S6, S4]);
eq("Wed: next Monday", nextTaperChoice([S6], "2027-01-06").from, "2027-01-11");
eq("Mon: today", nextTaperChoice([S6, S4], "2027-01-11"), { from: "2027-01-11", current: 6, value: 4, options: [4, 6] });
eq("first Monday: the next one", nextTaperChoice([S6], "2027-01-04").from, "2027-01-11");
eq("before the start: nothing", nextTaperChoice([S6], "2026-12-30"), null);

const logged = { "2027-01-01": 4, "2027-01-05": 5, "2027-01-08": 2 };
const tracked = trackedPouches(logged, { "2027-01-06": 0, "2027-01-02": 7 }, "2027-01-04", "2027-01-08");
eq("tracked", tracked, { "2027-01-01": 4, "2027-01-02": 7, "2027-01-06": 0 });
eq("totals beat the log", trackedPouches({ "2027-01-05": 5 }, { "2027-01-05": 6 }, "2027-01-04", "2027-01-08")["2027-01-05"], 6);

const week = (mon, ns) => Object.fromEntries(ns.map((n, i) => [shiftDate(mon, i), n]));
eq("best week", bestZynWeek({ ...week("2027-01-04", [6, 6, 6, 5, 5, 7, 7]), ...week("2027-01-11", [2, 2, 2, 2, 2, 2, 9]) }, "2027-01-18"), 3);
eq("six days isn't a week", bestZynWeek(week("2027-01-04", [1, 1, 1, 1, 1, 1]), "2027-01-18"), null);
eq("this week isn't over", bestZynWeek(week("2027-01-04", [1, 1, 1, 1, 1, 1, 1]), "2027-01-10"), null);
eq("best starts at 3", [bestZyn({}, "2027-01-18"), bestZyn(week("2027-01-04", [2, 2, 2, 2, 2, 2, 2]), "2027-01-18")], [3, 2]);

const Z = [S6, { from: "2027-02-01", allowance: 0, firstPouch: null }];
const free = (t, l = {}) => nicotineFreeDays(Z, t, l, "2027-02-05");
eq("not at zero yet", nicotineFreeDays([S6], {}, {}, "2027-02-05"), null);
eq("confirmed zeros add up, a blank does nothing", free({ "2027-01-31": 0, "2027-02-01": 0, "2027-02-03": 0, "2027-02-04": 0 }), 3);
eq("a pouch ends the run", free({ "2027-02-01": 0, "2027-02-02": 1, "2027-02-03": 0 }), 1);
eq("an unconfirmed pouch does too", free({ "2027-02-01": 0, "2027-02-03": 0 }, { "2027-02-02": 1 }), 1);
eq("fixed to zero beats the log", free({ "2027-02-02": 0 }, { "2027-02-02": 1 }), 1);
eq("a pouch today", free({ "2027-02-04": 0 }, { "2027-02-05": 1 }), 0);

const at810 = new Date(2027, 0, 5, 7, 40).getTime();
eq("brush: before", brushTitle(S6, null), "Brush teeth. First pouch 30 min later");
eq("brush: after", brushTitle(S6, at810), "Brush teeth. First pouch after 8:10 AM");
eq("brush: lunch", brushTitle({ allowance: 3, firstPouch: "lunch" }, at810), "Brush teeth. First pouch after lunch");
eq("brush: zero", brushTitle(Z[1], at810), "Brush teeth. Gum if you want it");
eq("under", taperDayLine(4, S6, S6), "2 left today");
eq("at", taperDayLine(6, S6, S6), "That's today's 6.");
eq("over", taperDayLine(7, S6, S6), "7 today. The plan is still 6 tomorrow.");
eq("over, stepping tomorrow", taperDayLine(7, S6, S4), "7 today. The plan is 4 tomorrow.");
eq("zero: none", taperDayLine(0, Z[1], Z[1]), "None today.");
eq("zero: one", taperDayLine(1, Z[1], Z[1]), "1 today. Back to zero tomorrow.");
```

- [ ] **Step 2:** Run the logic tests. Expected: `taper-core.test.html` fails, everything else passes.
- [ ] **Step 3:** Write `taper-core.js` to the signatures above; bump to 40 and add the file to `sw.js` and `index.html`.
- [ ] **Step 4:** Run again. Expected: all pages pass, static checks 4/4.
- [ ] **Step 5:** Commit (with approval): "Taper core: steps he chooses, tracked days, best week; v40"

### Task 2: Honest savings (`savings-core.js`, `savings.js`)

**Files:** Modify both, `coach.js` (seeds, `trackedNow()`, `zynNote()`), `tests/savings-core.test.html`, `tests/ui/savings.js`.

**Consumes:** `trackedPouches`. **Produces:** `trackedNow() -> map` for today, read from storage; `zynNote() -> element | null`. `zynSavings(range, taperStart, pouches, settings)` keeps its signature, but `pouches` now holds tracked days only, a date not in it is skipped, and the result gains `started: boolean` (the taper start is on or before `range.to`).

- [ ] **Step 1: Failing tests**

```js
const gaps = zynSavings({ from: null, to: "2026-11-06" }, "2026-11-02", { "2026-11-02": 6, "2026-11-04": 0 }, null);
eq("untracked days are left out", [gaps.days, gaps.baseline, gaps.avoided, gaps.started], [2, 16, 10, true]);
eq("line: started, nothing tracked", savingsLines(savingsFor({ from: null, to: "2026-11-08" }, base({ taperStart: "2026-11-02" }), null), null).zyn, "No confirmed days yet");
```
The existing "range start trims Zyn" test passes `{ "2026-11-03": 0 }` now, still expecting 8.
UI (`savings.js`): with `coach-taper-start` 10 days back, `coach-tracked-from` today and 4 pouches logged 5 days ago, All time shows Zyn as 4 avoided; the note reads "Days you didn't track no longer count as zero."; "Got it" hides it and it stays hidden after a reload; with every day tracked it never shows.

- [ ] **Step 2:** Run; the new ones fail.
- [ ] **Step 3:** Implement. `savingsData().pouches = trackedNow()`. `savingsNote` starts "Zyn counts the days you confirmed since your taper started." `zynNote()` returns null when dismissed or when every day from the taper start to the day before `coach-tracked-from` is tracked; `renderBreakdown` adds it under the Zyn row, `renderHabits` above the stats.
- [ ] **Step 4:** Logic tests and `ui.py --both savings energy-coffee meal-price` pass.
- [ ] **Step 5:** Commit (with approval): "Savings count tracked Zyn days only"

### Task 3: Stepping down (Habits card, weekly check, morning item)

**Files:** Modify `coach.js` (`renderHabits`, `renderTaperPlan`, `logPouch`, `scheduleFor`, `loadLoop`), `index.html`, `style.css`, `food.js` (pouch ring and drawer), `loop-core.js` (`weeklyCheckRows`), `season.js`; tests `tests/loop-core.test.html`, `tests/ui/season.js`, `tests/ui/redesign.js`. Create `tests/ui/taper.js`.

**Consumes:** Task 1. **Produces:** `loop.taper` (the steps, from `loadLoop()`); a weekly row `{ key: "zyn", type: "zyn", date: monday, value, options, current, confirmed }` after `train`, only when `taperChoice` isn't null; `saveTaperStep(monday, allowance)` in `coach.js`, which saves and re-renders Habits and Today.

- [ ] **Step 1: Failing tests**

Logic (`loop-core`; the page now also loads `taper-core.js`):
```js
const zynRow = (monday, taper, weeks = {}) => weeklyCheckRows(loop({ taper, weeks }), monday, monday).find((r) => r.type === "zyn");
eq("no taper, no row", zynRow("2027-01-11", undefined), undefined);
eq("week 1: no row", zynRow("2027-01-04", [S6]), undefined);
eq("week 2 row", zynRow("2027-01-11", [S6]), { key: "zyn", type: "zyn", date: "2027-01-11", value: 6, confirmed: false, options: [4, 6], current: 6 });
```
UI (`taper.js`, steps seeded relative to today so it passes on any date):
- card headline "Taper: 6 a day · best so far 3 a day"; with a full tracked week of 2s, "best so far 2 a day"
- before the start: "Taper starts Mon, Jan 4 at 6 a day · best so far 3 a day", counter without a limit, ring sub "no limit yet", no "Change step"
- 7 pouches at 6: "7 today. The plan is still 6 tomorrow."; 1 at 0: "1 today. Back to zero tomorrow."; toast at 0 reads "Pouch logged · 1 today"
- "Change step" opens chips "Step down to 4", "Stay at 6"; choosing 4 saves a step from the next Monday and the card shows "4 a day from " + that date; choosing "Stay at 6" removes it
- `#taper-restart-btn` and `#doctor-note` are gone, `coach-taper-start` is unchanged after every action, and the card has a `tel:18007848669` link
- steps absent and the clock at 2027-01-06 (stub `todayLocalDateString`): Today and Habits both ask "Which number are you on now?"; tapping 4 saves `[{ from: "2027-01-06", allowance: 4, firstPouch: 60 }]` and the question goes away
- brush item: title before; after checking it off, "First pouch after" + check-in time + 30 min; undo restores it; a date before the plan keeps the old title
UI (`season.js`): on the week of 2027-01-11 the row asks "Step down to 4 or stay at 6?"; Done without a tap leaves the steps unchanged; "Step down to 4" saves the step and shows ✓; with a Monday already past, its chips are disabled and there's no OK.

- [ ] **Step 2:** Run; they fail.
- [ ] **Step 3:** Implement. `scheduleFor` retitles `brush-am` when `taperStepOn` finds a step for that date, using that day's `brush-am` check-in time. Row questions: "Step down to 4 or stay at 6?", at 0 "Stay at 0?"; the option above current is labelled "Go back up to 6". The plan list shows one row per `TAPER_STEPS`: "6 a day", `firstPouchText`, and the date it began if it has. Drawer: "Taper: 6 a day." instead of week and mg, "Over today" instead of "Over limit". Doctor line: "A doctor or pharmacist can go over other options, and 1-800-QUIT-NOW is free."
- [ ] **Step 4:** Logic tests and `ui.py --both taper season redesign minimum water-pouches timestamps pings` pass. Look at the Habits and weekly-check screenshots in both modes.
- [ ] **Step 5:** Commit (with approval): "Taper steps he chooses: weekly check, Change step, first pouch time"

### Task 4: Confirming a day (Today line, bars, stats)

**Files:** Modify `coach.js`, `index.html` (`#zyn-ask` in `#min-card`), `style.css`; tests `tests/ui/taper.js`, `tests/ui/minimum.js`.

**Produces:** `savePouchTotal(date, n | null)` (null deletes, for Undo); `pouchTotalForm(date, value, onSaved) -> form` (whole numbers 0–99; anything else keeps the form open).

- [ ] **Step 1: Failing tests** (UI, `taper.js`)
- before "I'm up": no line. After, with 4 logged yesterday: "Yesterday: 4 pouches. Right?" with "Yes" and "Fix it". With 1: "1 pouch". With none: "0 pouches"
- Yes saves 4, the line goes, the toast's Undo brings it back; "Fix it", 6, Save stores 6; blank, -1, 2.5 and 100 don't save
- already confirmed: no line. The line never changes whether the day counts
- `renderToday` isn't run by the minute timer while the number field has focus (the timer's `closest` check covers `#zyn-ask`)
- bars: 8 rows, last one "Today" and not a button; a tracked day "4/6" with a bar; logged but unconfirmed "Confirm 4" and no bar; nothing logged "Add"; tapping and saving 0 shows "0/6" and updates pouches avoided and Saved
- at step 0: "Nicotine-free days" rises by one when yesterday is confirmed as 0; otherwise the tile is "–"
- Personal bests has a fourth tile, "Lowest Zyn week", "3 a day" by default (`minimum.js` updated to match)
- [ ] **Step 2:** Run; they fail.
- [ ] **Step 3:** Implement. The "Which number" question comes before the "Yesterday" line when both are due.
- [ ] **Step 4:** Logic tests and `ui.py --both taper minimum growth redesign savings` pass. Check the screenshots.
- [ ] **Step 5:** Commit (with approval): "Confirm yesterday's pouches; bars and stats use confirmed days"

### Task 5: Upgrade, dates, review, ship

- [ ] **Step 1:** Create `tests/ui/upgrade-v39.js`: v39 data with an old taper and gaps. Logs, totals shown up and `coach-taper-start` don't change; steps are seeded at 2027-01-04 when today is on or before it, otherwise the question shows; a second open changes nothing; restoring a v39 backup onto v40 does the same with every log intact. `upgrade-v38` still passes.
- [ ] **Step 2:** Full sweep in light and dark, in halves, with `backup` and `swipe-close` in their own call. Then `shift.py` at +8, +9, +10 and +16 for all scripts except those two.
- [ ] **Step 3:** Search everything touched for the banned words. Update `README.md` (Progress, Today, weekly check, file list).
- [ ] **Step 4:** One fresh Opus review of the whole branch against the spec and this plan. Fix what matters, re-run what it touches.
- [ ] **Step 5:** Update the three docs. Ask, then commit, push and merge to `main`. Confirm the live `version.js`, `sw.js` and `taper-core.js` match.
- [ ] **Step 6:** Sean's phone check:
  1. Backup & updates shows version 40.
  2. Progress > Habits says the taper starts Mon, Jan 4 at 6 a day, best so far 3.
  3. After "I'm up", Today asks about yesterday. Tap Yes, then Undo, then fix it to another number.
  4. Tap an older day in the bars and set it.
  5. Savings: Zyn is lower than before, and the note says why.
  6. From January 4: brush, check it off, and see the time of the first pouch.
  7. Sunday, January 10: the weekly check asks about 4 or 6.
