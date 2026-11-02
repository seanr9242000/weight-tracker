# Feedback batch 1, step D: water reminders — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (Native execution, then one final Opus review). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the daily water goal into a rhythm of reminders: generated "Water check" items every 2 hours from an hour after wake until 8 PM, each with a push that says how much Sean should have drunk by then, a tap-to-log panel, and automatic check-off when he logs water. Ships as v38.

**Architecture:** The generation, the pace text and the auto check-off rule are pure functions in `coach-core.js` (tested in `tests/coach-core.test.html`). `scheduleFor` in `coach.js` merges the generated items into the day, so the checklist and the ping sync (`reminders.js`) read the same list. `food.js` owns the water log, so the Water check panel and the auto check-off call live there. The interval and end time are two new fields under Targets, stored inside the existing `food-settings.water` object (no new storage key, already backed up by the `food-` prefix).

**Tech Stack:** Plain HTML/CSS/JS, no build, no Node. Logic tests: `PYTHONIOENCODING=utf-8 python tests/run.py`. UI tests: `python .claude/skills/phone-preview/preview.py --interact tests/ui/<name>.js` (light, and again with `--dark`).

**Spec:** `docs/superpowers/specs/2026-10-15-feedback-batch-1-design.md`, section **"D1. Water reminders"**, plus "Data changes" and "Order and verification".

## Global Constraints

