# Feedback batch 2, step 1: minimum-first Today and the season (v39) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Today opens with two items (`wake`, `weigh`) and any game or lift, counts days shown up instead of an 80% streak, keeps nudging gently through a month away, and gets its games from an editable season.

**Architecture:** A new DOM-free `loop-core.js` holds the new rules (shown-up days, season, weekly answers, growth offers, visits, ping plan). `itemsForDate` in `coach-core.js` takes an optional `loop` argument: without it, or for a date before `loop.start`, it returns exactly what it does today. `coach.js` seeds storage and renders the new Today; a new `season.js` owns the weekly check sheet and the Season card on Train; `reminders.js` turns the pure ping plan into rows for the existing `sync_ping_queue`.

**Tech Stack:** Plain HTML/CSS/JS, no build, no Node. Supabase is unchanged.

**Spec:** `docs/superpowers/specs/2026-12-26-feedback-batch-2-design.md`: "Why", "Shared rules", "Step 1", "Order and verification" only.

## Decisions for Sean

The spec leaves these open. Each is what gets built unless you change it.

1. **Every ping repeats at most once.** The spec sets one repeat for the minimum. Today everything else repeats for an hour, which reads as nagging. Games, pre-game prep and water ping once.
2. **Pings with no switch in the spec:** items you add with Edit day, PT exercises and injury rechecks still ping, because you asked for them. Waist goes with Habits, Close food log with Meals.
3. **The savings, sleep and injury chips move into "More for today"** with the rings. The top of Today is only the minimum, today's plan and your week.
4. **No Skip button on "I'm up".** Weigh in keeps one (no scale while traveling). Skipping it stops the pings, but the day then needs a weight entry to count.
5. **The Missed tag and red "Why?" go away on every item**, not only the ones in More. Skip stays.
6. **Closing the weekly check clears its card.** Rows you didn't tap stay unconfirmed and use their defaults. You can reopen it from Train any time.
7. **Moving a game with Edit day moves its prep and snacks too.** Removing it gives you the normal dinner back. Edit day also gets "+ Game" and "+ Lift".
8. **Changing the season never changes past days.** The old season is kept for dates before the change.
9. **While injured, a game day gets the normal evening** (dinner and evening snack) instead of renamed game snacks.
10. **After 28 days away the pings stop**, as in the spec: days 10, 14, 21, 28, then nothing.

## Global Constraints

- **Ask Sean before every `git commit`, push and deploy.** After an approved commit, update `docs/progress-log-detailed.md`.
- **Wording, everywhere:** warm, short, factual. Never "failed", "slip", "broke your streak" or "missed" in anything this step adds or touches. No lectures.
- **History is never rewritten.** New schedule rules apply from `coach-loop-start`. Earlier dates keep the old weekly template.
- Weeks run Monday to Sunday (`weekDates` in `food-core.js`).
- New localStorage keys use the `coach-` prefix so backup covers them. **No data is not zero.**
- `CACHE_NAME` and `APP_VERSION` move to **39 in Task 1 only**. `loop-core.js` (Task 1) and `season.js` (Task 4) must be added to `sw.js` `ASSETS` and to `index.html`.
- **No migration.** `sync_ping_queue` already takes any date range; `stop_at = due + 20 min` gives exactly one repeat, because repeats go out every 15 minutes while `stop_at > now()`.
- Existing files are CRLF: use the Edit tool, never `sed -i`.
- Plain scripts share one global scope: `grep -n "\bNAME\b" *.js` before adding any top-level name.
- `coach.js` renders once before `food.js`, `injury.js`, `season.js` and `savings.js` load, so guard their functions with `typeof`.
- **Logic tests:** `PYTHONIOENCODING=utf-8 python tests/run.py`. **UI tests:** `python .claude/skills/phone-preview/preview.py --interact tests/ui/<name>.js`, again with `--dark`. `backup.js` and `swipe-close.js` need `--budget 120000`. Run scripts in parallel, about four at a time.

## Storage

| Key | Shape |
|---|---|
| `coach-loop-start` | `"YYYY-MM-DD"`, set the first time v39 runs |
| `coach-season` | `{ start, weeks, gameDays, playoffsUntil }`; `playoffsUntil` is `null` (not asked), `false` (no) or a date. Optional `from`: first date it applies |
| `coach-season-past` | `[{ ...season, until }]` |
| `coach-weeks` | `{ [monday]: { games: {date: bool}, tipoffs: {date: "HH:MM"}, train: [date], confirmed: {rowKey: ms} } }` |
| `coach-growth` | `{ items: [{ id, added }], lastOffer: date or null }`, ids `breakfast`, `lunch`, `water-first`, `close-food-log` |
| `coach-visits` | `{ last: date, welcome: date or null }` |
| `coach-ping-groups` | `{ meals, water, habits, sleep }`, all `false` by default |
| `ui-more-open` | the date More was opened on |

