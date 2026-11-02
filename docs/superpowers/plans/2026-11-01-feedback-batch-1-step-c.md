# Feedback batch 1, step C: savings and energy drinks → coffee — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show in dollars what quitting Zyn and cutting back on drinks, meals out and energy drinks is saving against Sean's old habits, and be honest about it: going over a baseline shows as a loss. Add the C4 → caramel iced latte swap: three new foods, two one-tap tiles on the + sheet, and an "Energy drinks → coffee" card. Ships as v37.

**Architecture:** All money math goes in a new DOM-free `savings-core.js`: settings cleaning, which days count, meal-out detection, `savingsFor(range, data, settings)`, weekly series, money formatting and the energy/coffee counts. `tests/savings-core.test.html` tests it. A new `savings.js` holds the UI: the Energy drinks → coffee card, the Today chip and drawer, and Progress → Savings with weekly bars and the settings card. `food.js` gets meal prices (the tray's "Paid $" field and the entry panel field), stored in `food-meal-costs`, plus a nutrition form for the three habit drinks. `coach.js`'s Habits "Saved" tile reads `zynSavings` from `savings-core.js`, so the hard-coded can constants go away.

**Tech Stack:** Plain HTML/CSS/JS, no build, no Node. Logic tests: `python tests/run.py` (headless Edge runs `tests/*.test.html`). Prefix it with `PYTHONIOENCODING=utf-8`, because run.py crashes printing "↑" otherwise. UI tests: `python .claude/skills/phone-preview/preview.py --interact tests/ui/<name>.js` (light, and again with `--dark`).

**Spec:** `docs/superpowers/specs/2026-10-15-feedback-batch-1-design.md`, sections **"C1. Savings (revised in Q&A 2026-11-01)"** and **"C2. Energy drinks → coffee (revised in Q&A 2026-11-01)"**, plus "Data changes" and "Order and verification".

## Global Constraints

- Read `CLAUDE.md` and `.claude/skills/phone-preview/SKILL.md` first.
- **Commits:** ask Sean before every `git commit` and `git push`, unless he has approved per-task commits for this plan. A push always needs his yes. Implementers don't touch the progress logs; Task 5 writes them.
- **Cache:** `sw.js` `CACHE_NAME` and `version.js` `APP_VERSION` move together to **37** in Task 1. Leave them alone after that, because the whole step ships as one deploy. Each new app file goes into `sw.js` `ASSETS` and `index.html` in the task that creates it (`savings-core.js` in Task 1, `savings.js` in Task 2). The `tests/run.py` static checks enforce both.
- **Line endings:** every existing file in this repo is checked out CRLF (`core.autocrlf=true`). Git Bash `sed -i` strips CRLF, so edit with Edit or Python, never `sed -i`. New files are whatever the Write tool produces (LF). Don't convert them; git normalizes them on commit.
- **Style:** short `/* */` why-comments, the `el()`, `loadJSON` and `saveJSON` helpers (coach.js), `showToast`, `haptic`, `formatDate`, `fmt`, `fmtQty`, and no new globals beyond the names listed in each task's Interfaces.
- **Tests reach app code through `app()`.** Only function declarations are `window` properties. Top-level `const`s such as `SAVINGS_DEFAULTS` are not, so UI scripts call functions like `app().savingsFor(...)`.
- **Spec C1 baselines (defaults):** Zyn 8 pouches/day, 15 per can, $5.50 a can. Drinks 13.5 a week at $9. Meals out 4.5 a week at $13.50 (the default meal price). Energy drinks 7 a week at $2.50. Coffee prices are per food: homemade caramel iced latte $1.00, Dunkin' caramel iced latte (medium) $5.00. All are editable.
- **Spec C1 day rules:** Zyn counts every day from the taper start date. Alcohol, eating out and energy drinks count only days whose food log is closed (`food-days[date].complete`), from the savings start date (`savings-start`, default = the earliest closed day, or today if there is none). Daily baseline = weekly baseline ÷ 7. No day after today ever counts.
- **Spec C1 math per day:** Zyn = max(0, baseline − pouches) / per-can × can price (the only clamped line). Alcohol = (daily baseline − drinks) × $9, where drinks = the sum of servings of entries with `n.alcohol > 0`. Eating out = daily baseline × $13.50 − the sum of each meal out's cost. Energy = (daily baseline − energy drinks) × $2.50 − the cost of each coffee. Totals are sums of days. Negative figures show as "−$X" (U+2212 minus), never floored.
- **Spec C1 meal out:** a distinct `mealGroup` (an entry without one is its own meal) that contains a chain item (`group: "chain"`) or a takeout preset (`ref.takeout`). Entries tagged `habit: "energy"` or `habit: "coffee"` never make a meal out. A meal's cost is the price Sean entered, else the default meal price. One meal group has one price, stored in `food-meal-costs` as `{ [mealGroup or entry id]: dollars }`.
- **Backup:** `savings-settings` and `savings-start` match the existing `savings-` prefix, and `food-meal-costs` matches `food-` (`backup-core.js` line 8). No backup change is needed.
- The browser in tests uses the real date, so UI tests compute expected money with `app().savingsFor(...)` rather than hard-coding dollars.

## Decisions beyond the spec (confirm with Sean when he reviews this plan)

1. **The savings start date gates only the food-log lines.** Zyn keeps counting from the taper start, as it does now, so its past days don't vanish.
2. **A saved meal with a chain food in it counts as a meal out** (for example "My Chipotle order"). Saved meals are logged as one entry with `ref.meal`, so this is the only way they can count.
3. **The tray's "Paid $" field shows only when the tray would make a meal out.** A tray holding only a Dunkin' latte doesn't show it, because the latte's price comes from its food. The same rule decides whether the entry panel shows "Paid for this meal".
4. **A typed $0 counts** (a free meal). Blank means the default. A non-blank invalid price (negative, over $1,000, not a number) is ignored.
5. **The Today chip reads "−$X this month" when the month is negative**, instead of "−$X saved this month".
6. **Money shows in whole dollars.** Prices show cents only when they aren't whole ("× $9", "$5.50 a can").
7. **Coffee prices are a `price` field on the library food.** They're edited on the Savings settings card. An edited price survives seed merges, because stored fields win.
8. **Nutrition edits for the three habit drinks happen in their entry panel.** A "Nutrition per serving" form updates the food (so future logs use it) and that entry. There is no general food editor.
9. **The label numbers differ a little from the spec's guess.** C4 is **5 kcal** (the spec expected 0). The numbers come from the official 16 oz can label image on cellucor.com, read 2026-11-01: 5 kcal, 0 g fat, carbs, sugar and protein, and 0 mg sodium, sweetened with sucralose and acesulfame K. The label read was the Strawberry Burst flavor's. The Dunkin' latte is the **Caramel Swirl Iced Latte, medium, with whole milk** (Dunkin's default milk): 340 kcal, 11 g protein, 53 g carbs, 9 g fat, 0 g fiber, 52 g sugar of which 35 g added, and 190 mg sodium. That's from Dunkin's Nutrition Guide PDF linked on dunkindonuts.com, updated 2026-09-21. With skim milk it's 260 kcal and 0 g fat.
10. **Progress → Savings shows the last 8 weeks** in the weekly bars. Both the drawer and the view open on "This month".
11. **The energy-free streak counts every day, closed or not,** back to the savings start date. Today counts until a C4 is logged.
12. **Folded-in fix:** step B's "Ate at" bug. A time typed before midnight and logged after it used to land about 23 h in the future. It now lands on yesterday (Task 3 already rewrites `logTray`).
13. `pouchesAvoided` and `BASELINE_POUCHES_PER_DAY` are removed from `coach-core.js`, and `COST_PER_CAN`/`POUCHES_PER_CAN` from `coach.js`. `zynSavings` replaces them.
14. **The Habits "Saved" tile is the all-time Zyn figure only** (it sits on the Zyn card). The full total lives on the Savings view.

## Review Focus

1. **A day Sean forgot to close.** It must not count as spending nothing, and un-closing a day must take it back out. Pinned in Task 1 ("open day not counted") and Task 4 ("un-closing today drops the food lines").
2. **A Dunkin' latte bought alone or with food.** It's never a meal out by itself, but a tray that also has a chain sandwich is one. Pinned in Task 1 ("latte alone isn't a meal out", "latte + sandwich is one meal") and Task 3 ("latte-only tray: no Paid field").
3. **Undo after logging a priced tray.** The price must go too, so it can't attach to anything later. Pinned in Task 3 ("undo removes the price").
4. **Blank, negative or junk settings.** Never NaN, never a crash. Blank falls back to the default and values are clamped. Pinned in Task 1 ("settings cleaned") and Task 4 ("blank field shows the default", "no NaN").
5. **Going over a baseline.** Negative lines show "−$X" and the chip never reads "$-5". Pinned in Task 1 ("formatMoney") and Task 4 ("negative drinks row", "chip sign").

---

## Pre-flight