- Read `CLAUDE.md` and `.claude/skills/phone-preview/SKILL.md` first.
- **Commits:** ask Sean before every `git commit` and `git push`, with no exceptions. A push always needs his yes. Implementers don't touch the progress logs; Task 4 writes them.
- **Cache:** `sw.js` `CACHE_NAME` and `version.js` `APP_VERSION` move together to **38 in Task 1 only**. Leave them alone after that, because the whole step ships as one deploy. This step creates no new app file, so `sw.js` `ASSETS` and `index.html` script tags don't change.
- **Edits to existing files:** every existing file is CRLF (`core.autocrlf=true`). Never `sed -i` (it strips CRLF). Use the Edit tool, or Python with `open(p, encoding="utf-8", newline="")` and replacements that match `\r\n`. Use the Write tool for any script containing JS template literals (backticks), because Bash heredocs choke on them.
- **No new top-level name before a grep.** Plain scripts share one global scope, and a duplicate function silently replaces the earlier one (step C's `renderSheet` bug). A duplicate top-level `const`/`let` is a hard SyntaxError that kills the whole second script. Before creating any name in Interfaces below, run `grep -n "\bNAME\b" *.js tests/*.html tests/ui/*.js`. On 2026-11-01 every name in this plan returned no hits. Re-check at execution time.
- **Script load order:** `coach-core.js`, `food-data.js`, `food-core.js` load before `coach.js`; `coach.js` loads before `food.js`; `reminders.js` is `defer`. So `coach.js` can call `waterGoal`/`dayType` (food-core) but must guard anything from `food.js` (`latestWeight`) with `typeof ... === "function"`, because the first `renderToday` runs before `food.js` loads. `coach.js` can't use `FOOD_SETTINGS_KEY` (a `const` in `food.js`), so it uses the literal `"food-settings"`.
- **Style:** short `/* */` why-comments, the `el()`, `loadJSON`, `saveJSON`, `showToast`, `haptic`, `fmt` helpers.
- **`eq()` compares with `JSON.stringify`, so object key order matters.** Build expected objects in the same key order the code produces.
- **Spec D1 rules (copied):**
  - The first water check is 60 minutes after that day's `wake` item, then one every 120 minutes. The last is at or before 20:00. Example: a 6:40 wake gives 7:40, 9:40, 11:40, 13:40, 15:40, 17:40, 19:40. Interval and end time are editable under Targets, next to the water goal.
  - Title "Water check". Push body "Aim for ~X oz by now", X = goal × (elapsed share of the day, from wake to end time), rounded to 4 oz.
  - Tapping the item opens a panel. **Revised by Sean 2026-11-01:** the panel states what he should be at by that time (the check's pace figure) and he types what he is actually at (a running total), instead of tapping +8 / +20 / +40.
  - Auto check-off: logging any water marks the latest due, unchecked water item done. Reaching the daily goal marks all the day's remaining water items done. Undoing water does not un-check items.
  - Pings: water rows sync with `stop_at = due_at + 1 min`, so each sends once with no 15-minute repeats. No server change.
  - Water items are excluded from the schedule progress ("5 of 8 due done", %) and the 80% streak score. They still show in the list with their own droplet color.

## Decisions beyond the spec (confirm with Sean when he reviews this plan)

1. **Water checks never show "Missed".** The Missed tag and red "Why?" button would nag every unanswered check after an hour. They stay a plain "Skip" with the reason sheet. (The spec only excludes them from the score.)
2. **The Today header's "N total" excludes water checks**, so "5 of 8 due done · 24 total" doesn't jump by 7.
3. **Item ids are time-based** (`water-0740`), so a check-in on one check survives an interval change for that time slot. Changing the interval or end time re-generates the list, and old ids that no longer exist just stop appearing (the same way schedule edits already behave).
4. **If a day has no Wake item** (Sean removed it in Edit day), it gets no water checks. Wake is the anchor.
5. **Settings are global, so changing them also changes past days' lists.** Past check-ins stay keyed by id and are unaffected by the score. Acceptable because water checks aren't scored.
6. **The interval is clamped to 30–480 minutes** and falls back to 120 when blank or junk. The end time falls back to 20:00 when blank or invalid. It can be set later than 20:00 (the spec's 20:00 is the default).
7. **"Latest due, unchecked"** means a second log with earlier checks still open ticks the next-latest one, and so on. Earlier checks Sean ignored stay open until he logs enough, or reaches the goal. That is the spec's rule, taken literally.
8. **Tapping the check box on a water item opens the panel** (like a meal item) instead of ticking it. The panel says "Should be at ~X oz by now" and has an "I'm at ___ oz" field prefilled with today's logged total. Saving a **higher** total logs the difference as one water entry (so the existing toast, Undo and auto check-off all work). Saving a **lower** total logs a negative correction entry (no auto check-off), so a mistyped number can be fixed. Totals are limited to 0-500 oz; a blank or non-number is ignored. "Skip" works as on any item. The Today water ring's +8/+20/+40 buttons and Quick add stay as they are.
9. **Quick add's "Behind pace" suggestion keeps its fixed 7 AM–9 PM pace.** Aligning it to wake→end-time is a backlog item, not part of this step.

## Review Focus

1. **A zero, blank or junk interval.** `every = 0` would loop forever generating items. It must fall back to 120 (never hang, never NaN). Pinned in Task 1 ("settings cleaned", "every 0 terminates") and Task 3 ("junk interval falls back").
2. **A late or missing wake.** Waking after ~19:00, or removing the Wake item, gives zero water checks and no crash. Pinned in Task 1 ("late wake: none", "no wake item: unchanged").
3. **Logging water before the first check is due** (say 6 AM). Nothing gets ticked and nothing throws; and a skipped check is never overwritten. Pinned in Task 1 ("nothing due: none", "skipped item untouched") and Task 2.
4. **Undo.** Undoing water must not un-check anything. Pinned in Task 2 ("undo keeps the ticks").
5. **Edit day.** Removing or moving a water check survives a re-render, and water checks never change the schedule score or its "total". Pinned in Task 1 ("override removed/moved", "dayCompletion ignores water") and Task 2 ("score unchanged", "edit-day override").

---

## Pre-flight

- [ ] `cd C:\Users\seanr\OneDrive\Desktop\ClaudeCodeTest\WeightTracker`. `git status`: clean, on `main` at `80dced6` or later, and `git log origin/main..` empty (pushed).
- [ ] `PYTHONIOENCODING=utf-8 python tests/run.py`: expect static 4/4, backup-core 38, coach-core 86, food-core 198, injury 60, lift-core 71, savings-core 58, exit code 0. Note the counts.
- [ ] Ask Sean whether the step C phone check turned up anything (he's checking over the week of 2026-11-02). Fold each reported problem into the plan as a small fix in the task that touches that file (`food.js` and `style.css` → Task 2; `savings.js` → a new Task 2.5), then re-run that file's UI script. Don't start Task 1 changes to the v37 behavior without a report.
- [ ] Run `tests/ui/water-pouches.js` in the daytime (`python .claude/skills/phone-preview/preview.py --interact tests/ui/water-pouches.js`). It fails 2 clock-dependent checks in the evening, even on clean main. Note the result as the baseline.
- [ ] `git switch -c batch1-stepD`
- [ ] Define the regression set once, for reuse (it is every UI script that renders Today, reads the schedule or touches water): `water-pouches`, `snacks-search`, `redesign`, `food-flow`, `food-checkin`, `tray`, `injury`, `feel-checkin`, `timestamps`, `meal-sections`, `meal-price`, `savings`, `energy-coffee`, `workout`, `lift-plan`, `rest-timer`. Run each as `PYTHONIOENCODING=utf-8 python .claude/skills/phone-preview/preview.py --interact tests/ui/<name>.js --out <scratchpad>/prev/<name>` and expect exit 0. Task 4 runs all 25 scripts in `tests/ui/`.

---

### Task 1: Water check logic, tests and v38

**Files:**
- Modify: `coach-core.js` (new section after `itemsForDate`, ~line 237; `dayCompletion` ~line 354; export list ~line 415), `tests/coach-core.test.html` (new checks before the closing `});`), `sw.js` (line 1 → `weight-tracker-v38`), `version.js` (`APP_VERSION = 38;`)

**Interfaces:**
- Consumes: `shiftDate`, `itemsForDate` (coach-core.js).
- Produces (all global, pure, in `coach-core.js`):
  - `WATER_CHECK_DEFAULTS = { first: 60, every: 120, until: "20:00" }`
  - `waterCheckSettings(water) -> { first, every, until }` (cleaned; `water` is `food-settings.water` or undefined)
  - `withWaterChecks(items, water, goalOz, dayOverride) -> items` (the day's items plus generated `{ id: "water-HHMM", time, title: "Water check", kind: "water", note: "Aim for ~X oz by now", oz: X }`, sorted by time; returns `items` unchanged when there is no `wake` item)
  - `waterAutoCheckIds(items, checkins, dateStr, nowMinutes, drankOz, goalOz) -> [id]`
  - `dayCompletion` ignores `kind: "water"` items.
- Note: grep the names above before creating them.

- [ ] **Step 1: Grep the new names**

Run: `grep -n "WATER_CHECK_DEFAULTS\|waterCheckSettings\|withWaterChecks\|waterAutoCheckIds" *.js tests/*.html tests/ui/*.js`
Expected: no output.

- [ ] **Step 2: Write the failing tests**

Edit `tests/coach-core.test.html`: insert this block just before the closing `});` of the `run(() => {` (find it with `grep -n "^});" tests/coach-core.test.html`; it's the last `});` before `</script>`):

```js
  // ---- step D: water checks ----
  const wIds = (items) => items.filter((i) => i.kind === "water").map((i) => i.time);
  const tue = itemsForDate("2026-10-13", {}); // wake 06:40
  const tueW = withWaterChecks(tue, undefined, 104);
  eq("water: 6:40 wake gives the spec's seven times", wIds(tueW), ["07:40", "09:40", "11:40", "13:40", "15:40", "17:40", "19:40"]);
  eq("water: item shape", tueW.find((i) => i.id === "water-0740"), { id: "water-0740", time: "07:40", title: "Water check", kind: "water", note: "Aim for ~8 oz by now", oz: 8 });
  eq("water: pace text at 13:40 and 19:40", [tueW.find((i) => i.id === "water-1340").note, tueW.find((i) => i.id === "water-1940").note], ["Aim for ~56 oz by now", "Aim for ~100 oz by now"]);
  eq("water: oz field matches the note", [tueW.find((i) => i.id === "water-1340").oz, tueW.find((i) => i.id === "water-1940").oz], [56, 100]);
  eq("water: items stay sorted by time", tueW.map((i) => i.time), [...tueW.map((i) => i.time)].sort());
  eq("water: original items all still there", tue.every((i) => tueW.some((w) => w.id === i.id)), true);
  eq("water: Mon 7:40 wake gives six", wIds(withWaterChecks(itemsForDate("2026-10-12", {}), undefined, 132)), ["08:40", "10:40", "12:40", "14:40", "16:40", "18:40"]);
  eq("water: Sat 9:00 wake", wIds(withWaterChecks(itemsForDate("2026-10-17", {}), undefined, 104)), ["10:00", "12:00", "14:00", "16:00", "18:00", "20:00"]);
  eq("water: a check exactly at the end time is kept", wIds(withWaterChecks([{ id: "wake", time: "07:00", kind: "sleep" }], undefined, 100)).at(-1), "20:00");
  eq("water: late wake: none", wIds(withWaterChecks([{ id: "wake", time: "19:30", kind: "sleep" }], undefined, 100)), []);
  const noWake = tue.filter((i) => i.id !== "wake");
  eq("water: no wake item: unchanged", withWaterChecks(noWake, undefined, 104), noWake);
  eq("water: pace never rounds below 4 oz", withWaterChecks([{ id: "wake", time: "06:00", kind: "sleep" }], undefined, 20).find((i) => i.kind === "water").note, "Aim for ~4 oz by now");
  eq("water: settings cleaned", [
    waterCheckSettings(undefined), waterCheckSettings({}), waterCheckSettings({ every: "", until: "" }),
    waterCheckSettings({ every: 0, until: "25:00" }), waterCheckSettings({ every: 10 }), waterCheckSettings({ every: "abc", until: "x" }),
    waterCheckSettings({ every: 90.4, until: "18:30" }), waterCheckSettings({ every: 9999 }),
  ], [
    { first: 60, every: 120, until: "20:00" }, { first: 60, every: 120, until: "20:00" }, { first: 60, every: 120, until: "20:00" },
    { first: 60, every: 120, until: "20:00" }, { first: 60, every: 120, until: "20:00" }, { first: 60, every: 120, until: "20:00" },
    { first: 60, every: 90, until: "18:30" }, { first: 60, every: 120, until: "20:00" },
  ]);
  eq("water: every 0 terminates", wIds(withWaterChecks(tue, { every: 0 }, 104)).length, 7);
  eq("water: custom interval and end", wIds(withWaterChecks(tue, { every: 180, until: "16:00" }, 104)), ["07:40", "10:40", "13:40"]);
  const ovr = withWaterChecks(tue, undefined, 104, { removed: ["water-0940"], moved: { "water-1140": "11:55" } });
  eq("water: override removed and moved", [ovr.some((i) => i.id === "water-0940"), ovr.find((i) => i.id === "water-1140").time], [false, "11:55"]);
  eq("water: moved check re-sorts", ovr.map((i) => i.time), [...ovr.map((i) => i.time)].sort());

  const day = "2026-10-13";
  const wItems = tueW.filter((i) => i.kind === "water");
  eq("water auto: no water drunk: none", waterAutoCheckIds(tueW, {}, day, 24 * 60, 0, 104), []);
  eq("water auto: nothing due yet: none", waterAutoCheckIds(tueW, {}, day, 6 * 60, 8, 104), []);
  eq("water auto: ticks only the latest due check", waterAutoCheckIds(tueW, {}, day, 12 * 60, 8, 104), ["water-1140"]);
  eq("water auto: a second log ticks the next-latest", waterAutoCheckIds(tueW, ({ [`${day}|water-1140`]: { status: "done", at: 1 } }), day, 12 * 60, 16, 104), ["water-0940"]);
  eq("water auto: skipped item untouched", waterAutoCheckIds(tueW, ({ [`${day}|water-1140`]: { status: "skipped", reason: "Busy", at: 1 } }), day, 12 * 60, 8, 104), ["water-0940"]);
  eq("water auto: goal reached ticks every open check, due or not", waterAutoCheckIds(tueW, ({ [`${day}|water-0740`]: { status: "done", at: 1 } }), day, 8 * 60, 104, 104), wItems.map((i) => i.id).filter((id) => id !== "water-0740"));
  eq("water auto: non-water items are never ticked", waterAutoCheckIds(tueW, {}, day, 24 * 60, 104, 104).every((id) => id.startsWith("water-")), true);

  const dayCk = { [`${day}|wake`]: { status: "done", at: 1 } };
  eq("dayCompletion ignores water", dayCompletion(tueW, dayCk), dayCompletion(tue, dayCk));
  eq("dayCompletion ignores water at 12:00", dayCompletion(tueW, dayCk, day, 12 * 60), dayCompletion(tue, dayCk, day, 12 * 60));
```

- [ ] **Step 3: Run to verify it fails**

Run: `PYTHONIOENCODING=utf-8 python tests/run.py`
Expected: the coach-core page reports FAIL lines (`withWaterChecks is not defined` shows as a thrown error line). Other pages still pass.

- [ ] **Step 4: Implement in coach-core.js**

Use the Edit tool. After the closing `}` of `itemsForDate` (before the `/* ---- Zyn taper ---- */` comment), insert:

```js
/* ---- Water checks (step D) ----
   "Water check" items are generated from the day's Wake item, not stored
   in WEEK_TEMPLATE, so the interval and end time can be edited. The
   checklist (scheduleFor) and the ping sync both read the merged list. */

const WATER_CHECK_DEFAULTS = { first: 60, every: 120, until: "20:00" };

/* Blank or junk falls back to the defaults. The interval floor also
   guarantees withWaterChecks terminates (an interval of 0 would loop). */
function waterCheckSettings(water) {
  const w = water || {};
  const every = Number(w.every);
  const m = /^(\d{2}):(\d{2})$/.exec(w.until || "");
  const untilOk = m && Number(m[1]) <= 23 && Number(m[2]) <= 59;
  return {
    first: WATER_CHECK_DEFAULTS.first,
    every: Number.isFinite(every) && every >= 30 && every <= 480 ? Math.round(every) : WATER_CHECK_DEFAULTS.every,
    until: untilOk ? w.until : WATER_CHECK_DEFAULTS.until,
  };
}

/* `items` already has the day's overrides applied (so a moved Wake moves
   the checks); `dayOverride` is that day's { removed, moved } so a
   removed or moved check stays that way. */
function withWaterChecks(items, water, goalOz, dayOverride) {
  const wake = items.find((i) => i.id === "wake");
  if (!wake) return items;
  const cfg = waterCheckSettings(water);
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  const start = toMin(wake.time);
  const end = toMin(cfg.until);
  const removed = new Set((dayOverride && dayOverride.removed) || []);
  const moved = (dayOverride && dayOverride.moved) || {};
  const out = [];
  for (let t = start + cfg.first; t <= end && t < 24 * 60; t += cfg.every) {
    const id = `water-${hhmm(t).replace(":", "")}`;
    if (removed.has(id)) continue;
    const oz = Math.max(4, Math.round((goalOz * ((t - start) / (end - start))) / 4) * 4);
    out.push({ id, time: moved[id] || hhmm(t), title: "Water check", kind: "water", note: `Aim for ~${oz} oz by now`, oz });
  }
  return [...items, ...out].sort((a, b) => a.time.localeCompare(b.time));
}

/* Which water checks logging water ticks off. Any water ticks the latest
   due, still-open check; reaching the goal ticks every open one. A
   skipped check has a check-in, so it is never overwritten. */
function waterAutoCheckIds(items, checkins, dateStr, nowMinutes, drankOz, goalOz) {
  if (!(drankOz > 0)) return [];
  const open = items.filter((i) => i.kind === "water" && !checkins[`${dateStr}|${i.id}`]);
  if (drankOz >= goalOz) return open.map((i) => i.id);
  const due = open.filter((i) => Number(i.time.slice(0, 2)) * 60 + Number(i.time.slice(3, 5)) <= nowMinutes);
  return due.length ? [due[due.length - 1].id] : [];
}
```

In `dayCompletion`, change the first filter line `if (item.optional) return false;` to:

```js
    if (item.optional || item.kind === "water") return false;
```

and extend its comment ("...Optional items (Injury mode walks) never count either way.") with ` Water checks (kind "water") don't count either.`

In the `module.exports` object add `WATER_CHECK_DEFAULTS, waterCheckSettings, withWaterChecks, waterAutoCheckIds,` to the second line of exports.

- [ ] **Step 5: Bump the version (Python, CRLF-safe)**

Write `<scratchpad>/bump.py`:

```python
import pathlib
root = pathlib.Path(r"C:\Users\seanr\OneDrive\Desktop\ClaudeCodeTest\WeightTracker")
for name, old, new in [("sw.js", 'CACHE_NAME = "weight-tracker-v37"', 'CACHE_NAME = "weight-tracker-v38"'),
                       ("version.js", "APP_VERSION = 37;", "APP_VERSION = 38;")]:
    p = root / name
    s = p.read_text(encoding="utf-8")  # universal newlines are fine for a check
    assert old in s, name
    raw = open(p, encoding="utf-8", newline="").read()
    open(p, "w", encoding="utf-8", newline="").write(raw.replace(old, new, 1))
```

Run: `python <scratchpad>/bump.py`. Then `git diff --stat sw.js version.js` should show one line changed in each.

- [ ] **Step 6: Run the logic tests**

Run: `PYTHONIOENCODING=utf-8 python tests/run.py`
Expected: static 4/4, coach-core = 86 + the new checks (about 124 total; note the count), every other page unchanged, exit 0.

- [ ] **Step 7: Ask Sean to commit**

Ask for approval, then `git add coach-core.js tests/coach-core.test.html sw.js version.js` and commit `Water checks: generation, pace text and auto check-off logic (v38)` (end the message with the Co-Authored-By line from the session's attribution reminder).

---

### Task 2: Checklist, panel, auto check-off and pings

**Files:**
- Modify: `coach.js` (`scheduleFor` ~line 60; `let weighOpenFor…` block ~line 102; new `hasWaterPanel` near `hasMealPanel` ~line 109; `renderTodaySummary` ~line 163; `renderChecklistItem` ~lines 190–300; `openChecklistItem` ~line 377), `food.js` (`addWater` ~line 555; new `applyWaterAutoChecks` and `renderWaterPanel` after `undoWater` ~line 575), `reminders.js` (`pingRows` ~line 57; status text ~line 190), `style.css` (kind color ~line 986; panel styles after `.water-times` ~line 1903)
- Create: `tests/ui/water-reminders.js`

**Interfaces:**
- Consumes: Task 1's `withWaterChecks`, `waterAutoCheckIds`; `waterGoal`, `dayType`, `WATER_BUTTONS`, `waterTotal` (food-core); `setCheckin`, `minutesNow`, `scheduleFor` (coach.js); `waterLog`, `waterGoalFor`, `addWater` (food.js).
- Produces:
  - `coach.js`: `let waterOpenFor = null` (water check id whose panel is open), `hasWaterPanel(item) -> boolean`
  - `food.js`: `applyWaterAutoChecks(dateStr)`, `renderWaterPanel(dateStr, item) -> element`, `setWaterTotal(dateStr, totalOz)`
  - CSS: `.check-item[data-kind="water"]`, `.water-panel`, `.water-panel-line`, `.water-panel-sub`, `.water-panel-form`, `.water-panel-label`. The panel deliberately does **not** reuse `.water-buttons` or `.weigh-inline`: other UI scripts query those and would pick up the panel's copy.

- [ ] **Step 1: Grep the new names**

Run: `grep -n "waterOpenFor\|hasWaterPanel\|applyWaterAutoChecks\|renderWaterPanel\|setWaterTotal\|water-panel" *.js style.css index.html tests/ui/*.js`
Expected: no output.

- [ ] **Step 2: Write the UI test**

Write `tests/ui/water-reminders.js` (Write tool):

```js
// Step D: generated "Water check" items, their panel, auto check-off, the
// pings, Edit day, and the schedule score ignoring them. The real clock
// decides which checks are due, so expectations come from the schedule.
const seed = { "coach-started-at": "0", "coach-injury": null, "weight-tracker-entries": [{ id: "w", date: today, weight: 200 }] };
const water = () => app().scheduleFor(today).filter((i) => i.kind === "water");
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const rowFor = (id) => $$("#checklist li").find((li) => li.dataset.itemId === id);
const boxOf = (id) => $(".check-box", rowFor(id));
const waterSum = () => (ls("water-log") || []).reduce((a, e) => a + e.oz, 0); // waterLog is a const, not a window property
const doneWater = () => Object.entries(ls("coach-checkins") || {}).filter(([k, v]) => k.startsWith(`${today}|water-`) && v.status === "done").map(([k]) => k.split("|")[1]);

await reload(seed);
const ids = water().map((i) => i.id);
const wake = app().scheduleFor(today).find((i) => i.id === "wake");
check("water checks are generated", ids.length >= 3, ids.join());
eq("first check is an hour after wake", mins(water()[0].time), mins(wake.time) + 60);
eq("then every two hours", water().slice(1).map((w, i) => mins(w.time) - mins(water()[i].time)), water().slice(1).map(() => 120));
check("none after 8 PM", water().every((w) => w.time <= "20:00"), water().map((w) => w.time).join());
check("title and pace note", water().every((w) => w.title === "Water check" && /^Aim for ~\d+ oz by now$/.test(w.note)));
eq("all rendered, droplet kind", $$('#checklist li[data-kind="water"]').length, ids.length);
eq("never tagged Missed", $$('#checklist li[data-kind="water"] .missed-tag').length, 0);

// Score and total ignore the checks.
const plain = app().scheduleFor(today).filter((i) => i.kind !== "water");
const subText = $("#today-sub").textContent;
check("header total excludes water", subText.endsWith(`${plain.length} total`) || subText === `${plain.length} items today`, subText);

// Pings: one per check, no repeats.
const rows = app().pingRows(today).filter((r) => r.day === today && r.item_id.startsWith("water-"));
eq("a ping row per check", rows.length, ids.length);
check("each pings once (stop_at = due_at + 1 min)", rows.every((r) => Date.parse(r.stop_at) - Date.parse(r.due_at) === 60000));
check("push title and body", rows.every((r) => r.title === "Water check" && /^Aim for ~\d+ oz by now$/.test(r.body)));

// The panel opens from the check box and closes again.
click(boxOf(ids[0]));
check("panel opens", !!$(".water-panel", rowFor(ids[0])));
eq("panel states the target for that time", $(".water-panel-line", rowFor(ids[0])).textContent, `Should be at ~${water()[0].oz} oz by now`);
check("panel shows logged so far", /^Logged so far: 0 of \d+ oz$/.test($(".water-panel-sub", rowFor(ids[0])).textContent), $(".water-panel-sub", rowFor(ids[0])).textContent);
eq("input starts at today's total", $(".water-panel input", rowFor(ids[0])).value, "0");
check("no tumbler buttons in the panel", !$(".water-panel .chip"));
click(boxOf(ids[0]));
check("panel closes on a second tap", !$(".water-panel"));

// Auto check-off: the latest due check, then the next-latest.
const dueNow = () => water().filter((w) => mins(w.time) <= app().minutesNow()).map((w) => w.id);
const due0 = dueNow();
const logTotal = (id, oz) => {
  if (!$(".water-panel", rowFor(id))) click(boxOf(id)); // a panel left open stays open
  fill($(".water-panel input", rowFor(id)), String(oz));
  $(".water-panel-form", rowFor(id)).requestSubmit();
};
logTotal(ids[0], 8);
eq("water log gets the difference", ls("water-log").map((e) => e.oz), [8]);
eq("one entry ticks only the latest due check", doneWater(), due0.length ? [due0.at(-1)] : []);
logTotal(ids.find((id) => !doneWater().includes(id)), 16); // not one already ticked, or the tap would undo it
eq("running total, not a second 16", ls("water-log").map((e) => e.oz), [8, 8]);
eq("a second entry ticks the next-latest", doneWater().sort(), due0.slice(-2).sort());
const before = JSON.stringify(ls("coach-checkins"));
app().undoWater(today);
eq("undo keeps the ticks", JSON.stringify(ls("coach-checkins")), before);
app().setWaterTotal(today, 30);
const afterRaise = JSON.stringify(ls("coach-checkins"));
app().setWaterTotal(today, 12);
eq("a lower total corrects the log", waterSum(), 12);
eq("a lower total ticks nothing", JSON.stringify(ls("coach-checkins")), afterRaise);
app().setWaterTotal(today, NaN);
app().setWaterTotal(today, 9999);
eq("junk and huge totals are ignored", waterSum(), 12);

// Reaching the goal ticks every remaining check, due or not.
const goal = app().waterGoalFor(today);
await reload({ ...seed, "water-log": [{ id: "a", at: Date.now(), date: today, oz: goal - 8 }] });
app().setWaterTotal(today, goal);
eq("goal ticks all of today's checks", doneWater().sort(), ids.slice().sort());

// A skipped check is never overwritten.
await reload({ ...seed, "coach-checkins": { [`${today}|${ids[0]}`]: { status: "skipped", reason: "Busy", at: 1 } } });
app().addWater(today, goal);
eq("skipped check untouched", ls("coach-checkins")[`${today}|${ids[0]}`].status, "skipped");

// Edit day: remove one, move one.
await reload({ ...seed, "coach-overrides": { [today]: { removed: [ids[0]], moved: { [ids[1]]: "13:05" }, added: [] } } });
check("removed check is gone", !water().some((w) => w.id === ids[0]));
eq("moved check keeps its id at the new time", water().find((w) => w.id === ids[1]).time, "13:05");

// A wake moved to late evening leaves no checks (nothing-due logging is covered in coach-core).
await reload({ ...seed, "coach-overrides": { [today]: { removed: [], moved: { wake: "23:00" }, added: [] } } });
eq("a late wake means no checks", water().length, 0);

// End state for the screenshot: panel open on the first check.
await reload(seed);
click(boxOf(ids[0]));
```

- [ ] **Step 3: Run it to verify it fails**

Run: `python .claude/skills/phone-preview/preview.py --interact tests/ui/water-reminders.js --out <scratchpad>/prev/wr`
Expected: exit 1; the first check fails ("water checks are generated") or a JS error, because `scheduleFor` doesn't generate them yet.

- [ ] **Step 4: coach.js**

Replace `scheduleFor` (lines 58–62, including its comment) with:

```js
/* A day's checklist: the weekly plan, Injury mode, that day's edits, then
   the generated water checks (step D). Everything that reads the schedule
   goes through here. food.js loads after this file, so the goal's weight
   is read only once it exists, and settings come straight from storage. */
function scheduleFor(dateStr) {
  const overrides = loadJSON(OVERRIDES_KEY, {});
  const items = itemsForDate(dateStr, overrides, loadInjuries());
  const food = loadJSON("food-settings", null) || {};
  const weight = typeof latestWeight === "function" ? latestWeight() : null;
  const goal = waterGoal(food, weight, dayType(items));
  return withWaterChecks(items, food.water, goal, overrides[dateStr]);
}
```

After `let mealOpenFor = null; …` add:

```js
let waterOpenFor = null; // water check id whose log panel (food.js) is open
```

After `hasMealPanel` add:

```js
/* Water checks open a log-water panel instead of a bare checkbox. */
function hasWaterPanel(item) {
  return item.kind === "water" && typeof renderWaterPanel === "function";
}
```

In `renderTodaySummary`, change the `today-sub` assignment to count only non-water items:

```js
  const total = items.filter((i) => i.kind !== "water").length;
  document.getElementById("today-sub").textContent =
    due === 0 ? `${total} items today` : `${done} of ${due} due done · ${total} total`;
```

In `renderChecklistItem`:
- `isMissed` line: append `&& item.kind !== "water"` (water checks never read Missed).
- In the box click handler, after the `hasMealPanel(item)` branch add:

```js
    } else if (hasWaterPanel(item)) {
      waterOpenFor = waterOpenFor === item.id ? null : item.id;
```
- After the `mealOpenFor` panel block at the bottom add:

```js
  if (waterOpenFor === item.id && !checkin && hasWaterPanel(item)) {
    li.classList.add("has-panel");
    li.appendChild(renderWaterPanel(dateStr, item));
  }
```

In `openChecklistItem`, after the `hasMealPanel` line add `if (item && hasWaterPanel(item)) waterOpenFor = id;`.

- [ ] **Step 5: food.js**

In `addWater`, add one line after `saveJSON(WATER_LOG_KEY, log);`:

```js
  applyWaterAutoChecks(dateStr);
```

(Leave the toast's Undo callback and `undoWater` alone: undoing water must not un-check anything.) After `undoWater` add:

```js
/* Logging water ticks off water checks (see waterAutoCheckIds). */
function applyWaterAutoChecks(dateStr) {
  const now = dateStr === todayLocalDateString() ? minutesNow() : 24 * 60;
  const ids = waterAutoCheckIds(scheduleFor(dateStr), loadJSON(CHECKINS_KEY, {}), dateStr, now, waterTotal(waterLog(), dateStr), waterGoalFor(dateStr));
  for (const id of ids) setCheckin(dateStr, id, { status: "done", at: Date.now() });
}

/* Sets today's running water total (the Water check panel). A higher
   total logs the difference through addWater, so the toast, Undo and
   auto check-off all apply; a lower one logs a negative correction and
   ticks nothing. Blank, NaN and anything outside 0-500 oz is ignored. */
function setWaterTotal(dateStr, totalOz) {
  if (!Number.isFinite(totalOz) || totalOz < 0 || totalOz > 500) return;
  const delta = Math.round((totalOz - waterTotal(waterLog(), dateStr)) * 10) / 10;
  if (delta > 0) {
    addWater(dateStr, delta);
  } else if (delta < 0) {
    const log = waterLog();
    log.push({ id: newId(), at: Date.now(), date: dateStr, oz: delta });
    saveJSON(WATER_LOG_KEY, log);
    showToast(`Water set to ${fmt(totalOz)} of ${fmt(waterGoalFor(dateStr))} oz`);
    renderToday();
  }
}

/* The panel under a Water check: the pace figure for that time, and a
   field for what Sean is actually at. */
function renderWaterPanel(dateStr, item) {
  const drank = waterTotal(waterLog(), dateStr);
  const panel = el("div", "water-panel");
  panel.appendChild(el("div", "water-panel-line", `Should be at ~${fmt(item.oz)} oz by now`));
  panel.appendChild(el("div", "water-panel-sub", `Logged so far: ${fmt(drank)} of ${fmt(waterGoalFor(dateStr))} oz`));
  const form = el("form", "water-panel-form");
  const input = el("input");
  input.type = "number";
  input.inputMode = "decimal";
  input.min = "0";
  input.max = "500";
  input.step = "any";
  input.value = String(drank);
  input.setAttribute("aria-label", "Ounces of water so far today");
  const save = el("button", "pill-btn dark", "Save");
  save.type = "submit";
  form.append(el("span", "water-panel-label", "I'm at"), input, el("span", "water-panel-label", "oz"), save);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    setWaterTotal(dateStr, parseFloat(input.value));
  });
  panel.appendChild(form);
  return panel;
}
```

Verify `CHECKINS_KEY` is a coach.js global (`grep -n "CHECKINS_KEY =" coach.js`); `reminders.js` already uses it the same way.

- [ ] **Step 6: reminders.js**

In `pingRows`, replace the `const stop = …` expression with:

```js
      // Water checks ping once (spec D1); optional items likewise.
      const stop = item.kind === "water"
        ? due + 60000
        : due < quiet && !item.optional
          ? Math.min(due + REPEAT_WINDOW_MINUTES * 60000, quiet)
          : due + LATE_ITEM_WINDOW_MINUTES * 60000;
```

Update the "On." status string: after `until you check it off or skip it.` add ` Water checks ping once.` First run `grep -rn "repeats every 15 min" tests/` and update any test that asserts the old string.

- [ ] **Step 7: style.css (Edit tool, CRLF-safe)**

After the `.check-item[data-kind="sleep"] { --kind: var(--sleep); }` line add `.check-item[data-kind="water"] { --kind: var(--water); }`. After the `.water-times` rule add:

```css
.water-panel {
  display: grid;
  gap: 8px;
  padding-top: 8px;
}

.water-panel-line {
  font-size: 0.9rem;
  font-weight: 650;
  color: var(--water);
}

.water-panel-sub {
  font-size: 0.8rem;
  color: var(--text-2);
}

.water-panel-form {
  display: flex;
  align-items: center;
  gap: 8px;
}

.water-panel-form input {
  width: 5.5rem;
  min-width: 0;
  height: 38px;
  border-radius: 12px;
  border: 1.5px solid transparent;
  background: var(--surface-2);
  padding: 0 12px;
  font-size: 16px;
  font-family: inherit;
  color: var(--text);
}

.water-panel-form input:focus {
  outline: none;
  border-color: var(--water);
}

.water-panel-label {
  font-size: 0.9rem;
  white-space: nowrap;
}

/* The global button[type="submit"] is full width; size it to fit the row. */
.water-panel-form button[type="submit"] {
  width: auto;
  flex-shrink: 0;
  margin-left: auto;
  padding: 8px 16px;
  font-size: 15px;
}
```

Look at `.check-item.has-panel` (~line 1166) and the meal panel to confirm the panel gets the full-width row; adjust only if the screenshot shows it cramped.

- [ ] **Step 8: Check every `scheduleFor` consumer still behaves with extra items**

Run `grep -n "scheduleFor" *.js` and read each caller: `food.js:226` and `:514` (`dayType`: ignores unknown ids, fine), `food.js:300` (planned meals: filters by kind/id, confirm it doesn't count all items), `food.js:666` (id→title map, fine), `lift.js:369,404` (`id === "lift"`), `quickadd.js:88` (suggestions: confirm it filters by id/kind), `reminders.js:54`. Fix any caller that lists all items kind-blind.

- [ ] **Step 9: Run the new UI test (light, then dark) and read the screenshot**

Run: `python .claude/skills/phone-preview/preview.py --interact tests/ui/water-reminders.js --out <scratchpad>/prev/wr` then again with `--dark --out <scratchpad>/prev/wr-dark`.
Expected: exit 0, all PASS. Read the screenshots: the water checks show a blue droplet color, the open panel is full-width under its item with the target line, the "Logged so far" line and the "I'm at ___ oz  Save" row, nothing clipped at 390 px.

- [ ] **Step 10: Logic tests and the regression set**

Run `PYTHONIOENCODING=utf-8 python tests/run.py` (all green, same counts as Task 1), then every script in the regression set from Pre-flight. `water-pouches` must run in the daytime. Fix any failure before moving on (a changed item count or a doubled title is the likely cause).

- [ ] **Step 11: Ask Sean to commit**

`git add coach.js food.js reminders.js style.css tests/ui/water-reminders.js` (plus any test file changed for the status string). Commit `Water checks on Today: panel, auto check-off, one-shot pings`.

---

### Task 3: Interval and end time under Targets

**Files:**
- Modify: `index.html` (after `fs-water-game`, line ~242), `food.js` (settings fill ~line 936; save ~line 1019), `tests/ui/water-pouches.js` (the "water settings saved" check ~line 26), `tests/ui/water-reminders.js` (append)

**Interfaces:**
- Consumes: Task 1's `waterCheckSettings`; the `num()` helper in the save handler.
- Produces: input ids `fs-water-every` (minutes) and `fs-water-until` (time), saved as `food-settings.water.every` (number) and `.until` ("HH:MM") after `base`, `lift`, `game`, in that key order.

- [ ] **Step 1: Write the failing checks**

Update `tests/ui/water-pouches.js`: the `eq("water settings saved", …)` expectation becomes `{ base: 120, lift: 24, game: 32, every: 120, until: "20:00" }`.

Append to `tests/ui/water-reminders.js`, *before* the "End state for the screenshot" block:

```js
// Targets: interval and end time.
await reload(seed);
tab("food-panel");
click("#food-settings-btn");
eq("fields default to 120 min and 20:00", [$("#fs-water-every").value, $("#fs-water-until").value], ["120", "20:00"]);
fill("#fs-water-every", "180");
fill("#fs-water-until", "18:00");
$("#food-settings-form").requestSubmit();
eq("saved with the water settings", [ls("food-settings").water.every, ls("food-settings").water.until], [180, "18:00"]);
tab("today-panel");
eq("checks follow the interval", water().slice(1).map((w, i) => mins(w.time) - mins(water()[i].time)), water().slice(1).map(() => 180));
check("checks stop by the new end time", water().every((w) => w.time <= "18:00"), water().map((w) => w.time).join());
eq("rendered list matches", $$('#checklist li[data-kind="water"]').length, water().length);
const synced = app().pingRows(today).filter((r) => r.day === today && r.item_id.startsWith("water-")).length;
eq("pings follow the new list", synced, water().length);

// A blank interval falls back to 120 and nothing hangs. (A typed 0 is stopped by the field's min="30" before it can save; coach-core covers 0 and junk.)
tab("food-panel");
click("#food-settings-btn");
fill("#fs-water-every", "");
fill("#fs-water-until", "");
$("#food-settings-form").requestSubmit();
tab("today-panel");
eq("blank interval falls back to 120", water().slice(1).map((w, i) => mins(w.time) - mins(water()[i].time)), water().slice(1).map(() => 120));
check("blank end time falls back to 20:00", water().at(-1).time <= "20:00" && mins(water().at(-1).time) > 20 * 60 - 120);
```

- [ ] **Step 2: Run them to verify they fail**

Run `water-reminders.js` and `water-pouches.js` as in Task 2. Expected: failures on the missing `#fs-water-every` field and the old settings shape.

- [ ] **Step 3: index.html**

After the `fs-water-game` field-row line add:

```html
            <div class="field-row"><label for="fs-water-every">Water check every (min)</label><input id="fs-water-every" type="number" inputmode="numeric" min="30" max="480" placeholder="120"></div>
            <div class="field-row"><label for="fs-water-until">Last water check by</label><input id="fs-water-until" type="time"></div>
```

(Check the labels aren't clipped at 390 px in the screenshot; shorten to "Check every (min)" / "Last check by" if they are.)

- [ ] **Step 4: food.js**

In the settings-fill `fields` map, after `"fs-water-game": waterSettings(s).game,` add:

```js
    "fs-water-every": waterCheckSettings(s.water).every, "fs-water-until": waterCheckSettings(s.water).until,
```

In the save handler, replace the `water:` line with:

```js
    water: {
      base: num("fs-water-base", null), lift: num("fs-water-lift", waterSettings(s).lift), game: num("fs-water-game", waterSettings(s).game),
      every: num("fs-water-every", WATER_CHECK_DEFAULTS.every), until: document.getElementById("fs-water-until").value || WATER_CHECK_DEFAULTS.until,
    },
```

Raw values are stored as typed; `waterCheckSettings` cleans them on every read, so junk never reaches the schedule. `saveSettings` → `refreshFood` already calls `renderToday`, which regenerates the list and re-syncs pings.

- [ ] **Step 5: Run the checks, light and dark**

Run `water-reminders.js` (light and `--dark`) and `water-pouches.js` (daytime). Expected: exit 0. Read the Targets-card screenshot if you can reach it, or open the settings in a one-off `--interact` that ends on `click("#food-settings-btn")` to confirm the two new rows fit at 390 px.

- [ ] **Step 6: Logic tests and the regression set**

`PYTHONIOENCODING=utf-8 python tests/run.py`, then every script in the regression set. `food-checkin` and `food-flow` also open the settings form, so they matter here.

- [ ] **Step 7: Ask Sean to commit**

`git add index.html food.js tests/ui/water-pouches.js tests/ui/water-reminders.js`. Commit `Targets: water check interval and end time`.

---

### Task 4: Full sweep, progress logs and review hand-off

**Files:**
- Modify: `docs/progress-log-detailed.md`, `docs/progress-log-summary.md`
- Modify: this plan's Appendix (mark carried items)

- [ ] **Step 1: Final full verification**

Run `PYTHONIOENCODING=utf-8 python tests/run.py` (all green, note counts). Then every script in `tests/ui/` (all 25), light; run `water-reminders`, `redesign` and `savings` also with `--dark`. Use `--budget 40000` for `swipe-close`. Run in the daytime so `water-pouches` passes. Report real results; if anything fails, say so and fix it before continuing.

- [ ] **Step 2: Cache check**

`git diff main --stat -- sw.js version.js` shows v38 in both. `git diff main -- sw.js` shows no `ASSETS` change.

- [ ] **Step 3: Ask Sean to run the phone check, and list it for him**

On the installed app after the update toast: (1) Today shows "Water check" items from an hour after wake every 2 hours to 8 PM, droplet blue; (2) tapping one opens the panel with "Should be at ~X oz by now"; typing what you are actually at and tapping Save logs the difference and ticks the latest due check; (3) the header score and "N total" didn't change by seven; (4) with reminders on, each check pings once with "Aim for ~X oz by now" and doesn't repeat; tapping the push opens Today on that item; (5) Targets has the two new fields and changing them changes the list; (6) hitting the water goal ticks the rest of the day's checks; (7) Undo on water leaves the ticks.

- [ ] **Step 4: Progress logs (only after commits are approved)**

Append the step's commits to `docs/progress-log-detailed.md` under the current session's table (same date and continuous work = same session; time, one-line description, elapsed since the previous commit). Add a `## 2026-11-0X — Step D built: water reminders (v38)` entry to `docs/progress-log-summary.md` in the same plain-language style as the step C entry: what Sean sees (checks, panel, auto tick, one ping, the Targets fields), any bug caught along the way, and "Built on branch batch1-stepD as v38, not pushed yet." Ask Sean before committing the logs.

- [ ] **Step 5: Final review and push**

Native execution: dispatch one fresh reviewer on the most capable model (Opus) over `git diff main..batch1-stepD`, with this plan and the spec section attached. Fix what it finds, re-run the affected scripts, then ask Sean about merging and pushing (a push always needs his yes).

---

## Appendix: backlog carried forward

These items were checked on 2026-11-01 and are still open unless marked. Each was triaged "can wait". Pick them up when a later step touches the same file.

**Step D (new)**
- Quick add's "Behind pace" water suggestion uses a fixed 7 AM–9 PM pace, not the wake→end-time curve the Water checks use (`quickadd.js`).
- Changing the interval or end time re-generates past days' lists too; old check-ins for ids that no longer exist are orphaned (harmless, unscored).
- There's no off switch for water checks other than a very late end time or removing items in Edit day.
- Water checks can't be added to a day that has no Wake item.
- `tests/ui/water-pouches.js` fails 2 clock-dependent checks in the evening (also on clean main).

**Step T deferred minors (new)**
- The header day picker can open an emptied day.
- A `lift-active` with an unknown exercise id traps the screen.
- Yesterday's open workout shows "Resume" with no date cue.
- There's no rest countdown while workout mode is minimized.
- A half-typed plan value is lost on an app switch.
- Unticking a set doesn't cancel its rest.
- `lift-core.js` uses short global names (`W`, `BW`, `TIMED`, `ex`).
- run.py crashes printing "↑" in Git Bash. Workaround: `PYTHONIOENCODING=utf-8`. Fix: reconfigure stdout in run.py.

**Step T (from its plan's appendix)**
- Screen Wake Lock in a home-screen app is unverified on Sean's iOS version (step T phone check 10).
- The beep needs the ring switch on; there's no vibration on iOS web.
- The plan editor can't change which weekday runs which day (`LIFT_WEEKDAYS` is fixed). That waits for the post-clearance schedule with basketball.

**Step C (new)**
- The energy-free streak counts days that weren't closed, so a forgotten log can inflate it.
- Meal prices for meal groups whose entries were all deleted stay in `food-meal-costs` (harmless, never read).
- The C4 label was read from one flavor (Strawberry Burst). If Sean's flavor differs, he edits it in the entry panel.
- "Paid $" can't be set for a saved meal logged from a Today meal panel until it's in the Food log (then the entry panel works).

**Step B minors**
- ~~"Ate at" edited before midnight and logged after it lands about 23 h in the future~~ → fixed in step C (`trayLogTime`).
- Quick add with "Save to My foods" uses a separate tray key, so the same food shows as two rows instead of × 2 (`food.js` / `food-core.js` `trayKey`).
- The rollback's paused-flag write can throw when the phone's storage is full (`backup.js`).
- `swipe-close.js` needs `--budget 40000` or more.

**Injury mode (step 0.5), still open**
- A PT exercise added late in the day shows as Missed once its time has passed.
- The summary's `. ${note}` reads oddly if the note already ends in punctuation.
- `snack-am`'s rest-day entry duplicates its game-day entry.
- `hasRecheckPanel` matches any item of kind "appointment" (only the recheck is one today).
- Answering Yes on the recheck writes a done check-in for an item that then vanishes (harmless).
- `feelDrafts` are keyed by item id only (moot while the feel panel renders only today's items).
- Test gaps:
  - the reminders.js ping-once rule for optional items (step D adds a ping-once test for water checks only)
  - the null-injury "Start" summary and the PT add no-op
  - closing the recheck panel, the `<= dateStr` rejection, and the recheck leaving today after Yes
  - pain 0 and pain ≤ 3 (no warning, no toast), and the rising-week toast branch
  - the `liftDay` test helper only reloads when the lift is absent
  - the "seeded" check relies on a fresh profile having no `coach-injury` (add a comment)

**Backup and updates (step 0)**
- `save_backup` with a null `p_code` or `p_data` hits a NOT NULL error instead of a friendly message. There's no write quota per anonymous user, and `load_backup` doesn't normalize the code (the client always sends normalized codes). These need a migration and `~/bin/supabase.exe db push` (dry-run first).
- A raw Postgrest `err.message` can be long in the status line.
- The import status goes to the restore card whenever that card is visible.
- `preparedExport` has no expiry (a stale snapshot if data changes between the two taps).
- An update reload can drop half-typed input on deploy days. (Workout mode is immune: it saves on every keystroke.)
- The `.code-form` submit styling duplicates `.pill-btn` (needed to beat the global `button[type=submit]`).
- Test and tooling gaps:
  - run.py prints the em dashes in FAIL lines as replacement characters in Git Bash.
  - run.py's index regex only matches double-quoted `src`/`href`.
  - The sw.js static checks are substring checks.
  - run.py's `main()` reuses the passed/total names.
  - `tests/ui/updates.js` calls `applyPendingUpdate` directly, so the save/discard wiring isn't exercised by a click.
  - `tests/ui/backup.js` doesn't probe the 30–60 s window, the visibility-hidden upload or the retry timer, and its 61 s minute-rule check has about 1 s of margin.
  - `restore.js` doesn't assert that the code is kept or that the reload happens on the Backup-card path.
  - There are no tests for import cancel, the download fallback or the Preparing… state, or for `validBackup` with non-string values, empty keys or a photo missing its id.