## Review Focus

1. **Restoring a v38 backup onto v39.** It has no `coach-loop-start`, so it must be seeded again on the next load, with all check-ins intact. Pinned in Task 7.
2. **The app left open past midnight.** The minimum resets, More closes, the greeting ends. Pinned in Task 3.
3. **A late tip-off.** 10:15 PM puts the post-game snack past midnight, which would sort to the top of the morning. It clamps to 23:59. Pinned in Task 2.
4. **Undoing "I'm up" after the day counted.** Counts drop by one, and finishing again doesn't replay the celebration. Pinned in Task 3.
5. **Changing the season or a tip-off midseason.** Past games keep their day and time. Pinned in Task 1.

---

## Pre-flight

- [ ] On branch `batch2-step1`, cut from `batch1-stepD` at `3bfd3ab`. Working tree clean apart from this plan.
- [ ] Baseline recorded 2026-12-26: logic tests all pass (static 4, backup 38, coach 112, food 198, injury 60, lift 71, savings 58). All 26 UI scripts pass in light mode (`backup` and `swipe-close` need `--budget 120000`).

### Task 1: Shown-up days, season and weekly answers (`loop-core.js`), v39

**Files:** Create `loop-core.js`, `tests/loop-core.test.html` (copy the head of `tests/coach-core.test.html`; load coach-core, food-core, loop-core). Modify `index.html` (script after `food-core.js`), `sw.js`, `version.js`.