- [ ] `git status`: clean, on `main` at `9f518dd` or later. (`main` is 1 commit ahead of `origin/main`: the revised step C spec. That's expected.)
- [ ] `PYTHONIOENCODING=utf-8 python tests/run.py`: expect static 4/4, backup-core 38/38, coach-core 87/87, food-core 194/194, injury 60/60 and lift-core 71/71, exit code 0. Note the counts.
- [ ] Ask Sean whether the step T phone check turned up anything (beep, lock during rest, screen staying on, the ankle check-in, "Last:" on a repeat day). Add any reported problem as a small fix to the task that touches that file, or as a Task 4.5 if it touches `lift.js` only.
- [ ] `git switch -c batch1-stepC`

---

### Task 1: Savings logic, Zyn tile and v37

**Files:**
- Create: `savings-core.js`, `tests/savings-core.test.html`
- Modify: `index.html` (script tag after `lift-core.js`), `sw.js` (line 1 → `weight-tracker-v37`; `ASSETS` gains `"./savings-core.js"` after `"./lift-core.js"`), `version.js` (`APP_VERSION = 37`), `coach-core.js` (delete line 265 `BASELINE_POUCHES_PER_DAY`, delete `pouchesAvoided` at ~305–312, drop it from the export list at ~429), `tests/coach-core.test.html` (delete the "avoided 2 days" line, ~48), `coach.js` (delete lines 34–35; change the tiles at ~539–548)

**Interfaces:**
- Consumes: `shiftDate`, `parseLocalDate` (coach-core.js), `weekDates` (food-core.js).
- Produces (all global, pure):
  - `SAVINGS_SETTINGS_KEY = "savings-settings"`, `SAVINGS_START_KEY = "savings-start"`, `SAVINGS_DEFAULTS`
  - `savingsSettings(stored) -> { zyn: { perDay, perCan, canPrice }, alcohol: { perWeek, price }, mealsOut: { perWeek, price }, energy: { perWeek, price } }`
  - `savingsStartDate(stored, days, todayStr) -> "YYYY-MM-DD"`
  - `indexById(list) -> { [id]: item }`, `entryFood(entry, byId) -> food|null`, `entryHabit(entry, byId) -> "energy"|"coffee"|null`
  - `isMealOutEntry(entryOrTrayItem, byId, mealsById) -> boolean` (reads only `ref`, so tray items work too), `mealKey(entry) -> mealGroup || id`
  - `zynSavings(range, taperStart, pouches, settings) -> { days, baseline, actual, avoided, dollars }`
  - `savingsFor(range, data, settings) -> { zyn, alcohol, eatingOut, energy, total, detail }`. `range = { from: "YYYY-MM-DD"|null, to }`. `data = { log, days, library, meals, costs, pouches, taperStart, savingsStart, today }`. `detail.alcohol = { days, baseline, actual, dollars }`, `detail.eatingOut = { days, baseline, actual, over, spent, dollars }`, `detail.energy = { days, baseline, actual, coffees, coffeeCost, dollars }`, `detail.zyn` = the `zynSavings` shape.
  - `savingsRange("week"|"month"|"all", todayStr) -> range`, `savingsByWeek(weeks, data, settings) -> [{ from, zyn, alcohol, eatingOut, energy, total }]` (oldest first)
  - `formatMoney(x) -> "$12" | "−$4"`, `parseMoney(text) -> number|null`, `priceText(p) -> "$9" | "$5.50"`, `savingsLines(result, settings) -> { zyn, alcohol, eatingOut, energy }` (strings)

- [ ] **Step 1: Write the failing tests.** Create `tests/savings-core.test.html`:

```html
<!DOCTYPE html>
<html><body><pre id="out"></pre>
<script src="test-utils.js"></script>
<script src="../coach-core.js"></script>
<script src="../food-data.js"></script>
<script src="../food-core.js"></script>
<script src="../savings-core.js"></script>
<script>
run(() => {
  const LIB = [
    { id: "cfa", group: "chain" },
    { id: "dunkin", group: "chain", habit: "coffee", price: 5 },
    { id: "home", habit: "coffee", price: 1 },
    { id: "c4", habit: "energy" },
    { id: "banana" },
    { id: "beer" },
  ];
  const MEALS = [
    { id: "meal-chipotle", items: [{ foodId: "cfa", servings: 1 }] },
    { id: "meal-shake", items: [{ foodId: "banana", servings: 1 }] },
  ];
  let nid = 0;
  const entry = (date, ref, extra = {}) => ({ id: `e${++nid}`, date, servings: 1, n: { kcal: 100, alcohol: 0 }, ref, ...extra });
  const beer = (date, servings) => entry(date, { food: "beer" }, { servings, n: { kcal: 95, alcohol: 11 } });
  const closed = (...dates) => Object.fromEntries(dates.map((d) => [d, { complete: true, at: 0 }]));
  const base = (over) => ({ log: [], days: {}, library: LIB, meals: MEALS, costs: {}, pouches: {}, taperStart: null, savingsStart: "2026-11-02", today: "2026-11-08", ...over });
  const ALL = { from: null, to: "2026-11-08" };
  const byId = indexById(LIB);
  const mealsById = indexById(MEALS);

  // ---- settings ----
  eq("defaults", savingsSettings(null), {
    zyn: { perDay: 8, perCan: 15, canPrice: 5.5 }, alcohol: { perWeek: 13.5, price: 9 },
    mealsOut: { perWeek: 4.5, price: 13.5 }, energy: { perWeek: 7, price: 2.5 } });
  eq("settings cleaned: strings, clamps, blanks, junk", savingsSettings({ zyn: { perDay: "10", perCan: 0, canPrice: -2 }, alcohol: { perWeek: "", price: "abc" }, energy: { perWeek: 500 } }), {
    zyn: { perDay: 10, perCan: 1, canPrice: 0 }, alcohol: { perWeek: 13.5, price: 9 },
    mealsOut: { perWeek: 4.5, price: 13.5 }, energy: { perWeek: 100, price: 2.5 } });
  eq("cleaning is stable", savingsSettings(savingsSettings({ zyn: { perDay: 3 } })), savingsSettings({ zyn: { perDay: 3 } }));

  // ---- start date ----
  const days = { "2026-11-04": { complete: true }, "2026-11-02": { complete: true }, "2026-10-01": { complete: false } };
  eq("stored start wins", savingsStartDate("2026-11-03", days, "2026-11-08"), "2026-11-03");
  eq("default = earliest closed day", savingsStartDate(null, days, "2026-11-08"), "2026-11-02");
  eq("junk stored start ignored", savingsStartDate("soon", days, "2026-11-08"), "2026-11-02");
  eq("no closed days: today", savingsStartDate(null, {}, "2026-11-08"), "2026-11-08");

  // ---- Zyn ----
  const zyn = zynSavings({ from: null, to: "2026-11-03" }, "2026-11-02", { "2026-11-02": 6, "2026-11-03": 10 }, null);
  eq("Zyn counts", [zyn.days, zyn.baseline, zyn.actual, zyn.avoided], [2, 16, 16, 2]);
  near("Zyn dollars: clamped per day, 8/day, $5.50 per 15", zyn.dollars, 2 / 15 * 5.5, 1e-9);
  near("Zyn ignores closed days and the savings start", savingsFor({ from: null, to: "2026-11-03" }, base({ taperStart: "2026-11-02", pouches: { "2026-11-02": 6, "2026-11-03": 10 }, savingsStart: "2026-11-05", today: "2026-11-03" }), null).zyn, 2 / 15 * 5.5, 1e-9);
  eq("no taper: 0", zynSavings(ALL, null, {}, null).dollars, 0);
  eq("taper in the future: 0", zynSavings({ from: null, to: "2026-11-03" }, "2026-11-09", {}, null).days, 0);
  eq("range start trims Zyn", zynSavings({ from: "2026-11-03", to: "2026-11-03" }, "2026-11-02", {}, null).avoided, 8);

  // ---- alcohol + closed-day gating ----
  const drinks = base({ days: closed("2026-11-02", "2026-11-09"), log: [beer("2026-11-02", 2), beer("2026-11-02", 1), beer("2026-11-03", 4), beer("2026-11-09", 5)] });
  const a = savingsFor(ALL, drinks, null);
  eq("open day not counted, future day not counted", [a.detail.alcohol.days, a.detail.alcohol.actual], [1, 3]);
  near("alcohol over baseline is negative", a.alcohol, (13.5 / 7 - 3) * 9, 1e-9);
  near("empty closed day: meals-out baseline saved", a.eatingOut, 4.5 / 7 * 13.5, 1e-9);
  near("empty closed day: energy baseline saved", a.energy, 2.5, 1e-9);
  near("total is the sum, not floored", a.total, (13.5 / 7 - 3) * 9 + 4.5 / 7 * 13.5 + 2.5, 1e-9);
  eq("days before the savings start don't count", savingsFor(ALL, { ...drinks, savingsStart: "2026-11-03" }, null).detail.alcohol.days, 0);
  eq("range start trims food days", savingsFor({ from: "2026-11-03", to: "2026-11-08" }, drinks, null).detail.alcohol.days, 0);
  near("settings apply", savingsFor(ALL, drinks, { alcohol: { price: 10 } }).alcohol, (13.5 / 7 - 3) * 10, 1e-9);

  // ---- eating out ----
  const d4 = "2026-11-04";
  const outLog = [
    entry(d4, { food: "cfa" }, { mealGroup: "g1" }), entry(d4, { food: "banana" }, { mealGroup: "g1" }),
    entry(d4, { takeout: "pizza", size: "M" }),
    entry(d4, { meal: "meal-chipotle", addons: [] }),
    entry(d4, { meal: "meal-shake", addons: [] }),
    entry(d4, { food: "dunkin" }, { mealGroup: "g3" }),
    entry(d4, { food: "dunkin" }, { mealGroup: "g2" }), entry(d4, { food: "cfa" }, { mealGroup: "g2" }),
  ];
  const out = savingsFor(ALL, base({ days: closed(d4), log: outLog, costs: { g1: 20 }, savingsStart: d4 }), null);
  eq("meal groups counted once; latte alone isn't a meal out; latte + sandwich is one meal", out.detail.eatingOut.actual, 4);
  near("entered price + default for the rest", out.detail.eatingOut.spent, 20 + 13.5 * 3, 1e-9);
  near("meals out over baseline is negative", out.eatingOut, 4.5 / 7 * 13.5 - 60.5, 1e-9);
  near("over baseline count", out.detail.eatingOut.over, 4 - 4.5 / 7, 1e-9);
  near("a $0 price counts", savingsFor(ALL, base({ days: closed(d4), log: outLog, costs: { g1: 0 }, savingsStart: d4 }), null).detail.eatingOut.spent, 40.5, 1e-9);
  near("Dunkin' lattes cost on the energy line", out.energy, 2.5 - 10, 1e-9);

  // ---- energy drinks and coffee ----
  const d5 = "2026-11-05";
  const d6 = "2026-11-06";
  const en = savingsFor(ALL, base({ days: closed(d5, d6), savingsStart: d5, log: [
    entry(d5, { food: "c4" }, { servings: 2 }), entry(d5, { food: "home" }), entry(d5, { food: "dunkin" }, { mealGroup: "g9" }),
    entry(d6, { food: "home" }),
  ] }), null);
  eq("energy counts", [en.detail.energy.actual, en.detail.energy.coffees, en.detail.energy.coffeeCost], [2, 3, 7]);
  near("C4 day negative, homemade day saves", en.energy, ((1 - 2) * 2.5 - 6) + (2.5 - 1), 1e-9);
  near("coffee with no price costs 0", savingsFor(ALL, base({ days: closed(d5), savingsStart: d5, library: [{ id: "home", habit: "coffee" }], log: [entry(d5, { food: "home" })] }), null).energy, 2.5, 1e-9);

  // ---- meal-out detection on its own (tray items have no id or date) ----
  eq("isMealOutEntry", [
    { ref: { food: "cfa" } }, { ref: { food: "dunkin" } }, { ref: { takeout: "pizza", size: "S" } },
    { ref: undefined }, { ref: { meal: "meal-chipotle" } }, { ref: { meal: "meal-shake" } }, { ref: { food: "gone" } },
  ].map((x) => isMealOutEntry(x, byId, mealsById)), [true, false, true, false, true, false, false]);
  eq("mealKey", [mealKey({ id: "e1", mealGroup: "g1" }), mealKey({ id: "e2" })], ["g1", "e2"]);
  eq("entryHabit", [entryHabit({ ref: { food: "c4" } }, byId), entryHabit({ ref: { food: "cfa" } }, byId), entryHabit({ ref: { takeout: "x" } }, byId)], ["energy", null, null]);

  // ---- ranges and weeks ----
  eq("ranges", ["week", "month", "all"].map((k) => savingsRange(k, "2026-11-08")), [
    { from: "2026-11-02", to: "2026-11-08" }, { from: "2026-11-01", to: "2026-11-08" }, { from: null, to: "2026-11-08" }]);
  const weeks = savingsByWeek(2, drinks, null);
  eq("weeks start on Mondays, oldest first", weeks.map((w) => w.from), ["2026-10-26", "2026-11-02"]);
  eq("a week only holds its own days", [weeks[0].alcohol, weeks[1].alcohol < 0], [0, true]);

  // ---- money text ----
  eq("formatMoney", [12.4, -3.6, -0.4, 1234, 0].map(formatMoney), ["$12", "−$4", "$0", "$1,234", "$0"]);
  eq("parseMoney", ["", " 12.346 ", "-1", "abc", "0", "2000", "18.5"].map(parseMoney), [null, 12.35, null, null, 0, null, 18.5]);
  eq("priceText", [9, 5.5, 13.5, 0].map(priceText), ["$9", "$5.50", "$13.50", "$0"]);
  eq("lines: drinks over, no meals, energy saved", savingsLines(a, null), {
    zyn: "Starts with your taper",
    alcohol: "1.1 drinks over baseline × $9",
    eatingOut: "0 meals out · baseline 0.6",
    energy: "1 energy drink avoided",
  });
  eq("lines: Zyn", savingsLines(savingsFor({ from: null, to: "2026-11-03" }, base({ taperStart: "2026-11-02", pouches: { "2026-11-02": 6, "2026-11-03": 10 }, today: "2026-11-03" }), null), null).zyn, "2 pouches avoided · $5.50 a can");
  eq("lines: meals over and coffees", [savingsLines(out, null).eatingOut, savingsLines(out, null).energy], ["4 meals out, 3.4 over baseline", "1 energy drink avoided · 2 coffees $10"]);
  eq("lines: no closed days", savingsLines(savingsFor(ALL, base({}), null), null).alcohol, "No closed food-log days yet");
});
</script>
</body></html>
```

- [ ] **Step 2: Run the tests and confirm they fail.** Run: `PYTHONIOENCODING=utf-8 python tests/run.py`. Expected: savings-core reports an ERROR (`indexById is not defined`), and the other pages pass.

- [ ] **Step 3: Write `savings-core.js`:**

```js
/* Savings core: what quitting or cutting back saves against Sean's old
   habits, in dollars. Every line tells the truth: going over a baseline
   costs money here instead of being hidden (only Zyn is clamped per
   day). DOM-free like coach-core, so it's tested on its own; savings.js
   is the UI. Uses shiftDate/parseLocalDate (coach-core) and weekDates
   (food-core). */

const SAVINGS_SETTINGS_KEY = "savings-settings";
const SAVINGS_START_KEY = "savings-start";
const SAVINGS_DEFAULTS = {
  zyn: { perDay: 8, perCan: 15, canPrice: 5.5 },
  alcohol: { perWeek: 13.5, price: 9 },
  mealsOut: { perWeek: 4.5, price: 13.5 },
  energy: { perWeek: 7, price: 2.5 },
};
const SAVINGS_LIMITS = { perDay: [0, 100], perCan: [1, 100], perWeek: [0, 100], canPrice: [0, 1000], price: [0, 1000] };

const laterDate = (a, b) => (a && a > b ? a : b);

/* Stored settings with every field cleaned: blank or junk takes the
   default, numbers are clamped, so the UI never shows NaN. */
function savingsSettings(stored) {
  const out = {};
  for (const [cat, fields] of Object.entries(SAVINGS_DEFAULTS)) {
    out[cat] = {};
    for (const [key, def] of Object.entries(fields)) {
      const raw = stored && stored[cat] ? stored[cat][key] : undefined;
      const x = raw === "" || raw === null || raw === undefined ? NaN : Number(raw);
      const [lo, hi] = SAVINGS_LIMITS[key];
      out[cat][key] = Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def;
    }
  }
  return out;
}

/* First day the food-log lines count: the stored start, else the
   earliest closed day, else today. */
function savingsStartDate(stored, days, todayStr) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(stored || "")) return stored;
  const closed = Object.keys(days).filter((d) => days[d] && days[d].complete).sort();
  return closed[0] || todayStr;
}

function indexById(list) {
  return Object.fromEntries(list.map((x) => [x.id, x]));
}

/* The library food behind an entry (or tray item), or null for quick
   adds, takeout and saved meals. */
function entryFood(entry, byId) {
  return entry.ref && entry.ref.food ? byId[entry.ref.food] || null : null;
}

function entryHabit(entry, byId) {
  const food = entryFood(entry, byId);
  return food && food.habit ? food.habit : null;
}

/* Restaurant food: a chain item, a takeout preset, or a saved meal with
   a chain item in it. Energy drinks and coffees never count, even from
   a chain (a Dunkin' latte isn't a restaurant meal). */
function isMealOutEntry(entry, byId, mealsById) {
  if (entryHabit(entry, byId)) return false;
  const ref = entry.ref || {};
  if (ref.takeout) return true;
  const food = entryFood(entry, byId);
  if (food) return food.group === "chain";
  const meal = ref.meal && mealsById[ref.meal];
  return Boolean(meal && meal.items.some((p) => byId[p.foodId] && byId[p.foodId].group === "chain"));
}

/* One meal = one tray log (its meal group); an entry logged on its own
   is its own meal. Prices in food-meal-costs use the same key. */
function mealKey(entry) {
  return entry.mealGroup || entry.id;
}

/* Zyn: every day from the taper start, clamped at 0 per day. */
function zynSavings(range, taperStart, pouches, settings) {
  const s = savingsSettings(settings);
  const out = { days: 0, baseline: 0, actual: 0, avoided: 0, dollars: 0 };
  if (!taperStart) return out;
  for (let d = laterDate(range.from, taperStart); d <= range.to; d = shiftDate(d, 1)) {
    const used = pouches[d] || 0;
    out.days++;
    out.baseline += s.zyn.perDay;
    out.actual += used;
    out.avoided += Math.max(0, s.zyn.perDay - used);
  }
  out.dollars = (out.avoided / s.zyn.perCan) * s.zyn.canPrice;
  return out;
}

/* One closed day's food-log counts. */
function foodDaySavings(entries, byId, mealsById, costs, s) {
  let drinks = 0;
  let energy = 0;
  let coffees = 0;
  let coffeeCost = 0;
  const meals = new Map(); // meal key -> what it cost
  for (const e of entries) {
    if (e.n && e.n.alcohol > 0) drinks += e.servings;
    const habit = entryHabit(e, byId);
    if (habit === "energy") energy += e.servings;
    if (habit === "coffee") {
      coffees += e.servings;
      coffeeCost += e.servings * (Number(entryFood(e, byId).price) || 0);
    }
    if (isMealOutEntry(e, byId, mealsById)) {
      const key = mealKey(e);
      if (!meals.has(key)) meals.set(key, Number.isFinite(costs[key]) ? costs[key] : s.mealsOut.price);
    }
  }
  let spent = 0;
  for (const cost of meals.values()) spent += cost;
  return { drinks, energy, coffees, coffeeCost, mealsOut: meals.size, spent };
}

/* Dollars per line and the total for a date range (from null = all
   time), plus `detail`: the counts behind each figure. Days after
   data.today never count. */
function savingsFor(range, data, settings) {
  const s = savingsSettings(settings);
  const to = range.to < data.today ? range.to : data.today;
  const zyn = zynSavings({ from: range.from, to }, data.taperStart, data.pouches, s);
  const byId = indexById(data.library);
  const mealsById = indexById(data.meals);
  const start = laterDate(range.from, data.savingsStart);
  const byDate = {};
  for (const e of data.log) {
    if (e.date >= start && e.date <= to) (byDate[e.date] = byDate[e.date] || []).push(e);
  }
  const alcohol = { days: 0, baseline: 0, actual: 0, dollars: 0 };
  const eatingOut = { days: 0, baseline: 0, actual: 0, over: 0, spent: 0, dollars: 0 };
  const energy = { days: 0, baseline: 0, actual: 0, coffees: 0, coffeeCost: 0, dollars: 0 };
  // Only closed days: a day Sean forgot to log isn't a day he spent nothing.
  for (const d of Object.keys(data.days)) {
    if (!(data.days[d] && data.days[d].complete) || d < start || d > to) continue;
    const f = foodDaySavings(byDate[d] || [], byId, mealsById, data.costs, s);
    alcohol.days++;
    alcohol.baseline += s.alcohol.perWeek / 7;
    alcohol.actual += f.drinks;
    eatingOut.days++;
    eatingOut.baseline += s.mealsOut.perWeek / 7;
    eatingOut.actual += f.mealsOut;
    eatingOut.spent += f.spent;
    energy.days++;
    energy.baseline += s.energy.perWeek / 7;
    energy.actual += f.energy;
    energy.coffees += f.coffees;
    energy.coffeeCost += f.coffeeCost;
  }
  alcohol.dollars = (alcohol.baseline - alcohol.actual) * s.alcohol.price;
  eatingOut.over = Math.max(0, eatingOut.actual - eatingOut.baseline);
  eatingOut.dollars = eatingOut.baseline * s.mealsOut.price - eatingOut.spent;
  energy.dollars = (energy.baseline - energy.actual) * s.energy.price - energy.coffeeCost;
  const lines = { zyn: zyn.dollars, alcohol: alcohol.dollars, eatingOut: eatingOut.dollars, energy: energy.dollars };
  return {
    ...lines,
    total: lines.zyn + lines.alcohol + lines.eatingOut + lines.energy,
    detail: { zyn, alcohol, eatingOut, energy },
  };
}

function savingsRange(kind, todayStr) {
  if (kind === "week") return { from: weekDates(todayStr)[0], to: todayStr };
  if (kind === "month") return { from: `${todayStr.slice(0, 7)}-01`, to: todayStr };
  return { from: null, to: todayStr };
}

/* The last `weeks` Monday-to-Sunday weeks, ending with this one. */
function savingsByWeek(weeks, data, settings) {
  const monday = weekDates(data.today)[0];
  return Array.from({ length: weeks }, (_, i) => {
    const from = shiftDate(monday, -7 * (weeks - 1 - i));
    const r = savingsFor({ from, to: shiftDate(from, 6) }, data, settings);
    return { from, zyn: r.zyn, alcohol: r.alcohol, eatingOut: r.eatingOut, energy: r.energy, total: r.total };
  });
}

/* Whole dollars with a real minus sign; a rounded -0 shows as $0. */
function formatMoney(x) {
  const r = Math.round(x);
  return r < 0 ? `−$${(-r).toLocaleString()}` : `$${r.toLocaleString()}`;
}

/* A typed price: blank or invalid -> null, else dollars to the cent
   (0 to 1,000). */
function parseMoney(text) {
  const t = String(text ?? "").trim();
  if (!t) return null;
  const x = Number(t);
  return Number.isFinite(x) && x >= 0 && x <= 1000 ? Math.round(x * 100) / 100 : null;
}

function priceText(p) {
  return Number.isInteger(p) ? `$${p}` : `$${p.toFixed(2)}`;
}

function countText(x) {
  const r = Math.round(x * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function countOf(x, one, many) {
  return `${countText(x)} ${Math.round(x * 10) / 10 === 1 ? one : many}`;
}

/* The "how it's worked out" line under each figure. */
function savingsLines(result, settings) {
  const s = savingsSettings(settings);
  const { zyn, alcohol, eatingOut, energy } = result.detail;
  const none = "No closed food-log days yet";
  const drinksLeft = alcohol.baseline - alcohol.actual;
  const energyLeft = energy.baseline - energy.actual;
  const coffees = energy.coffees ? ` · ${countOf(energy.coffees, "coffee", "coffees")} ${priceText(Math.round(energy.coffeeCost * 100) / 100)}` : "";
  return {
    zyn: zyn.days ? `${countOf(zyn.avoided, "pouch", "pouches")} avoided · ${priceText(s.zyn.canPrice)} a can` : "Starts with your taper",
    alcohol: !alcohol.days ? none : drinksLeft >= 0
      ? `${countOf(drinksLeft, "drink", "drinks")} avoided × ${priceText(s.alcohol.price)}`
      : `${countOf(-drinksLeft, "drink", "drinks")} over baseline × ${priceText(s.alcohol.price)}`,
    eatingOut: !eatingOut.days ? none : eatingOut.over > 0
      ? `${countOf(eatingOut.actual, "meal", "meals")} out, ${countText(eatingOut.over)} over baseline`
      : `${countOf(eatingOut.actual, "meal", "meals")} out · baseline ${countText(eatingOut.baseline)}`,
    energy: !energy.days ? none : (energyLeft >= 0
      ? `${countOf(energyLeft, "energy drink", "energy drinks")} avoided`
      : `${countOf(-energyLeft, "energy drink", "energy drinks")} over baseline`) + coffees,
  };
}

if (typeof module !== "undefined") {
  module.exports = {
    SAVINGS_DEFAULTS, savingsSettings, savingsStartDate, indexById, entryFood, entryHabit, isMealOutEntry, mealKey,
    zynSavings, savingsFor, savingsRange, savingsByWeek, formatMoney, parseMoney, priceText, savingsLines,
  };
}
```

- [ ] **Step 4: Wire up the file and the version.** In `index.html`, add `<script src="savings-core.js"></script>` right after the `lift-core.js` tag. In `sw.js`, set line 1 to `const CACHE_NAME = "weight-tracker-v37";` and add `"./savings-core.js",` after `"./lift-core.js",` in `ASSETS`. In `version.js`, set `APP_VERSION = 37;`.

- [ ] **Step 5: Replace the hard-coded Zyn math.** In `coach-core.js`, delete `const BASELINE_POUCHES_PER_DAY = 7.5;` and the whole `pouchesAvoided` function, and remove `pouchesAvoided, ` from the export list. In `tests/coach-core.test.html`, delete the `eq("avoided 2 days", ...)` line. In `coach.js`, delete `const COST_PER_CAN = 5.5;` and `const POUCHES_PER_CAN = 15;`, then change `renderHabits`:

```js
  const streak = nicotineFreeStreak(start, counts, today);
  // Same baseline and can price as the Savings view (savings-core).
  const zyn = zynSavings({ from: null, to: today }, start, counts, loadJSON(SAVINGS_SETTINGS_KEY, null));
  const resisted = logs.filter((l) => l.type === "craving" && l.resisted).length;
  const grid = document.getElementById("habit-stats");
  grid.innerHTML = "";
  for (const tile of [
    { label: "Nicotine-free days", value: `${streak}` },
    { label: "Pouches avoided", value: `${Math.round(zyn.avoided)}` },
    { label: "Saved", value: formatMoney(zyn.dollars) },
    { label: "Cravings resisted", value: `${resisted}` },
  ]) {
```

- [ ] **Step 6: Run the tests.** Run `PYTHONIOENCODING=utf-8 python tests/run.py`. Expected: exit 0, with coach-core 86/86, savings-core all passing, and the rest at the pre-flight counts. Then run `python .claude/skills/phone-preview/preview.py --interact tests/ui/water-pouches.js --interact tests/ui/redesign.js`. Expected: PASS. If a check pinned the old "Saved" dollars, update the expected value to the new 8/day figure, and say so in the report.

- [ ] **Step 7: Commit (with Sean's approval).**

```bash
git add savings-core.js tests/savings-core.test.html index.html sw.js version.js coach-core.js coach.js tests/coach-core.test.html
git commit -m "Savings core: savingsFor with closed-day gating and honest negatives; Zyn tile reads it; v37"
```

---

### Task 2: C4 and caramel latte foods, + sheet tiles, Energy drinks → coffee card

**Files:**
- Create: `savings.js`, `tests/ui/energy-coffee.js`
- Modify: `food-data.js` (three seed foods), `savings-core.js` (habit counts), `tests/savings-core.test.html`, `index.html` (two `qa-tile`s, the energy card, the `savings.js` script tag after `lift.js`), `sw.js` (`ASSETS` gains `"./savings.js"` after `"./lift.js"`), `quickadd.js` (tile handler), `food.js` (nutrition form in `openEditEntry`, `refreshFood` hook), `coach.js` (`renderHabits` calls the card), `style.css`

**Interfaces:**
- Consumes: `entryHabit`, `indexById`, `savingsStartDate`, `SAVINGS_START_KEY` (Task 1), and `logFood`, `foodLog`, `foodLibrary`, `foodDays`, `foodNutrients`, `refreshFood`, `FOOD_LOG_KEY`, `FOOD_LIBRARY_KEY`, `updateEntry` (food.js).
- Produces:
  - Seed food ids `c4-energy`, `latte-homemade`, `dunkin-caramel-latte-m`. Library foods may carry `habit: "energy"|"coffee"` and `price` (dollars).
  - `habitCounts(log, library, dates) -> { energy, coffee }`, `energyWeek(log, library, todayStr) -> [{ date, energy, coffee }]` (7 days, oldest first), `energyFreeStreak(log, library, todayStr, startStr) -> number` (savings-core.js)
  - `renderEnergyCard()`, `renderSavingsViews()` (savings.js; Task 4 extends `renderSavingsViews`)
  - `logHabitDrink("energy"|"coffee")` (quickadd.js), `setFoodNutrition(foodId, patch)` (food.js)

- [ ] **Step 1: Write the failing logic tests.** Add to the end of the `run(() => { ... })` body in `tests/savings-core.test.html`:

```js
  // ---- step C2: seed foods ----
  const seed = Object.fromEntries(FOOD_SEED_LIBRARY.map((f) => [f.id, f]));
  const nums = (f) => ["kcal", "protein", "carbs", "fat", "fiber", "sugar", "addedSugar", "sodium"].map((k) => f.n[k]);
  eq("C4 from the label", [seed["c4-energy"].habit, seed["c4-energy"].processing, seed["c4-energy"].confidence, nums(seed["c4-energy"])],
    ["energy", "ultra", "exact", [5, 0, 0, 0, 0, 0, 0, 0]]);
  eq("homemade latte estimate", [seed["latte-homemade"].habit, seed["latte-homemade"].price, seed["latte-homemade"].processing, seed["latte-homemade"].confidence, nums(seed["latte-homemade"])],
    ["coffee", 1, "processed", "estimate", [180, 8, 24, 5, 0, 23, 11, 160]]);
  const dd = seed["dunkin-caramel-latte-m"];
  eq("Dunkin' latte from the guide", [dd.group, dd.habit, dd.price, dd.processing, dd.confidence, nums(dd)],
    ["chain", "coffee", 5, "ultra", "exact", [340, 11, 53, 9, 0, 52, 35, 190]]);
  eq("only these three have a habit", FOOD_SEED_LIBRARY.filter((f) => f.habit).map((f) => f.id).sort(), ["c4-energy", "dunkin-caramel-latte-m", "latte-homemade"]);

  // ---- step C2: habit counts and streak ----
  const hlog = [entry("2026-11-05", { food: "c4" }), entry("2026-11-06", { food: "home" }), entry("2026-11-07", { food: "dunkin" }, { servings: 2 }), entry("2026-11-07", { food: "cfa" })];
  eq("habitCounts", habitCounts(hlog, LIB, weekDates("2026-11-08")), { energy: 1, coffee: 3 });
  eq("energyWeek", energyWeek(hlog, LIB, "2026-11-08").map((d) => [d.date.slice(8), d.energy, d.coffee]),
    [["02", 0, 0], ["03", 0, 0], ["04", 0, 0], ["05", 1, 0], ["06", 0, 1], ["07", 0, 2], ["08", 0, 0]]);
  eq("streak: today counts, stops at the last C4", energyFreeStreak(hlog, LIB, "2026-11-08", "2026-11-01"), 3);
  eq("streak stops at the start date", energyFreeStreak(hlog, LIB, "2026-11-08", "2026-11-07"), 2);
  eq("streak: a C4 today = 0", energyFreeStreak([...hlog, entry("2026-11-08", { food: "c4" })], LIB, "2026-11-08", "2026-11-01"), 0);
```

- [ ] **Step 2: Run the tests and confirm they fail.** Run: `PYTHONIOENCODING=utf-8 python tests/run.py`. Expected: savings-core reports an ERROR or FAILs on the seed and `habitCounts` checks.

- [ ] **Step 3: Add the seed foods** to `food-data.js`. Put these right after the `light-beer` line:

```js
  // Energy drink -> coffee swap (step C2). C4 from the official 16 oz can
  // label (cellucor.com product image, read 2026-11-01): 5 kcal and zero
  // everything else; sucralose + acesulfame K make it ultra. The app
  // doesn't track caffeine (200 mg a can).
  { id: "c4-energy", habit: "energy", name: "C4 Energy (16 oz)", serving: "1 can (16 fl oz)", n: nut(5, 0, 0, 0, 0, 0, 0, 0), confidence: "exact", processing: "ultra" },
  // Sean's recipe, about $1: 16 oz glass, ½ cup cold brew concentrate,
  // ¾-1 cup 2% milk, 1 tbsp caramel sauce, ice.
  { id: "latte-homemade", habit: "coffee", price: 1, name: "Caramel iced latte (homemade)", serving: "16 oz glass", n: nut(180, 8, 24, 5, 0, 23, 11, 160), confidence: "estimate", processing: "processed" },
```

Then put this after the last `cfa-` line (`cfa-sweet-tea-l`):

```js
  // Dunkin' Nutrition Guide PDF (linked from dunkindonuts.com, updated
  // 2026-09-21): Caramel Swirl Iced Latte, medium, whole milk (the
  // default). A chain item, but a coffee, so never a meal out.
  { id: "dunkin-caramel-latte-m", group: "chain", habit: "coffee", price: 5, name: "Dunkin' caramel iced latte (medium)", serving: "medium, whole milk", n: nut(340, 11, 53, 9, 0, 52, 35, 190), confidence: "exact", processing: "ultra" },
```

- [ ] **Step 4: Add the habit counts** to `savings-core.js`, before the `module.exports` block, and add `habitCounts, energyWeek, energyFreeStreak` to the exports:

```js
/* Energy drinks and coffees logged on the given dates (servings). */
function habitCounts(log, library, dates) {
  const byId = indexById(library);
  const want = new Set(dates);
  const out = { energy: 0, coffee: 0 };
  for (const e of log) {
    if (!want.has(e.date)) continue;
    const habit = entryHabit(e, byId);
    if (habit) out[habit] += e.servings;
  }
  return out;
}

function energyWeek(log, library, todayStr) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = shiftDate(todayStr, i - 6);
    return { date, ...habitCounts(log, library, [date]) };
  });
}

/* Days without an energy drink, counted back from today and no earlier
   than the savings start. Today counts until one is logged. */
function energyFreeStreak(log, library, todayStr, startStr) {
  const byId = indexById(library);
  const hit = new Set(log.filter((e) => entryHabit(e, byId) === "energy").map((e) => e.date));
  let streak = 0;
  for (let d = todayStr; d >= startStr && !hit.has(d); d = shiftDate(d, -1)) streak++;
  return streak;
}
```

- [ ] **Step 5: Run the logic tests.** Run `PYTHONIOENCODING=utf-8 python tests/run.py`. Expected: exit 0.

- [ ] **Step 6: Write the failing UI test.** Create `tests/ui/energy-coffee.js`:

```js
// Energy drinks -> coffee (step C2): two one-tap tiles on the + sheet, the
// three new foods in search and Chains, the Habits card, and a nutrition
// form on the habit drinks' entry panel.
await reload({ "coach-started-at": "0", "coach-injury": null });

// One-tap tiles log to Snacks, with Undo.
click("#fab");
check("Energy drink tile", Boolean($('.qa-tile[data-qa="energy"]')));
check("Coffee tile", Boolean($('.qa-tile[data-qa="coffee"]')));
click('.qa-tile[data-qa="energy"]');
let log = ls("food-log");
eq("C4 logged to snacks", [log.length, log[0].ref, log[0].meal, log[0].name], [1, { food: "c4-energy" }, "snack", "C4 Energy (16 oz)"]);
eq("toast", $("#toast-text").textContent, "C4 Energy (16 oz) logged");
click("#toast-undo");
eq("undo removes it", ls("food-log") || [], []);
click("#fab");
click('.qa-tile[data-qa="coffee"]');
eq("Coffee tile logs the homemade latte", ls("food-log")[0].ref, { food: "latte-homemade" });

// The Dunkin' latte is in Chains and search.
tab("food-panel");
click("#food-log-btn");
clickText("Chains", $("#food-sheet-tabs"));
check("Dunkin' latte in Chains", Boolean(byText("Dunkin' caramel iced latte (medium)", $("#food-sheet-body"))));
clickText("Search", $("#food-sheet-tabs"));
fill(".food-search", "caramel");
const names = $$("#food-sheet-body .search-results *").map((n) => n.textContent);
check("search finds both lattes", names.includes("Caramel iced latte (homemade)") && names.includes("Dunkin' caramel iced latte (medium)"), names.join(" | "));
click("#food-sheet-cancel");

// Habits card: this week, coffees, streak, 7 days.
click("#fab");
click('.qa-tile[data-qa="energy"]');
tab("progress-panel");
clickText("Habits", $("#progress-seg"));
const stats = () => $$("#energy-stats .stat-tile").map((t) => [$(".stat-value", t).textContent, $(".stat-label", t).textContent]);
eq("card stats after a C4 and a coffee", stats(), [["1", "Energy drinks this week · goal 0"], ["1", "Coffees this week"], ["0", "Energy-free days"]]);
eq("seven days", $$("#energy-week li").length, 7);
check("today's row is marked", $$("#energy-week li").at(-1).classList.contains("over"));
click("#fab");
click('.qa-tile[data-qa="energy"]');
click("#toast-undo");
tab("progress-panel");
eq("undo also updates the card", stats()[0][0], "1");

// Nutrition can be fixed on a habit drink's entry, not on other foods.
tab("food-panel");
click($$(".food-entry").find((li) => li.textContent.includes("C4 Energy")));
check("nutrition form on a habit drink", Boolean($("#food-sheet-body .nutrition-form")));
fill('#food-sheet-body .nutrition-form [name="kcal"]', "10");
$("#food-sheet-body .nutrition-form").requestSubmit();
eq("library food updated", ls("food-library").find((f) => f.id === "c4-energy").n.kcal, 10);
eq("this entry updated", ls("food-log").find((e) => e.ref && e.ref.food === "c4-energy").n.kcal, 10);
check("upf follows kcal on an ultra food", ls("food-log").find((e) => e.ref && e.ref.food === "c4-energy").n.upf === 10);
await reload({ "coach-started-at": "0", "coach-injury": null, "food-log": [{ id: "x1", date: today, at: Date.now(), slot: "extra", name: "Banana", servings: 1, n: { kcal: 105, protein: 1, carbs: 27, fat: 0, fiber: 3, sugar: 14, addedSugar: 0, sodium: 1, alcohol: 0, upf: 0 }, confidence: "exact", ref: { food: "banana" }, meal: "snack" }] }, "food-panel");
click(".food-entry");
check("no nutrition form on a regular food", !$("#food-sheet-body .nutrition-form"));
```

- [ ] **Step 7: Run it and confirm it fails.** Run: `python .claude/skills/phone-preview/preview.py --interact tests/ui/energy-coffee.js`. Expected: FAIL at "Energy drink tile".

- [ ] **Step 8: Add the tiles and the card markup** in `index.html`. Put the tiles after the Craving tile in `.qa-grid`:

```html
        <button type="button" class="qa-tile area-habits" data-qa="energy">
          <span class="qa-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="13,2 4,14 11,14 10,22 20,9 13,9"></polygon></svg></span>
          <span>Energy drink</span>
        </button>
        <button type="button" class="qa-tile area-habits" data-qa="coffee">
          <span class="qa-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h11l-1.2 12a1 1 0 0 1-1 .9H8.2a1 1 0 0 1-1-.9z"></path><path d="M5 8h13"></path><path d="M12 8l1.5-5"></path></svg></span>
          <span>Coffee</span>
        </button>
```

Put the card as the **first** child of `#habits-view` (Task 4 moves the stats card above it):

```html
        <section class="card area-habits" id="energy-card">
          <h2>Energy drinks → coffee</h2>
          <div class="stat-grid three" id="energy-stats"></div>
          <ul class="pouch-week energy-week" id="energy-week"></ul>
        </section>
```

Add `<script src="savings.js"></script>` right after the `lift.js` tag, and `"./savings.js",` after `"./lift.js",` in `sw.js` `ASSETS`.

- [ ] **Step 9: Write `savings.js`:**

```js
/* Savings UI (step C): the Energy drinks -> coffee card on Progress ->
   Habits. All the math is in savings-core.js; this file reads storage
   and renders. */

function renderEnergyCard() {
  const today = todayLocalDateString();
  const log = foodLog();
  const lib = foodLibrary();
  const week = habitCounts(log, lib, weekDates(today).filter((d) => d <= today));
  const start = savingsStartDate(localStorage.getItem(SAVINGS_START_KEY), foodDays(), today);
  const grid = document.getElementById("energy-stats");
  grid.innerHTML = "";
  for (const [value, label] of [
    [fmtQty(week.energy), "Energy drinks this week · goal 0"],
    [fmtQty(week.coffee), "Coffees this week"],
    [`${energyFreeStreak(log, lib, today, start)}`, "Energy-free days"],
  ]) {
    const t = el("div", "stat-tile");
    t.append(el("div", "stat-value", value), el("div", "stat-label", label));
    grid.appendChild(t);
  }
  const list = document.getElementById("energy-week");
  list.innerHTML = "";
  for (const d of energyWeek(log, lib, today)) {
    const row = el("li", d.energy > 0 ? "over" : "");
    row.appendChild(el("span", "", new Date(d.date + "T12:00").toLocaleDateString(undefined, { weekday: "short" })));
    const bar = el("span", "pouch-bar");
    const fill = el("span", "pouch-bar-fill");
    fill.style.width = `${Math.min(100, (d.coffee / 2) * 100)}%`;
    bar.appendChild(fill);
    row.appendChild(bar);
    row.appendChild(el("span", "pouch-num", `${fmtQty(d.energy)} ⚡ ${fmtQty(d.coffee)} ☕`));
    list.appendChild(row);
  }
}

/* Called after anything that changes food or savings data. */
function renderSavingsViews() {
  renderEnergyCard();
}

renderSavingsViews();
```

The bar shows coffees (the habit being built). A day with a C4 gets `over`, which turns the bar and number red, like an over-limit pouch day.

- [ ] **Step 10: Hook it up.** In `coach.js` `renderHabits`, add this right after `renderCravingTimes();` (before the `if (!start) return;`), because the card shows with or without a taper:

```js
  // savings.js loads after this file; the first render happens without it.
  if (typeof renderEnergyCard === "function") renderEnergyCard();
```

In `food.js` `refreshFood`, add after `renderToday();`:

```js
  if (typeof renderSavingsViews === "function") renderSavingsViews();
```

In `quickadd.js`, add above the tile loop:

```js
/* The + sheet's Energy drink and Coffee tiles (step C2): one tap logs
   the C4 or the homemade latte to Snacks, with Undo. */
const HABIT_TILE_FOODS = { energy: "c4-energy", coffee: "latte-homemade" };
function logHabitDrink(what) {
  const food = foodLibrary().find((f) => f.id === HABIT_TILE_FOODS[what]);
  if (!food) return;
  logFood({ slot: "extra", name: food.name, n: foodNutrients(food), confidence: food.confidence, ref: { food: food.id }, meal: "snack" });
  const id = foodLog().at(-1).id;
  haptic();
  showToast(`${food.name} logged`, () => {
    saveJSON(FOOD_LOG_KEY, foodLog().filter((e) => e.id !== id));
    refreshFood();
  });
}
```

In the tile handler, after `else if (what === "pouch") logPouch();`, add:

```js
    else if (what === "energy" || what === "coffee") logHabitDrink(what);
```

- [ ] **Step 11: Add the nutrition form** to `food.js`. Put the helpers just above `function openEditEntry`:

```js
const NUTRITION_FIELDS = [["kcal", "kcal"], ["protein", "Protein g"], ["carbs", "Carbs g"], ["fat", "Fat g"], ["sugar", "Sugar g"], ["addedSugar", "Added sugar g"], ["sodium", "Sodium mg"]];

function setFoodNutrition(foodId, patch) {
  const lib = foodLibrary();
  for (const f of lib) if (f.id === foodId) f.n = { ...f.n, ...patch };
  saveJSON(FOOD_LIBRARY_KEY, lib);
}

/* The habit drinks (step C2) can be fixed to match what Sean actually
   drinks: the change applies to this entry and to future logs. */
function nutritionForm(entry, food) {
  const form = el("form", "nutrition-form");
  form.appendChild(el("div", "feel-label", "Nutrition per serving"));
  const grid = el("div", "nutrition-grid");
  for (const [key, label] of NUTRITION_FIELDS) {
    const input = el("input");
    input.type = "number";
    input.inputMode = "decimal";
    input.step = "any";
    input.min = "0";
    input.name = key;
    input.value = food.n[key] ?? 0;
    const field = el("label", "nutrition-field");
    field.append(el("span", "", label), input);
    grid.appendChild(field);
  }
  const save = el("button", "pill-btn dark", "Save nutrition");
  save.type = "submit";
  form.append(grid, save);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const patch = {};
    for (const [key] of NUTRITION_FIELDS) {
      const v = parseFloat(form.elements[key].value);
      if (Number.isFinite(v) && v >= 0) patch[key] = v;
    }
    setFoodNutrition(food.id, patch);
    updateEntry(entry.id, (x) => {
      x.n = { ...x.n, ...patch };
      if (x.n.upf > 0) x.n.upf = x.n.kcal;
    });
  });
  return form;
}
```

In `openEditEntry`, right before `const del = el("button", "pill-btn danger", "Delete entry");`, add:

```js
  const habitFood = foodId && foodLibrary().find((f) => f.id === foodId && f.habit);
  if (habitFood) body.appendChild(nutritionForm(entry, habitFood));
```

(`foodId` is already declared above for the processing chips.)

- [ ] **Step 12: Styles.** Add to `style.css` next to the `.pouch-week` rules:

```css
.energy-week li {
  grid-template-columns: 40px 1fr 76px;
}

.nutrition-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 10px;
}

.nutrition-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  font-weight: 650;
}

.nutrition-field input {
  width: 100%;
}
```

- [ ] **Step 13: Run the tests.** Run `PYTHONIOENCODING=utf-8 python tests/run.py`, then `python .claude/skills/phone-preview/preview.py --interact tests/ui/energy-coffee.js --interact tests/ui/redesign.js --interact tests/ui/food-flow.js --interact tests/ui/chick-fil-a.js` (light and `--dark`). Expected: all PASS, 0 JS errors. Take screenshots (`--out <scratchpad>/preview-c2 --tabs progress-panel`), then open the + sheet with a one-line script and screenshot it. The grid now has 8 tiles in 3 columns. Look for an awkward gap or clipped labels ("Energy drink").

- [ ] **Step 14: Commit (with Sean's approval).**

```bash
git add food-data.js savings-core.js savings.js tests/savings-core.test.html tests/ui/energy-coffee.js index.html sw.js quickadd.js food.js coach.js style.css
git commit -m "Energy drinks -> coffee: C4 and caramel latte foods, + sheet tiles, Habits card, habit drink nutrition edits"
```

---

### Task 3: Meal prices ("Paid $") and the tray midnight fix

**Files:**
- Create: `tests/ui/meal-price.js`
- Modify: `food-core.js` (`trayLogTime` + export), `tests/food-core.test.html`, `food.js` (meal-cost storage, tray Paid field, `logTray`, entry panel), `index.html` (tray Paid field), `style.css`

**Interfaces:**
- Consumes: `isMealOutEntry`, `indexById`, `mealKey`, `parseMoney`, `savingsSettings`, `SAVINGS_SETTINGS_KEY` (Task 1), `atOnDate`, `shiftDate` (coach-core).
- Produces:
  - `trayLogTime(todayStr, hhmm, now) -> { date, at }` (food-core.js)
  - `FOOD_MEAL_COSTS_KEY = "food-meal-costs"`, `foodMealCosts() -> { [key]: dollars }`, `setMealCost(key, dollars|null)`, `defaultMealPrice() -> dollars`, `trayIsMealOut(items) -> boolean` (food.js)
  - A tray (`trays[slot]` / `sheetTray`) gains `paid` (the raw typed string).

- [ ] **Step 1: Write the failing logic tests.** Add to `tests/food-core.test.html` inside `run(...)`:

```js
  // ---- trayLogTime (step C: "Ate at" typed before midnight) ----
  const noon = new Date(2026, 10, 1, 12, 0).getTime();
  eq("blank time = now", trayLogTime("2026-11-01", null, noon), { date: "2026-11-01", at: noon });
  eq("earlier today", trayLogTime("2026-11-01", "08:30", noon), { date: "2026-11-01", at: new Date(2026, 10, 1, 8, 30).getTime() });
  eq("a little ahead stays today", trayLogTime("2026-11-01", "13:00", noon), { date: "2026-11-01", at: new Date(2026, 10, 1, 13, 0).getTime() });
  const late = new Date(2026, 10, 2, 0, 10).getTime();
  eq("typed before midnight, logged after: yesterday", trayLogTime("2026-11-02", "23:30", late), { date: "2026-11-01", at: new Date(2026, 10, 1, 23, 30).getTime() });
```

- [ ] **Step 2: Run them and confirm they fail.** Run `PYTHONIOENCODING=utf-8 python tests/run.py`. Expected: food-core ERROR (`trayLogTime is not defined`).

- [ ] **Step 3: Add `trayLogTime`** to `food-core.js` after `trayTotals`, and add it to the export list:

```js
/* Where a tray logged now lands: today at the "Ate at" time, or
   yesterday when that time is more than 12 h ahead (typed before
   midnight, logged after). A blank time means now. */
function trayLogTime(todayStr, hhmm, now) {
  const at = atOnDate(todayStr, hhmm);
  if (at === null) return { date: todayStr, at: now };
  if (at <= now + 12 * 3600000) return { date: todayStr, at };
  const date = shiftDate(todayStr, -1);
  return { date, at: atOnDate(date, hhmm) };
}
```

Run the logic tests. Expected: exit 0.

- [ ] **Step 4: Write the failing UI test.** Create `tests/ui/meal-price.js`:

```js
// Meal prices (step C1): a "Paid $" field next to Log when the tray holds a
// meal out, the price stored per meal group, Undo removing it, and the
// entry panel adding or fixing a price later.
const N = (kcal) => ({ kcal, protein: 10, carbs: 10, fat: 5, fiber: 0, sugar: 0, addedSugar: 0, sodium: 100, alcohol: 0, upf: kcal });
await reload({ "coach-started-at": "0", "coach-injury": null }, "food-panel");
const paidRow = () => $("#food-tray-paid-row");
const pickChain = (name) => {
  clickText("Chains", $("#food-sheet-tabs"));
  clickText(name, $("#food-sheet-body"));
};

click("#food-log-btn");
check("empty tray: no Paid field", paidRow().hidden);
clickText("Search", $("#food-sheet-tabs"));
fill(".food-search", "banana");
clickText("Banana", $("#food-sheet-body .search-results"));
check("banana only: no Paid field", paidRow().hidden);
click('[aria-label="Remove"]', $$("#food-tray-items .tray-item")[0]);
pickChain("Dunkin' caramel iced latte (medium)");
check("latte-only tray: no Paid field", paidRow().hidden);
pickChain("Chick-fil-A Chicken Sandwich");
check("chain item shows Paid", !paidRow().hidden);
eq("placeholder is the default price", $("#food-tray-paid").placeholder, "13.50");
fill("#food-tray-paid", "18.5");
click("#food-tray-log");
const group = ls("food-log")[0].mealGroup;
eq("price stored for the meal group", ls("food-meal-costs"), { [group]: 18.5 });
click("#toast-undo");
eq("undo removes the price", ls("food-meal-costs") || {}, {});
eq("undo removes the entries", ls("food-log") || [], []);

// Takeout shows it too; logging with it blank stores nothing.
click("#food-log-btn");
check("the typed price didn't stick to the next tray", $("#food-tray-paid").value === "");
clickText("Takeout", $("#food-sheet-tabs"));
$$("#food-sheet-body .size-btn")[1].click(); // Pizza, M
check("takeout shows Paid", !paidRow().hidden);
click("#food-tray-log");
eq("blank = no stored price", ls("food-meal-costs") || {}, {});

// The entry panel adds a price later, shows it, and clears it.
const pizza = ls("food-log").find((e) => e.ref && e.ref.takeout);
click($$(".food-entry").find((li) => li.textContent.includes("Pizza")));
check("entry panel shows Paid for this meal", Boolean(byText("Paid for this meal", $("#food-sheet-body"))));
fill('#food-sheet-body [name="paid"]', "22");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("price saved from the panel", ls("food-meal-costs")[pizza.mealGroup], 22);
click($$(".food-entry").find((li) => li.textContent.includes("Pizza")));
eq("panel shows the saved price", $('#food-sheet-body [name="paid"]').value, "22");
fill('#food-sheet-body [name="paid"]', "-4");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("an invalid price is ignored", ls("food-meal-costs")[pizza.mealGroup], 22);
click($$(".food-entry").find((li) => li.textContent.includes("Pizza")));
fill('#food-sheet-body [name="paid"]', "");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("blank clears it", pizza.mealGroup in (ls("food-meal-costs") || {}), false);

// An entry logged on its own is keyed by its id; regular food shows no field.
await reload({ "coach-started-at": "0", "coach-injury": null, "food-log": [
  { id: "solo", date: today, at: Date.now(), slot: "extra", name: "Chick-fil-A Chicken Sandwich", servings: 1, n: N(420), confidence: "exact", ref: { food: "cfa-sandwich" }, meal: "lunch" },
  { id: "plain", date: today, at: Date.now(), slot: "extra", name: "Banana", servings: 1, n: N(105), confidence: "exact", ref: { food: "banana" }, meal: "snack" },
] }, "food-panel");
click($$(".food-entry").find((li) => li.textContent.includes("Chick-fil-A")));
fill('#food-sheet-body [name="paid"]', "9.99");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("ungrouped entry keyed by id", ls("food-meal-costs"), { solo: 9.99 });
click($$(".food-entry").find((li) => li.textContent.includes("Banana")));
check("no Paid field on regular food", !$('#food-sheet-body [name="paid"]'));
```

- [ ] **Step 5: Run it and confirm it fails.** Run `python .claude/skills/phone-preview/preview.py --interact tests/ui/meal-price.js`. Expected: FAIL (`#food-tray-paid-row` is missing).

- [ ] **Step 6: Tray markup.** In `index.html`, replace the tray's log button line (`<button type="button" class="primary-btn" id="food-tray-log"></button>`) with:

```html
      <div class="tray-log-row">
        <label class="tray-paid" id="food-tray-paid-row" hidden><span>Paid $</span><input type="number" inputmode="decimal" step="0.01" min="0" id="food-tray-paid"></label>
        <button type="button" class="primary-btn" id="food-tray-log"></button>
      </div>
```

- [ ] **Step 7: Meal-cost storage and the tray field** in `food.js`. Add next to the other keys:

```js
const FOOD_MEAL_COSTS_KEY = "food-meal-costs";
```

Add next to `foodIdeas`:

```js
const foodMealCosts = () => loadJSON(FOOD_MEAL_COSTS_KEY, {});
```

Add these after `refreshFood`:

```js
/* One price per meal out (step C1), keyed by meal group, or entry id
   for something logged on its own. null clears it, so the default
   meal price applies. */
function setMealCost(key, dollars) {
  const costs = foodMealCosts();
  if (dollars === null) delete costs[key];
  else costs[key] = dollars;
  saveJSON(FOOD_MEAL_COSTS_KEY, costs);
}

const defaultMealPrice = () => savingsSettings(loadJSON(SAVINGS_SETTINGS_KEY, null)).mealsOut.price;

function trayIsMealOut(items) {
  const byId = indexById(foodLibrary());
  const mealsById = indexById(foodMeals());
  return items.some((it) => isMealOutEntry(it, byId, mealsById));
}
```

In `renderTray`, replace these lines:

```js
  for (const id of ["food-tray-summary", "food-tray-details", "food-tray-log"]) document.getElementById(id).hidden = empty;
  if (empty) return;
```

with:

```js
  for (const id of ["food-tray-summary", "food-tray-details", "food-tray-log"]) document.getElementById(id).hidden = empty;
  const paidInput = document.getElementById("food-tray-paid");
  document.getElementById("food-tray-paid-row").hidden = empty || !trayIsMealOut(items);
  if (document.activeElement !== paidInput) paidInput.value = sheetTray.paid || "";
  paidInput.placeholder = defaultMealPrice().toFixed(2);
  if (empty) return;
```

Next to the "Ate at" listeners, add:

```js
for (const type of ["input", "change"]) {
  document.getElementById("food-tray-paid").addEventListener(type, (e) => {
    if (sheetTray) sheetTray.paid = e.target.value;
  });
}
```

- [ ] **Step 8: `logTray`.** Replace

```js
  const date = todayLocalDateString();
  const at = atOnDate(date, tray.at) ?? Date.now();
```

with

```js
  const { date, at } = trayLogTime(todayLocalDateString(), tray.at, Date.now());
```

After `saveJSON(FOOD_LOG_KEY, log);` in `logTray`, add:

```js
  // A typed price belongs to this meal out; blank means the default.
  const paid = trayIsMealOut(tray.items) ? parseMoney(tray.paid) : null;
  if (paid !== null) setMealCost(group, paid);
```

In the Undo callback, after the `saveJSON(FOOD_LOG_KEY, ...)` line, add:

```js
    if (paid !== null) setMealCost(group, null);
```

- [ ] **Step 9: Entry panel field.** Add above `function openEditEntry`:

```js
/* "Paid for this meal" on a meal-out entry: adds or fixes the price of
   its whole meal group later. Blank clears it; an invalid number is
   ignored. */
function mealPriceForm(entry) {
  const key = mealKey(entry);
  const count = foodLog().filter((x) => mealKey(x) === key).length;
  const form = el("form", "weigh-inline meal-price-form");
  const input = el("input");
  input.type = "number";
  input.inputMode = "decimal";
  input.step = "0.01";
  input.min = "0";
  input.name = "paid";
  input.setAttribute("aria-label", "Paid for this meal");
  const cost = foodMealCosts()[key];
  input.value = cost ?? "";
  input.placeholder = defaultMealPrice().toFixed(2);
  const save = el("button", "pill-btn dark", "Save");
  save.type = "submit";
  form.append(input, save);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const typed = input.value.trim();
    const dollars = parseMoney(typed);
    if (typed && dollars === null) return;
    setMealCost(key, dollars);
    closeFoodSheet();
    refreshFood();
  });
  const wrap = el("div", "meal-price");
  wrap.append(el("div", "feel-label", "Paid for this meal"), form);
  if (count > 1) wrap.appendChild(el("p", "hint", `One price for the whole meal (${count} items).`));
  return wrap;
}
```

In `openEditEntry`, right after `body.appendChild(meals);`, add:

```js
  if (isMealOutEntry(entry, indexById(foodLibrary()), indexById(foodMeals()))) body.appendChild(mealPriceForm(entry));
```

- [ ] **Step 10: Styles.** Add to `style.css` near the `.tray-at` rules:

```css
.tray-log-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tray-log-row .primary-btn {
  flex: 1;
}

.tray-paid {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 650;
  white-space: nowrap;
}

.tray-paid input {
  width: 84px;
}
```

- [ ] **Step 11: Run the tests.** Run `PYTHONIOENCODING=utf-8 python tests/run.py`, then `python .claude/skills/phone-preview/preview.py --interact tests/ui/meal-price.js --interact tests/ui/tray.js --interact tests/ui/timestamps.js --interact tests/ui/meal-sections.js --interact tests/ui/chick-fil-a.js --budget 40000` (light and `--dark`). Expected: all PASS. End `meal-price.js` with the tray open (a chain item picked) for a screenshot, or add a one-off script, then Read the screenshot. "Paid $" and "Log 1 item" must fit on one row at 390 px.

- [ ] **Step 12: Commit (with Sean's approval).**

```bash
git add food-core.js tests/food-core.test.html food.js index.html style.css tests/ui/meal-price.js
git commit -m "Meal prices: Paid \$ on the tray and entry panel, stored per meal group; tray Ate-at before midnight lands on yesterday"
```

---

### Task 4: Savings UI: Today chip and drawer, Progress → Savings, settings, Habits stats card on top

**Files:**
- Create: `tests/ui/savings.js`
- Modify: `savings.js`, `index.html` (Savings segment and view, drawer sheet, move `#habit-progress` to the top of `#habits-view`), `app.js` (`activateSeg`), `coach.js` (`renderTodaySummary`), `style.css`

**Interfaces:**
- Consumes: everything in Task 1, `renderEnergyCard`, `renderSavingsViews` (Task 2), `foodMealCosts` (Task 3), and `pouchesByDate`, `TAPER_START_KEY`, `renderToday`, `renderHabits` (coach.js), `foodLog`, `foodDays`, `foodLibrary`, `foodMeals`, `FOOD_LIBRARY_KEY` (food.js), `attachSwipeClose` (ui.js), `formatDate`, `todayLocalDateString` (app.js).
- Produces (savings.js): `savingsData(todayStr) -> data`, `savingsChip() -> button`, `openSavingsSheet()`, `closeSavingsSheet()`, `renderBreakdown(wrap, kind)`, `renderSavingsView()`, `renderSavingsWeeks()`, `renderSavingsSettings()`, `setFoodPrice(foodId, price)`. `renderSavingsViews()` now also refreshes the open view and drawer.

- [ ] **Step 1: Write the failing UI test.** Create `tests/ui/savings.js`:

```js
// Savings (step C1): the Today chip and drawer, Progress -> Savings with
// weekly bars and settings, and the Habits stats card on top. Money is
// compared with app().savingsFor, since the test runs on the real date.
const N = (kcal, alcohol = 0) => ({ kcal, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, addedSugar: 0, sodium: 0, alcohol, upf: 0 });
const seed = {
  "coach-started-at": "0", "coach-injury": null, "coach-taper-start": today, "savings-start": today,
  "food-days": { [today]: { complete: true, at: 0 } },
  "food-log": [{ id: "b1", date: today, at: Date.now(), slot: "extra", name: "Light beer", servings: 3, n: N(95, 11), confidence: "exact", ref: { food: "light-beer" }, meal: "dinner" }],
};
await reload(seed);
const money = (kind) => app().formatMoney(app().savingsFor(app().savingsRange(kind, today), app().savingsData(today), ls("savings-settings")).total);
const rows = (root) => $$(".savings-row", root).map((r) => [r.dataset.cat, $(".savings-row-num", r).textContent]);

// Today chip -> drawer.
const chip = () => $("#savings-chip");
check("chip under the rings", Boolean(chip()) && chip().closest("#today-stats"));
check("chip text", chip().textContent.includes(money("month")), chip().textContent);
click(chip());
check("drawer opens", !$("#savings-sheet").hidden);
eq("opens on This month", $("#savings-sheet-range .seg-btn.active").textContent, "This month");
eq("four rows", rows($("#savings-sheet")).map((r) => r[0]), ["zyn", "alcohol", "eatingOut", "energy"]);
eq("drawer total matches the chip", $("#savings-sheet .savings-total-num").textContent, money("month"));
const drinksRow = $('#savings-sheet .savings-row[data-cat="alcohol"]');
check("negative drinks row", drinksRow.classList.contains("neg") && $(".savings-row-num", drinksRow).textContent.startsWith("−$"), drinksRow.textContent);
check("drinks line explains it", $(".savings-row-line", drinksRow).textContent.includes("over baseline"), drinksRow.textContent);
check("note says which days count", $("#savings-sheet-note").textContent.includes("closed"));
clickText("All time", $("#savings-sheet-range"));
eq("All time switches", $("#savings-sheet .savings-total-num").textContent, money("all"));
click("#savings-sheet-close");
check("drawer closes", $("#savings-sheet").hidden);

// Un-closing today drops the food lines from the chip.
tab("food-panel");
click("#food-complete");
tab("today-panel");
const zynOnly = app().formatMoney(app().savingsFor(app().savingsRange("month", today), app().savingsData(today), null).zyn);
check("un-closing today drops the food lines", chip().textContent.includes(zynOnly), chip().textContent);
tab("food-panel");
click("#food-complete");
tab("today-panel");

// Progress -> Savings.
tab("progress-panel");
clickText("Savings", $("#progress-seg"));
check("Savings view shows", !$("#savings-view").hidden);
eq("view total", $("#savings-view .savings-total-num").textContent, money("month"));
eq("a bar row per line, 8 weeks each", $$("#savings-weeks .savings-week-row").map((r) => $$(".savings-bar", r).length), [8, 8, 8, 8]);
check("this week's drinks bar dips below zero", $$('#savings-weeks .savings-week-row[data-cat="alcohol"] .savings-bar-fill').at(-1).classList.contains("neg"));

// Settings save on change and clean blanks.
const field = (name) => $(`#savings-settings [name="${name}"]`);
eq("defaults shown", [field("zyn-perDay").value, field("alcohol-price").value, field("mealsOut-price").value], ["8", "9", "13.5"]);
fill(field("alcohol-price"), "10");
eq("stored", ls("savings-settings").alcohol.price, 10);
eq("view updates", $("#savings-view .savings-total-num").textContent, money("month"));
fill(field("alcohol-perWeek"), "");
eq("blank field shows the default", field("alcohol-perWeek").value, "13.5");
check("no NaN anywhere", !$("#savings-view").textContent.includes("NaN"));
eq("homemade latte price", field("coffee-latte-homemade").value, "1");
fill(field("coffee-latte-homemade"), "1.5");
eq("coffee price saved on the food", ls("food-library").find((f) => f.id === "latte-homemade").price, 1.5);
eq("start date shown", field("savings-start").value, today);

// The segment survives a reload.
await reload({ ...seed, "weight-tracker-progress-seg": "savings-view", "weight-tracker-active-tab": "progress-panel" }, "progress-panel");
check("Savings segment remembered", !$("#savings-view").hidden);

// Habits: the stats card is on top and Saved reads savings-core.
clickText("Habits", $("#progress-seg"));
eq("stats card first", $("#habits-view").firstElementChild.id, "habit-progress");
const saved = $$("#habit-stats .stat-tile").find((t) => $(".stat-label", t).textContent === "Saved");
eq("Saved tile = all-time Zyn", $(".stat-value", saved).textContent,
  app().formatMoney(app().zynSavings({ from: null, to: today }, today, app().pouchesByDate(), null).dollars));
```

- [ ] **Step 2: Run it and confirm it fails.** Run `python .claude/skills/phone-preview/preview.py --interact tests/ui/savings.js`. Expected: FAIL at "chip under the rings".

- [ ] **Step 3: Markup** in `index.html`.
  - Add a third segment button after Habits in `#progress-seg`:

```html
        <button type="button" class="seg-btn" data-seg="savings-view" role="tab">Savings</button>
```

  - Move the whole `<section class="card area-habits" id="habit-progress" hidden>…</section>` block so it's the **first** child of `#habits-view`, above `#energy-card`.
  - After `#habits-view`'s closing `</div>`, inside `#progress-panel`, add:

```html
      <div id="savings-view" class="seg-view area-habits" hidden>
        <section class="card glass-card hero">
          <div class="segmented savings-range" id="savings-view-range"></div>
          <div class="savings-breakdown" id="savings-view-breakdown"></div>
          <p class="hint savings-note" id="savings-view-note"></p>
        </section>
        <section class="card area-habits">
          <h2>By week</h2>
          <div class="savings-weeks" id="savings-weeks"></div>
        </section>
        <section class="card area-habits">
          <h2>Savings settings</h2>
          <p class="hint">Your old habits and prices. Changing one recalculates past days too.</p>
          <div class="savings-settings" id="savings-settings"></div>
        </section>
      </div>
```

  - After the `#reason-sheet` block, add the drawer:

```html
  <div id="savings-sheet" class="sheet glass" role="dialog" aria-label="Savings" hidden>
    <div class="sheet-handle"></div>
    <div class="sheet-title">Savings</div>
    <div class="segmented savings-range" id="savings-sheet-range"></div>
    <div class="savings-breakdown" id="savings-sheet-breakdown"></div>
    <p class="hint savings-note" id="savings-sheet-note"></p>
    <button type="button" id="savings-sheet-close" class="link-btn">Close</button>
  </div>
```

- [ ] **Step 4: `app.js` segment.** In `activateSeg`, after the `if (segId === "weight-view") render();` line, add:

```js
  // savings.js loads after this file; it renders the view itself on load.
  if (segId === "savings-view" && typeof renderSavingsView === "function") renderSavingsView();
```

Replace `activateSeg(savedSeg === "habits-view" ? "habits-view" : "weight-view");` with:

```js
activateSeg(["habits-view", "savings-view"].includes(savedSeg) ? savedSeg : "weight-view");
```

- [ ] **Step 5: `coach.js` chip.** In `renderTodaySummary`, after the `if (injuryTag) stats.appendChild(injuryTag);` line, add:

```js
  // savings.js loads after this file; the first render happens without it.
  if (typeof savingsChip === "function") stats.appendChild(savingsChip());
```

- [ ] **Step 6: Extend `savings.js`.** Replace the `renderSavingsViews` function and the final `renderSavingsViews();` call with:

```js
const SAVINGS_CATEGORIES = [["zyn", "Zyn"], ["alcohol", "Drinks"], ["eatingOut", "Meals out"], ["energy", "Energy drinks → coffee"]];
const SAVINGS_RANGES = [["week", "This week"], ["month", "This month"], ["all", "All time"]];
const SAVINGS_FIELDS = [
  ["zyn", "perDay", "Zyn pouches a day", "1"],
  ["zyn", "perCan", "Pouches per can", "1"],
  ["zyn", "canPrice", "Price per can ($)", "0.01"],
  ["alcohol", "perWeek", "Drinks a week", "0.5"],
  ["alcohol", "price", "Price per drink ($)", "0.01"],
  ["mealsOut", "perWeek", "Meals out a week", "0.5"],
  ["mealsOut", "price", "Default meal price ($)", "0.01"],
  ["energy", "perWeek", "Energy drinks a week", "0.5"],
  ["energy", "price", "Price per energy drink ($)", "0.01"],
];
const savingsSheet = document.getElementById("savings-sheet");
let sheetRange = "month";
let viewRange = "month";

const savingsStored = () => loadJSON(SAVINGS_SETTINGS_KEY, null);

function savingsData(todayStr) {
  const days = foodDays();
  return {
    log: foodLog(), days, library: foodLibrary(), meals: foodMeals(), costs: foodMealCosts(),
    pouches: pouchesByDate(), taperStart: localStorage.getItem(TAPER_START_KEY),
    savingsStart: savingsStartDate(localStorage.getItem(SAVINGS_START_KEY), days, todayStr), today: todayStr,
  };
}

/* Today hero chip: this month's total. Tapping it opens the drawer. */
function savingsChip() {
  const today = todayLocalDateString();
  const total = savingsFor(savingsRange("month", today), savingsData(today), savingsStored()).total;
  const chip = el("button", `hero-chip savings-chip${total < 0 ? " neg" : ""}`);
  chip.type = "button";
  chip.id = "savings-chip";
  chip.append("💵 ", el("b", "", formatMoney(total)), total < 0 ? " this month" : " saved this month");
  chip.addEventListener("click", openSavingsSheet);
  return chip;
}

function savingsNote(todayStr) {
  const start = savingsData(todayStr).savingsStart;
  return `Zyn counts every day since your taper started. Drinks, meals out and energy drinks count only days you closed the food log, from ${formatDate(start)}.`;
}

function renderRangeSeg(wrap, current, onPick) {
  wrap.innerHTML = "";
  for (const [kind, label] of SAVINGS_RANGES) {
    const btn = el("button", `seg-btn${kind === current ? " active" : ""}`, label);
    btn.type = "button";
    btn.addEventListener("click", () => onPick(kind));
    wrap.appendChild(btn);
  }
}

/* The total plus one row per line, each with the figures behind it. */
function renderBreakdown(wrap, kind) {
  const today = todayLocalDateString();
  const r = savingsFor(savingsRange(kind, today), savingsData(today), savingsStored());
  const lines = savingsLines(r, savingsStored());
  wrap.innerHTML = "";
  const total = el("div", `savings-total${r.total < 0 ? " neg" : ""}`);
  total.append(el("span", "savings-total-num", formatMoney(r.total)), el("span", "savings-total-label", r.total < 0 ? "more than your old habits" : "saved"));
  wrap.appendChild(total);
  for (const [key, label] of SAVINGS_CATEGORIES) {
    const row = el("div", `savings-row${r[key] < 0 ? " neg" : ""}`);
    row.dataset.cat = key;
    const text = el("div", "savings-row-text");
    text.append(el("div", "savings-row-name", label), el("div", "savings-row-line", lines[key]));
    row.append(text, el("div", "savings-row-num", formatMoney(r[key])));
    wrap.appendChild(row);
  }
}

function renderSheet() {
  renderRangeSeg(document.getElementById("savings-sheet-range"), sheetRange, (kind) => {
    sheetRange = kind;
    renderSheet();
  });
  renderBreakdown(document.getElementById("savings-sheet-breakdown"), sheetRange);
  document.getElementById("savings-sheet-note").textContent = savingsNote(todayLocalDateString());
}

function openSavingsSheet() {
  sheetRange = "month";
  renderSheet();
  savingsSheet.hidden = false;
}

function closeSavingsSheet() {
  savingsSheet.hidden = true;
}

/* Last 8 weeks, one bar strip per line; bars below the middle line are
   weeks that cost more than the old habits. */
function renderSavingsWeeks() {
  const weeks = savingsByWeek(8, savingsData(todayLocalDateString()), savingsStored());
  const wrap = document.getElementById("savings-weeks");
  wrap.innerHTML = "";
  for (const [key, label] of SAVINGS_CATEGORIES) {
    const max = Math.max(1, ...weeks.map((w) => Math.abs(w[key])));
    const row = el("div", "savings-week-row");
    row.dataset.cat = key;
    row.appendChild(el("div", "savings-week-name", label));
    const bars = el("div", "savings-bars");
    for (const w of weeks) {
      const col = el("div", "savings-bar");
      col.title = `Week of ${formatDate(w.from)}: ${formatMoney(w[key])}`;
      const fill = el("span", `savings-bar-fill${w[key] < 0 ? " neg" : ""}`);
      fill.style.height = `${(Math.abs(w[key]) / max) * 50}%`;
      col.appendChild(fill);
      bars.appendChild(col);
    }
    row.appendChild(bars);
    wrap.appendChild(row);
  }
  const axis = el("div", "savings-week-axis");
  axis.append(el("span", "", formatDate(weeks[0].from)), el("span", "", "This week"));
  wrap.appendChild(axis);
}

function setFoodPrice(foodId, price) {
  const lib = foodLibrary();
  for (const f of lib) if (f.id === foodId) f.price = price;
  saveJSON(FOOD_LIBRARY_KEY, lib);
}

/* One labeled input. It saves on change, then shows the cleaned value,
   so a blank field shows the default instead of NaN. */
function settingsField(wrap, label, name, type, step, read, save) {
  const field = el("label", "savings-field");
  const input = el("input");
  input.type = type;
  input.name = name;
  if (type === "number") {
    input.inputMode = "decimal";
    input.step = step;
    input.min = "0";
  }
  input.value = read();
  input.addEventListener("change", () => {
    save(input.value.trim());
    input.value = read();
    afterSavingsChange();
  });
  field.append(el("span", "", label), input);
  wrap.appendChild(field);
}

function renderSavingsSettings() {
  const wrap = document.getElementById("savings-settings");
  wrap.innerHTML = "";
  for (const [cat, key, label, step] of SAVINGS_FIELDS) {
    settingsField(wrap, label, `${cat}-${key}`, "number", step,
      () => String(savingsSettings(savingsStored())[cat][key]),
      (raw) => {
        const stored = savingsStored() || {};
        stored[cat] = { ...(stored[cat] || {}), [key]: raw === "" ? null : Number(raw) };
        saveJSON(SAVINGS_SETTINGS_KEY, stored);
      });
  }
  for (const food of foodLibrary().filter((f) => f.habit === "coffee")) {
    settingsField(wrap, `${food.name} ($)`, `coffee-${food.id}`, "number", "0.01",
      () => String(Number((foodLibrary().find((f) => f.id === food.id) || {}).price) || 0),
      (raw) => {
        const price = parseMoney(raw);
        if (price !== null || raw === "") setFoodPrice(food.id, price ?? 0);
      });
  }
  settingsField(wrap, "Count food-log days from", "savings-start", "date", null,
    () => savingsData(todayLocalDateString()).savingsStart,
    (raw) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) localStorage.setItem(SAVINGS_START_KEY, raw);
      else localStorage.removeItem(SAVINGS_START_KEY);
    });
}

function renderSavingsView() {
  renderRangeSeg(document.getElementById("savings-view-range"), viewRange, (kind) => {
    viewRange = kind;
    renderSavingsView();
  });
  renderBreakdown(document.getElementById("savings-view-breakdown"), viewRange);
  document.getElementById("savings-view-note").textContent = savingsNote(todayLocalDateString());
  renderSavingsWeeks();
  if (!document.getElementById("savings-settings").contains(document.activeElement)) renderSavingsSettings();
}

/* Called after anything that changes food or savings data. */
function renderSavingsViews() {
  renderEnergyCard();
  if (!document.getElementById("savings-view").hidden) renderSavingsView();
  if (!savingsSheet.hidden) renderSheet();
}

function afterSavingsChange() {
  renderSavingsViews();
  renderToday();
  renderHabits();
}

document.getElementById("savings-sheet-close").addEventListener("click", closeSavingsSheet);
attachSwipeClose(savingsSheet, { close: closeSavingsSheet });

renderSavingsViews();
renderToday(); // the first Today render ran before this file loaded
```

- [ ] **Step 7: Styles.** Add to `style.css` after the `.hero-chip b` rule:

```css
.savings-chip {
  border: 0;
  color: inherit;
  font-family: inherit;
  cursor: pointer;
}

.savings-chip.neg b {
  color: var(--danger);
}
```

Add after the `.pouch-week` block:

```css
.savings-range {
  margin-bottom: 12px;
}

.savings-total {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}

.savings-total-num {
  font-size: 32px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--area);
}

.savings-total-label {
  font-size: 14px;
  font-weight: 650;
  color: var(--text-2);
}

.savings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid var(--line);
}

.savings-row-name {
  font-weight: 700;
}

.savings-row-line {
  font-size: 13px;
  color: var(--text-2);
}

.savings-row-num {
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.savings-total.neg .savings-total-num,
.savings-row.neg .savings-row-num {
  color: var(--danger);
}

.savings-week-row {
  display: grid;
  grid-template-columns: 96px 1fr;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 13px;
  font-weight: 650;
}

.savings-bars {
  display: flex;
  gap: 4px;
}

.savings-bar {
  position: relative;
  flex: 1;
  height: 48px;
}

.savings-bar::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  border-top: 1px solid var(--line);
}

.savings-bar-fill {
  position: absolute;
  left: 15%;
  right: 15%;
  bottom: 50%;
  background: var(--habits);
  border-radius: 3px 3px 0 0;
}

.savings-bar-fill.neg {
  bottom: auto;
  top: 50%;
  background: var(--danger);
  border-radius: 0 0 3px 3px;
}

.savings-week-axis {
  display: flex;
  justify-content: space-between;
  margin: 6px 0 0 104px;
  font-size: 12px;
  color: var(--text-2);
}

.savings-settings {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.savings-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  font-weight: 650;
}

.savings-field input {
  width: 100%;
}
```

Check that `--text-2` and `--line` exist in `style.css`'s `:root` (`grep -n "\-\-text-2\|\-\-line" style.css`). If they're named differently, use the names the other `.hint` and divider rules use.

- [ ] **Step 8: Run the tests.** Run `PYTHONIOENCODING=utf-8 python tests/run.py`, then `python .claude/skills/phone-preview/preview.py --interact tests/ui/savings.js --interact tests/ui/energy-coffee.js --interact tests/ui/redesign.js --interact tests/ui/water-pouches.js --interact tests/ui/injury.js --budget 60000` (light and `--dark`). Expected: all PASS, 0 JS errors. Take screenshots of Today and Progress → Savings, plus the drawer open (end a scratch script on `click("#savings-chip")`), light and dark. Read each one, looking for clipped "Energy drinks → coffee" text in rows and bar labels, the chip wrapping badly next to the other chips, and the 2-column settings grid at 390 px.

- [ ] **Step 9: Commit (with Sean's approval).**

```bash
git add savings.js index.html app.js coach.js style.css tests/ui/savings.js
git commit -m "Savings UI: Today chip and drawer, Progress Savings view with weekly bars and settings, Habits stats card on top"
```

---

### Task 5: Ship step C (v37)

**Files:** `docs/progress-log-detailed.md`, `docs/progress-log-summary.md` (controller only)

- [ ] **Step 1: Full verification.**
  - `PYTHONIOENCODING=utf-8 python tests/run.py`: exit 0. Expect static 4/4, backup-core 38/38, coach-core 86/86, food-core 198/198, injury 60/60 and lift-core 71/71, with savings-core all passing (or the pre-flight counts plus this plan's changes).
  - Run every UI script, light and dark: `python .claude/skills/phone-preview/preview.py --interact tests/ui/backup-file.js --interact tests/ui/backup.js --interact tests/ui/chick-fil-a.js --interact tests/ui/energy-coffee.js --interact tests/ui/feel-checkin.js --interact tests/ui/food-checkin.js --interact tests/ui/food-flow.js --interact tests/ui/injury.js --interact tests/ui/lift-plan.js --interact tests/ui/meal-price.js --interact tests/ui/meal-sections.js --interact tests/ui/online-search.js --interact tests/ui/processing.js --interact tests/ui/redesign.js --interact tests/ui/rest-timer.js --interact tests/ui/restore.js --interact tests/ui/savings.js --interact tests/ui/snack-ideas.js --interact tests/ui/snacks-search.js --interact tests/ui/swipe-close.js --interact tests/ui/timestamps.js --interact tests/ui/tray.js --interact tests/ui/updates.js --interact tests/ui/water-pouches.js --interact tests/ui/workout.js --budget 120000`, then the same with `--dark`. Expected: all 25 PASS, 0 JS errors.
  - Tab screenshots, light and dark: `python .claude/skills/phone-preview/preview.py --out <scratchpad>/preview-c`. Read each one.
  - Check that `sw.js` says v37, `version.js` says 37, `ASSETS` lists `savings-core.js` and `savings.js`, and `git diff main --stat` touches only the files this plan lists.
- [ ] **Step 2: Progress logs.** Add detailed-log rows for each step C commit (from `git log`), including the spec commit `9f518dd`. Add one summary paragraph: "2026-11-0x — Step C: savings and energy drinks → coffee (v37)". Commit them with Sean's approval.
- [ ] **Step 3: Push (Sean's yes required).** Fast-forward `main` to `batch1-stepC`, then `git push`. Verify the live site: `curl -s https://seanr9242000.github.io/weight-tracker/version.js` shows `APP_VERSION = 37` (this can take a minute or two).
- [ ] **Step 4: Phone check with Sean.** If a touch problem shows only on the iPhone, use the on-device event-log probe (https://claude.ai/artifact/7wjC1tJ1WdUq6kia3hUUFw).
  1. Reopen the app without reinstalling. It shows "Updated to v37".
  2. Today shows "💵 $X saved this month" under the rings. Tap it: the drawer shows this week / this month / all time, four rows with the figures behind them, and the note on which days count. Swipe it closed.
  3. + sheet → Energy drink: the toast says "C4 Energy (16 oz) logged", and Undo works. Coffee logs the homemade latte. Both land in Snacks.
  4. Log a Chick-fil-A meal through the tray: "Paid $" shows next to Log. Type the real price and log it. Tap one of its entries in the Food log: "Paid for this meal" shows that price.
  5. A tray with only the Dunkin' latte shows no "Paid $".
  6. Close today's food log, then check the chip and drawer again (food lines appear). Open it again and they drop out.
  7. Progress → Savings: the weekly bars (a bad week dips below the line) and the settings card. Change a price and watch the figures move. Blank a field and it shows the default.
  8. Progress → Habits: the stats card is on top, then the "Energy drinks → coffee" card with this week's counts, the streak and 7 days.
  9. Tap a C4 entry → Nutrition per serving → fix a number to match his can, then save. The next C4 logged uses it.
  10. Do the "Saved" (Zyn) figure and the baselines look right to Sean?
- [ ] **Step 5: Hand-off.** Next is step D (water reminders), then E (restaurant database probe). Carry the appendix below into step D's plan.

---

## Appendix: backlog carried forward

These items were checked on 2026-11-01 and are still open unless marked. Each was triaged "can wait". Pick them up when a later step touches the same file.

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
- ~~"Ate at" edited before midnight and logged after it lands about 23 h in the future~~ → fixed in Task 3 (`trayLogTime`).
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
  - the reminders.js ping-once rule for optional items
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
