/* Meals out: the pure rules for counting them, confirming a week and the
   weekly target. DOM-free, so it's tested on its own; meals.js is the
   storage and UI. Uses mealForTime (food-core), isMealOutEntry/mealKey
   (savings-core) and weekIsSpecial (loop-core).

   A tap is one "Ate out" press: { id, date, at, filled? }. `filled` is
   the mealKey of the food he added for it later. */

const MEALS_MATCH_MS = 2 * 60 * 60 * 1000;

/* Taps with no food behind them: never filled in, or filled with food
   that has since been deleted. */
function openTaps(taps, log) {
  const keys = new Set(log.map(mealKey));
  return taps.filter((t) => !t.filled || !keys.has(t.filled));
}

/* Meal keys that are a meal out because they fill a tap, whatever the
   food is. */
function filledKeys(taps) {
  return new Set(taps.filter((t) => t.filled).map((t) => t.filled));
}

/* Meals out on the given dates: restaurant meals, food that fills a tap,
   and taps still open. One meal counts once however it was logged. */
function mealsOutOn(dates, { log, taps, byId, mealsById }) {
  const want = new Set(dates);
  const filled = filledKeys(taps);
  const meals = new Set();
  for (const e of log) {
    if (want.has(e.date) && (filled.has(mealKey(e)) || isMealOutEntry(e, byId, mealsById))) meals.add(mealKey(e));
  }
  for (const t of openTaps(taps, log)) if (want.has(t.date)) meals.add(t.id);
  return meals.size;
}

/* The open tap a restaurant meal logged the normal way belongs to: one
   that day from the same meal, else one within two hours; the nearest if
   there are several. `meal` is the one he logged it under, so a lunch
   logged late still finds lunch's tap. "Snack" covers most of the day, so
   there only the two hours count. */
function matchTap(taps, log, { date, at, meal }) {
  const mealAt = (ms) => {
    const d = new Date(ms);
    return mealForTime(d.getHours() * 60 + d.getMinutes());
  };
  const logged = meal || mealAt(at);
  const away = (t) => Math.abs(t.at - at);
  const sameMeal = (t) => logged !== "snack" && mealAt(t.at) === logged;
  return openTaps(taps, log)
    .filter((t) => t.date === date && (sameMeal(t) || away(t) <= MEALS_MATCH_MS))
    .sort((a, b) => sameMeal(b) - sameMeal(a) || away(a) - away(b))[0] || null;
}

const MEALS_TARGET_DEFAULT = 6;
const MEALS_TARGET_MAX = 21;

/* The weekly target on a date. `steps` is [{ from: Monday, target }] in
   date order; finished weeks keep the target they had. */
function mealsTargetOn(steps, dateStr) {
  const step = steps.filter((s) => s.from <= dateStr).at(-1);
  return step ? step.target : MEALS_TARGET_DEFAULT;
}

/* A target from `monday` on. The newest choice wins, so any step on that
   Monday or later goes. */
function setMealsTarget(steps, monday, target) {
  return [...steps.filter((s) => s.from < monday), { from: monday, target }];
}

/* ---- Confirming a week ---- */

const MEALS_OFFER_TARGET = 5; // what two good weeks lead to
const MEALS_OFFER_MAX = 6;    // a week at or under this counts toward it

/* A week's count: his confirmed number plus whatever was logged after he
   answered, or what's logged when he hasn't. `week` is { count, seen, at },
   `seen` being the live count when he answered. */
function mealsWeekCount(week, live) {
  return week ? Math.max(0, week.count + live - week.seen) : live;
}

/* Whether to offer 5 from `monday`: the two newest weeks before it, not
   counting special ones, are both confirmed at 6 or under. Weeks from
   before the last time he picked a target don't count again. */
function mealsOffer({ steps, weeks, liveOn, special, monday }) {
  const before = shiftDate(monday, -1);
  if (mealsTargetOn(steps, before) <= MEALS_OFFER_TARGET) return false;
  const since = (steps.filter((s) => s.from <= before).at(-1) || { from: "" }).from;
  let good = 0;
  for (let m = shiftDate(monday, -7); good < 2; m = shiftDate(m, -7)) {
    if (weekIsSpecial(special, m)) continue;
    if (m < since || !weeks[m] || mealsWeekCount(weeks[m], liveOn(m)) > MEALS_OFFER_MAX) return false;
    good++;
  }
  return true;
}