**Produces:**
- `MINIMUM_IDS = ["wake", "weigh"]`, `SEASON_SEED = { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null }`, `DEFAULT_TIPOFF = "19:00"`
- `isShownUp(checkins, weightDates: Set, dateStr) -> bool`
- `shownUpStats(checkins, weightDates, todayStr) -> { total, thisWeek, best, run }`. `best` covers weeks before this one (0 if none). `run` is the longest run of weeks with 5+, including the current week only once it has 5.
- `loop = { start, season, pastSeasons, weeks }`, the object passed around from here on
- `lastRegularGame(season) -> date`; the regular season runs through the Sunday of its last week, counting `weeks` from the Monday of `start`'s week
- `seasonState(season, todayStr) -> "regular" | "ask-playoffs" | "playoffs" | "over"`. "ask-playoffs" runs from the day after the last regular game through 14 days after it, while `playoffsUntil` is `null`.
- `isSeasonDate(loop, dateStr) -> bool` (inside a season window, any weekday) and `isGameDay(loop, dateStr, override) -> bool`. An override that removed `game` wins, then one that added `game`, then `weeks[...].games[date]`, then the season's `gameDays`.
- `tipoffFor(loop, dateStr, override) -> "HH:MM"`: the override's moved or added time, then that date's tip-off, then the latest earlier one in `weeks`, then `DEFAULT_TIPOFF`
- `replaceSeason(season, pastSeasons, next, todayStr) -> { season, pastSeasons }`. If the old season started before today, it is kept with `until` = yesterday and `next` gets `from` = today.
- `weeklyCheckRows(loop, monday, todayStr) -> [{ key, type, date?, value, confirmed }]`, in this order: `thursday` (only for a Thursday inside a season window that isn't a regular game day), `tipoff:<date>` per game, `train`, `playoffs`, `next-season`
- `setWeekAnswer(weeks, monday, patch, key, at) -> weeks` (new object; merges `games` and `tipoffs`, replaces `train`, sets `confirmed[key]`)

- [ ] **Step 1: Write the failing tests**

```js
const done = { status: "done", at: 1 };
const up = (...ds) => Object.fromEntries(ds.flatMap((d) => [[`${d}|wake`, done], [`${d}|weigh`, done]]));
const none = new Set();
eq("both done counts", isShownUp(up("2026-12-21"), none, "2026-12-21"), true);
eq("wake + any weight entry counts", isShownUp({ "2026-12-21|wake": done }, new Set(["2026-12-21"]), "2026-12-21"), true);
eq("weight alone doesn't", isShownUp({}, new Set(["2026-12-21"]), "2026-12-21"), false);
eq("skipped weigh doesn't", isShownUp({ "2026-12-21|wake": done, "2026-12-21|weigh": { status: "skipped" } }, none, "2026-12-21"), false);
const days = (mon, n) => Array.from({ length: n }, (_, i) => shiftDate(mon, i));
const hist = up(...days("2026-11-30", 5), ...days("2026-12-07", 6), ...days("2026-12-21", 4));
eq("stats", shownUpStats(hist, none, "2026-12-24"), { total: 15, thisWeek: 4, best: 6, run: 2 });
eq("current week joins the run at 5", shownUpStats(up(...days("2026-12-14", 5), ...days("2026-12-21", 5)), none, "2026-12-26").run, 2);
eq("no history", shownUpStats({}, none, "2026-12-24"), { total: 0, thisWeek: 0, best: 0, run: 0 });

const S = SEASON_SEED;
const loop = (over) => ({ start: "2026-12-28", season: S, pastSeasons: [], weeks: {}, ...over });
eq("last regular game", lastRegularGame(S), "2027-02-23");
eq("first game", isGameDay(loop(), "2027-01-05"), true);
eq("week before: none", isGameDay(loop(), "2026-12-29"), false);
eq("Mon and Thu: none", ["2027-01-04", "2027-01-07"].map((d) => isGameDay(loop(), d)), [false, false]);
eq("after the season: none", isGameDay(loop(), "2027-03-02"), false);
eq("playoffs keep Tuesdays", ["2027-03-02", "2027-03-09", "2027-03-16"].map((d) => isGameDay(loop({ season: { ...S, playoffsUntil: "2027-03-09" } }), d)), [true, true, false]);
eq("states", ["2027-01-01", "2027-02-23", "2027-02-24", "2027-03-09", "2027-03-10"].map((d) => seasonState(S, d)), ["regular", "regular", "ask-playoffs", "ask-playoffs", "over"]);
eq("said no", seasonState({ ...S, playoffsUntil: false }, "2027-02-24"), "over");

const wk = { "2027-01-04": { games: { "2027-01-07": true }, tipoffs: { "2027-01-05": "20:15" }, train: [], confirmed: {} } };
eq("added Thursday", isGameDay(loop({ weeks: wk }), "2027-01-07"), true);
eq("tip-off: set, then carried on, 7 PM before", ["2027-01-05", "2027-01-12"].map((d) => tipoffFor(loop({ weeks: wk }), d)).concat(tipoffFor(loop(), "2027-01-05")), ["20:15", "20:15", "19:00"]);
eq("Edit day removes a game", isGameDay(loop(), "2027-01-05", { removed: ["game"], moved: {}, added: [] }), false);

const swap = replaceSeason(S, [], { start: "2027-01-06", weeks: 7, gameDays: [3], playoffsUntil: null }, "2027-01-20");
const after = loop({ season: swap.season, pastSeasons: swap.pastSeasons });
eq("past games stay put", ["2027-01-12", "2027-01-13", "2027-01-19", "2027-01-20", "2027-01-26"].map((d) => isGameDay(after, d)), [true, false, true, true, false]);

const keys = (mon, now, l) => weeklyCheckRows(l || loop(), mon, now).map((r) => r.key);
eq("before the season", keys("2026-12-28", "2026-12-27"), ["train"]);
eq("season week", keys("2027-01-04", "2027-01-03"), ["thursday", "tipoff:2027-01-05", "train"]);
eq("after the last game", keys("2027-03-01", "2027-02-28"), ["train", "playoffs"]);
eq("season over", keys("2027-03-15", "2027-03-14"), ["train", "next-season"]);
eq("defaults are unconfirmed", weeklyCheckRows(loop(), "2027-01-04", "2027-01-03").map((r) => [r.value, r.confirmed]), [[false, false], ["19:00", false], [[], false]]);
```

- [ ] **Step 2:** Run the logic tests. Expected: `loop-core.test.html` errors with "isShownUp is not defined".
- [ ] **Step 3:** Implement `loop-core.js`; add it to `ASSETS` and `index.html`; bump both versions to 39.
- [ ] **Step 4:** Run the logic tests. Expected: every page passes, static 4/4.
- [ ] **Step 5:** Ask Sean, then commit: `Loop core: shown-up days, season and weekly answers; v39`.

### Task 2: The schedule from loop start, and injury cleanup

**Files:** Modify `coach-core.js` (`injuryItems`, `itemsForDate`), `lift.js:150-152`, `food.js` (the two `PAIN_WARNING` uses). Test: `tests/coach-core.test.html`, `tests/injury.test.html` (both now also load food-core and loop-core).

**Consumes:** `isGameDay`, `tipoffFor` and the `loop` shape from Task 1.

**Produces:**
- `itemsForDate(dateStr, overrides, injuries, loop)`; `loop` is optional
- `settleAnkle(injury) -> injury`: when `start === "2026-10-21"` and `until > "2026-12-19"`, returns it with `until: "2026-12-19"`; otherwise returns it unchanged
- `isAnkle(part) -> bool`, `injuryLiftNote(part, short) -> string` (ankle: `INJURY_LIFT_NOTE`, or `INJURY_LIFT_AVOID` when `short`; others: `Work around your ${part}. Stick to what your doctor or PT has cleared.`), `painWarning(part) -> string` (ankle: `PAIN_WARNING`; others: `Ease off and mention it to your doctor or PT.`)

**Rules from loop start:**
- Base day: that weekday's template without its game and lift items (`game`, `pregame-prep`, `pregame-snack`, `postgame`, `lift`, `post-lift`).
- Mon, Tue and Thu gain `dinner`, `post-dinner` and `snack-eve`, copied from `liftDay`. Dinner is 18:45 on Mon (like Fri) and 19:15 on Tue and Thu (like Wed).
- `wake` is titled "I'm up", `weigh` "Weigh in before you brush", `plan-week` "Weekly check" with kind `check`.
- Game day (`isGameDay`, and no active injury): add the four `GAME_DAY` evening items around tip-off: snack −90 min, prep −30, post-game +120, clamped to 00:00–23:59. If tip-off is 17:00 or later, drop `dinner`, `post-dinner` and `snack-eve`. The game's note becomes "Tip-off changed? Move it with Edit day."
- Train day (in that week's `train`): add `lift` and `post-lift` (+50 min). Times: Mon and Fri 17:15, Tue to Thu 17:45, Sat and Sun 10:30.
- An override can move `wake` and `weigh` but not remove them. An added item whose id is already on the day isn't added twice.
- Injury: no added Monday lift. Ankle walk titles only for an ankle. Before loop start, `injuryItems` keeps its Monday lift and its game-snack renames.

- [ ] **Step 1: Write the failing tests**

```js
const L = { start: "2026-12-28", season: SEASON_SEED, pastSeasons: [], weeks: { "2027-01-04": { games: {}, tipoffs: {}, train: ["2027-01-06"], confirmed: {} } } };
const at = (d, ov, inj, l) => itemsForDate(d, ov || {}, inj, l || L);
const ids = (...a) => at(...a).map((i) => i.id);
const time = (d, id, ov, l) => (at(d, ov, null, l).find((i) => i.id === id) || {}).time;
for (let i = 1; i <= 7; i++) { const d = shiftDate("2026-12-28", -i); eq(`old schedule kept ${d}`, at(d), itemsForDate(d, {})); }
eq("Mon: no game, dinner back", ["game", "lift", "pregame-snack", "dinner", "snack-eve"].map((x) => ids("2027-01-04").includes(x)), [false, false, false, true, true]);
eq("Wed and Fri: no fixed lift", ["2026-12-30", "2027-01-01"].map((d) => ids(d).includes("lift")), [false, false]);
eq("Sat keeps its treat meal, no lift", ["treat-meal", "lift"].map((x) => ids("2027-01-02").includes(x)), [true, false]);
eq("planned lift", [time("2027-01-06", "lift"), time("2027-01-06", "post-lift")], ["17:45", "18:35"]);
eq("game evening as before", ["pregame-snack", "pregame-prep", "game", "postgame"].map((x) => time("2027-01-05", x)), ["17:30", "18:30", "19:00", "21:00"]);
eq("no dinner on a game night", ids("2027-01-05").includes("dinner"), false);
const mv = (t) => ({ "2027-01-05": { removed: [], moved: { game: t }, added: [] } });
eq("moving the game moves the rest", ["pregame-snack", "postgame"].map((x) => time("2027-01-05", x, mv("20:00"))), ["18:30", "22:00"]);
eq("late tip-off stays on the day", time("2027-01-05", "postgame", mv("22:15")), "23:59");
eq("midday game keeps dinner", ids("2027-01-05", mv("11:00")).includes("dinner"), true);
const rm = { "2027-01-05": { removed: ["game", "wake"], moved: {}, added: [] } };
eq("game removed: normal evening, wake stays", ["game", "dinner", "wake"].map((x) => ids("2027-01-05", rm).includes(x)), [false, true, true]);
const hurt = (part) => ({ part, start: "2027-01-01", until: "2027-02-01", note: "", pt: [] });
eq("injured: no Monday lift, no game", [ids("2027-01-04", {}, hurt("ankle")).includes("lift"), ids("2027-01-05", {}, hurt("ankle")).includes("game")], [false, false]);
eq("wrist lift note", at("2027-01-06", {}, hurt("wrist")).find((i) => i.id === "lift").note, "Work around your wrist. Stick to what your doctor or PT has cleared.");
eq("wrist keeps the normal walk", at("2027-01-06", {}, hurt("wrist")).find((i) => i.id === "post-lunch").title, "After lunch: water + short walk");
const old = { part: "ankle", start: "2026-10-21", until: "2027-01-04", note: "n", pt: [] };
eq("ankle settled", settleAnkle(old), { ...old, until: "2026-12-19" });
eq("already over: untouched", settleAnkle({ ...old, until: "2026-12-07" }).until, "2026-12-07");
eq("another injury: untouched", settleAnkle({ ...old, start: "2026-12-22" }).until, "2027-01-04");
eq("none", settleAnkle(null), null);
```

- [ ] **Step 2:** Run. Expected: the new checks fail and every existing one passes.
- [ ] **Step 3:** Implement. In `lift.js` the workout note shows for lower days with an ankle, and for every day with any other part.
- [ ] **Step 4:** Run. Expected: all pass, with no edits to the existing `itemsForDate` tests.
- [ ] **Step 5:** Ask Sean, then commit: `Schedule from loop start: season games, planned lifts, normal evenings; injury cleanup`.

### Task 3: Minimum-first Today, you vs. you

**Files:** Modify `coach.js`, `index.html`, `style.css`, `loop-core.js` (`visit`), `coach-core.js` (delete `dayCompletion` and `completionStreak` with their tests), `.claude/skills/phone-preview/preview.py` (`item()` searches `.checklist li`). Create `tests/ui/minimum.js`. Update `redesign.js`, `water-reminders.js`, `feel-checkin.js`, `injury.js`, `timestamps.js` and `workout.js` in `tests/ui/` where they expect old titles, the score or fixed games. Seed `coach-loop-start`, `coach-season` and `coach-weeks` there instead of branching on the weekday.

**Produces:**
- `visit(prev, todayStr, lastActive) -> { last, welcome }`: `welcome = todayStr` when 3 or more days have passed since `prev.last` (or since `lastActive`, the latest logged date, when there is no `prev`); an existing `welcome` equal to today is kept; `null` with no history at all
- `loadLoop() -> loop`, `weightDates() -> Set`, `minimumItems(items) -> item[]` (Task 6 adds growth items to it)
- DOM ids: `min-card`, `min-list`, `min-line`, `plan-card`, `plan-list`, `week-line`, `total-line`, `more-toggle`, `more-body`, and the existing `checklist` inside `more-body`

**Layout, top to bottom:** restore card and workout bar (as now); `min-card`; `plan-card` (`game`, `lift`, `injury-recheck`, and the weekly check from Task 4; hidden when empty); a week card with `week-line` and `total-line`; `more-toggle` ("More for today" with a count on the right); `more-body` (rings, chips, Edit day, `checklist`); then Reminders, Backup and Injury.

**Copy:**
- `min-line`: "Good to see you. Just today's two." on a welcome day until both are done; then "That's today's minimum. Anything else is extra."; otherwise empty
- `week-line`: "This week: 5 of 7 · best 6"; without "· best" when it's 0
- `total-line`: "23 days shown up"; "1 day shown up"; at 0, "Today can be day one."
- Count: "14 more" = open items in `checklist`, not counting water checks; at 0, "All done"

- [ ] **Step 1:** Add to `tests/loop-core.test.html`:

```js
eq("3 days away: welcome", visit({ last: "2026-12-20", welcome: null }, "2026-12-23"), { last: "2026-12-23", welcome: "2026-12-23" });
eq("2 days: none", visit({ last: "2026-12-21", welcome: null }, "2026-12-23").welcome, null);
eq("lasts the day", visit({ last: "2026-12-23", welcome: "2026-12-23" }, "2026-12-23").welcome, "2026-12-23");
eq("gone tomorrow", visit({ last: "2026-12-23", welcome: "2026-12-23" }, "2026-12-24").welcome, null);
eq("first run uses the last log", visit(null, "2026-12-26", "2026-11-20").welcome, "2026-12-26");
eq("new install", visit(null, "2026-12-26", null).welcome, null);
```

- [ ] **Step 2:** Write `tests/ui/minimum.js`, using one seed with the season's `gameDays` set to today's weekday and a `start` of today. Checks:
  - `#min-list` holds exactly "I'm up" and "Weigh in before you brush"; `#plan-list` holds "League game"; `#more-body` is hidden and `#more-toggle` shows the open count.
  - No `.missed` or `.missed-tag` anywhere, and the page text has no "streak" or "Missed".
  - Tapping "I'm up" checks it with one tap. Saving 200 in the weigh form completes the day, `min-line` shows the done copy, and `ui-celebrated` holds `minimum` for today.
  - Unchecking "I'm up" lowers `total-line` by one. Checking it again adds no second confetti canvas.
  - Opening More stays open after a reload with the same storage, and is closed when `ui-more-open` is yesterday.
  - Midnight: set `coach-visits.last`, `coach-visits.welcome` and `ui-more-open` to yesterday, call `renderToday()`, and expect no greeting and More closed.
  - `?item=lunch` opens More and the lunch panel.
  - Edit day shows time fields in all three lists, with no Remove on the two minimum items. "+ Lift" adds a lift to `#plan-list`. "+ Game" on a day without one does the same.
  - Progress → Habits shows "Best week", "Longest run" and "Days shown up", with and without a taper.
- [ ] **Step 3:** Run both. Expected: failures on `visit` and the new ids.
- [ ] **Step 4:** Implement. At the top of `coach.js`, before the first render: if `coach-loop-start` is unset, run `settleAnkle` on the stored injury, then set it to today. Seed `coach-season` when it's `null`. `scheduleFor` passes `loadLoop()`. The celebration uses `claimCelebration(dateStr, "minimum")` and `celebrate("That's today's minimum 🙌", cssVar("--train"))`. The once-a-minute refresh must skip while typing in any `.checklist`, not only `#checklist`. Remove the now-unused score and progress styles.
- [ ] **Step 5:** Run the logic tests and the changed UI scripts, light and dark. Look at each screenshot at 390 px.
- [ ] **Step 6:** Ask Sean, then commit: `Today opens with the minimum: two items, this week vs. best week, the rest under More`.

### Task 4: Weekly check and the Season card

**Files:** Create `season.js`, `tests/ui/season.js`. Modify `index.html` (`weekly-sheet` markup, `season-card` on Train above Lifts, script after `injury.js`), `sw.js`, `style.css`, `coach.js`, `lift.js` (`nextLiftLine` fallback becomes "No lift planned yet. Pick days in the weekly check.").

**Consumes:** `weeklyCheckRows`, `setWeekAnswer`, `replaceSeason`, `seasonState`, `lastRegularGame`; `attachSwipeClose` from `ui.js`.

**Produces:** `openWeeklyCheck(monday)`, `closeWeeklyCheck()`, `renderSeason()`, `weeklyCheckFor(todayStr) -> { monday, sunday } | null` (Sunday: the week starting tomorrow; Monday: this week; `null` on other days, or once that Sunday's `plan-week` has a check-in)

**Behavior:**
- "Weekly check" shows in `plan-list` all of Sunday, and on Monday until it's closed. It's always keyed to Sunday's `plan-week` check-in. Tapping it, its ping, or "This week" on the Season card opens the sheet.
- Every row shows its default already selected plus an "OK" button. Tapping OK or changing the row confirms it, and OK becomes "✓". Closing (button, swipe or scrim) marks `plan-week` done and confirms nothing.
- Rows: "Game this Thursday?" No / Yes (Yes adds a tip-off row); "Tuesday tip-off" with a time field; "Which days will you train?" with seven day chips; "Made the playoffs?" No / Yes (Yes sets `playoffsUntil` to 14 days after `lastRegularGame`, 2027-03-09 for this season, in an editable date field); "Is there a next session?" with a start date, a number of weeks and Save (through `replaceSeason`, same `gameDays`).
- Season card: "Tuesdays · Jan 5 – Feb 23", an Edit form (start, weeks 1–30, day chips, playoffs until) and a "This week" button. Saving with no start, no days or weeks out of range keeps the form open and says "Add a start date, weeks and at least one game day."

- [ ] **Step 1:** Write `tests/ui/season.js`. The real clock decides the weekday, so call `app().openWeeklyCheck(monday)` and `app().weeklyCheckFor(date)` with fixed dates. Checks:
  - For Monday 2027-01-04: three rows, none confirmed; closing leaves `coach-weeks` without a `confirmed` entry.
  - Yes on Thursday saves `games["2027-01-07"] = true`, and a second tip-off row appears.
  - A tip-off of 20:15 saves, and `scheduleFor("2027-01-05")` puts the game at 20:15.
  - The Wednesday chip puts a lift on `scheduleFor("2027-01-06")`.
  - `weeklyCheckFor`: Sunday 2027-01-03 and Monday 2027-01-04 both give Monday 2027-01-04; Tuesday gives `null`; Monday gives `null` once `2027-01-03|plan-week` is done.
  - Editing the season to Wednesdays updates the summary and `scheduleFor("2027-01-13")`; an empty form shows the message.
- [ ] **Step 2:** Run. Expected: "openWeeklyCheck is not a function".
- [ ] **Step 3:** Implement, using `field-row`, `chip` and `date-field` from the existing styles.
- [ ] **Step 4:** Run it with `lift-plan`, `workout`, `swipe-close` and `injury`, light and dark. Look at the screenshots.
- [ ] **Step 5:** Ask Sean, then commit: `Season card and weekly check replace Plan the week`.

### Task 5: Pings that outlast a month away

**Files:** Modify `loop-core.js`, `reminders.js`, `index.html` (`ping-groups` list in the Reminders card), `style.css`. Test: `tests/loop-core.test.html`; create `tests/ui/pings.js`; update `water-reminders.js`.

**Produces:**
- `pingGroup(item, growthIds) -> "core" | "meals" | "water" | "habits" | "sleep"`. Growth ids and `wake` are core. `kind` meal or food → meals; water → water; habit, and `waist` → habits; other sleep → sleep; everything else core.
- `pingPlan({ from, itemsFor, checkins, weightDates, groups, growthIds }) -> [{ day, item_id, title, body, time, windowMin, status }]`
- In `reminders.js`: `QUEUE_DAYS = 30` replaces `SYNC_DAYS`; `pingRows(from)` maps the plan to rows, keeping the 22:45 quiet-hours rule

**Rules** (day 0 is today, assuming he doesn't open the app again):
- Days 0–7: every item whose group is core or switched on. `wake` pings at wake +10, `weigh` at wake +35, the rest at their own time. `windowMin` is 20 (one repeat), or 1 for water, `game`, `pregame-prep` and optional items.
- Days 0–7 at 19:00: `{ item_id: "comeback", title: "Two taps and today counts.", body: "“I'm up” and a weigh-in. That's all.", windowMin: 1 }` when that day isn't shown up and the day before wasn't either.
- Days 10, 14, 21, 28 at wake +10: only `{ item_id: "comeback", title: "No catching up needed. Just today.", body: null, windowMin: 1 }`.
- Other days: nothing.

- [ ] **Step 1: Write the failing tests**

```js
const loopP = { start: "2026-12-28", season: SEASON_SEED, pastSeasons: [], weeks: {} };
const itemsFor = (d) => withWaterChecks(itemsForDate(d, {}, null, loopP), undefined, 100);
const off = { meals: false, water: false, habits: false, sleep: false };
const plan = (over) => pingPlan({ from: "2027-01-11", itemsFor, checkins: {}, weightDates: new Set(), groups: off, growthIds: [], ...over });
const onDay = (p, n) => p.filter((r) => r.day === shiftDate("2027-01-11", n)).map((r) => `${r.item_id}@${r.time}`);
eq("today", onDay(plan(), 0), ["wake@07:50", "weigh@08:15", "comeback@19:00"]);
eq("game day", onDay(plan(), 1), ["wake@06:50", "weigh@07:15", "pregame-prep@18:30", "game@19:00", "comeback@19:00"]);
const two = up("2027-01-10", "2027-01-11");
eq("shown up today: none tonight or tomorrow night", [0, 1, 2].map((n) => onDay(plan({ checkins: two }), n).includes("comeback@19:00")), [false, false, true]);
eq("yesterday counted: none tonight", onDay(plan({ checkins: up("2027-01-10") }), 0).includes("comeback@19:00"), false);
eq("day 7 still daily", onDay(plan(), 7).includes("wake@07:50"), true);
eq("then only 10, 14, 21, 28", [...new Set(plan().map((r) => daysBetween("2027-01-11", r.day)).filter((n) => n > 7))], [10, 14, 21, 28]);
eq("one gentle ping", plan().filter((r) => r.day === "2027-01-21").map((r) => [r.title, r.windowMin]), [["No catching up needed. Just today.", 1]]);
eq("after 2 days away the queue starts over", pingPlan({ from: "2027-01-13", itemsFor, checkins: {}, weightDates: new Set(), groups: off, growthIds: [] })[0].day, "2027-01-13");
eq("one repeat for the minimum", plan().slice(0, 2).map((r) => r.windowMin), [20, 20]);
eq("meals switch", onDay(plan({ groups: { ...off, meals: true } }), 0).includes("lunch@12:00"), true);
eq("growth item pings with meals off", onDay(plan({ growthIds: ["breakfast"] }), 0).includes("breakfast@08:05"), true);
eq("done items keep their status", plan({ checkins: two }).slice(0, 2).map((r) => r.status), ["done", "done"]);
```

- [ ] **Step 2:** Write `tests/ui/pings.js`: `pingRows(today)` spans at most 30 days; `stop_at - due_at` is 20 min for `wake`; four labeled switches show while reminders are on and are all off; turning on Meals adds a `lunch` row and survives a reload; `?item=comeback` opens Today without an error. In `water-reminders.js`, seed `coach-ping-groups` with water on.
- [ ] **Step 3:** Run both. Expected: "pingPlan is not defined".
- [ ] **Step 4:** Implement. The status line when on: "On. You'll get a nudge for the minimum, games, planned lifts and the weekly check. Each repeats once at most, and nothing goes out after 10:45 PM. Add more below." When off: "Get a nudge for the day's minimum, games and planned lifts."
- [ ] **Step 5:** Run the logic tests and `pings`, `water-reminders`, `backup`, light and dark.
- [ ] **Step 6:** Ask Sean, then commit: `Pings: minimum first, never miss twice, and a 30-day queue`.

### Task 6: Growing the minimum

**Files:** Modify `loop-core.js`, `coach.js`, `reminders.js`, `index.html` (`growth-offer` inside `min-card`), `style.css`. Test: `tests/loop-core.test.html`; create `tests/ui/growth.js`.

**Produces:**
- `GROWTH_CHOICES = [["breakfast", "Morning shake"], ["lunch", "Log lunch"], ["water-first", "First water check"], ["close-food-log", "Close the food log"]]`
- `growthItemId(id, items) -> item id | null` (`water-first` is that day's earliest water item)
- `growthOffer({ growth, loopStart, todayStr, shown: (date) => bool, done: (date, growthId) => bool }) -> null | { type: "add", shownUp, choices } | { type: "remove", id }`

**Rules:** the window is the 14 full days before today. No offer until 14 days after `loopStart`, and none within 14 days of `lastOffer`. With items added, first check for a removal: the newest was done on fewer than 7 of the 14, or fewer than 8 were shown up. Otherwise offer an add when 10 or more were shown up and choices remain. An unanswered offer stays up; any answer sets `lastOffer` to today.

**Copy:** add: "You showed up 11 of the last 14 days. Want to add one thing?" with the choices and "Not yet". Remove: "Want to keep it lighter? {choice name} can go back under More." with "Take it off" and "Keep it".

- [ ] **Step 1: Write the failing tests**

```js
const G = (o) => growthOffer({ growth: { items: [], lastOffer: null }, loopStart: "2026-12-28", todayStr: "2027-01-11", shown: () => true, done: () => true, ...o });
const firstN = (n) => (d) => daysBetween("2026-12-28", d) < n;
eq("13 days in: none", G({ todayStr: "2027-01-10" }), null);
eq("10 of 14: offer", G({ shown: firstN(10) }), { type: "add", shownUp: 10, choices: GROWTH_CHOICES.map((c) => c[0]) });
eq("9 of 14: none", G({ shown: firstN(9) }), null);
eq("asked 13 days ago: none", G({ growth: { items: [], lastOffer: "2026-12-29" } }), null);
const g1 = { items: [{ id: "lunch", added: "2026-12-28" }], lastOffer: "2026-12-28" };
eq("7 of 14 keeps it and offers another", G({ growth: g1, done: firstN(7) }).type, "add");
eq("6 of 14: offer to take it off", G({ growth: g1, done: firstN(6) }), { type: "remove", id: "lunch" });
eq("under 8 shown up: offer to take it off", G({ growth: g1, shown: firstN(7) }), { type: "remove", id: "lunch" });
eq("added ones aren't offered again", G({ growth: g1 }).choices.includes("lunch"), false);
```

- [ ] **Step 2:** Write `tests/ui/growth.js`: seed a loop start 14 days ago with 11 shown-up days. The offer shows. "Log lunch" moves lunch from `#checklist` to `#min-list` and the offer goes away. The day still counts with lunch open. "Not yet" stores today and hides the offer. With lunch added 14 days ago and never done, "Take it off" returns it to `#checklist`.
- [ ] **Step 3:** Run both. Expected: "growthOffer is not defined".
- [ ] **Step 4:** Implement. `minimumItems` appends growth items in schedule order; `pingRows` passes that day's growth item ids.
- [ ] **Step 5:** Run the logic tests, `growth`, `minimum` and `pings`, light and dark.
- [ ] **Step 6:** Ask Sean, then commit: `Offer to grow the minimum one item at a time`.

### Task 7: Upgrade test, full sweep, review, phone check

**Files:** Create `tests/ui/upgrade-v38.js`. Modify `README.md` (Today, Train, reminders), and the three docs in `docs/` that `CLAUDE.md` names.

- [ ] **Step 1:** Write `tests/ui/upgrade-v38.js`. Its seed uses v38 keys only: check-ins on 20 scattered days ending 5 weeks ago, a weight-only day, an ankle injury with `until` after today, a custom Edit day item last month, habit and food logs, reminders on. Checks:
  - `coach-loop-start` is today, the season is seeded, the injury ends 2026-12-19, and check-ins and weights are byte-for-byte unchanged.
  - `total-line` equals the seed's shown-up days, and "Good to see you. Just today's two." shows.
  - `scheduleFor` on every seeded past date equals `itemsForDate` without a loop plus water checks.
  - `applyBackup` with a v38 backup, then a reload, seeds `coach-loop-start` again and keeps the check-ins.
- [ ] **Step 2:** Run it. Fix whatever it finds.
- [ ] **Step 3:** Run all logic tests and every UI script, light and dark. Expected: all pass, apart from anything already failing in pre-flight.
- [ ] **Step 4:** Search the added lines of the diff for `missed|failed|slip|streak` in user-facing text. Expected: none.
- [ ] **Step 5:** One fresh reviewer over the whole branch, against this plan and the spec sections. Fix what's real and rerun the affected tests.
- [ ] **Step 6:** Update README. Ask Sean before committing, before pushing, and before merging to `main` (which deploys through GitHub Pages).
- [ ] **Step 7:** Sean's phone check, after the deploy:
  - The app says v39, and Today shows two items with the rest closed.
  - "I'm up" takes one tap, and finishing both celebrates once.
  - The days-shown-up total looks right.
  - The Reminders switches are off. Tomorrow's "I'm up" ping arrives 10 minutes after wake time and stops after one repeat.
  - Train shows the season, and the weekly check opens and closes easily.
- [ ] **Step 8:** After approved commits, update the detailed log, the summary log and `current-state.md` (v39 shipped, step 2 next, taper on 2027-01-04).
