/* Savings core: what quitting or cutting back saves against Sean's old
   habits, in dollars. Every line tells the truth: going over a baseline
   costs money here instead of being hidden (only Zyn is clamped per
   day). DOM-free like coach-core, so it's tested on its own; savings.js
   is the UI. Uses shiftDate/parseLocalDate (coach-core) and weekDates
   (food-core), and openTaps/filledKeys (meals-core). */

const SAVINGS_SETTINGS_KEY = "savings-settings";
const SAVINGS_START_KEY = "savings-start";
const SAVINGS_ENERGY_START_KEY = "savings-energy-start";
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

/* Restaurant food: a go-to order (`out`), a chain item, a takeout preset,
   or a saved meal with a chain item in it. Energy drinks and coffees never count, even from
   a chain (a Dunkin' latte isn't a restaurant meal). */
function isMealOutEntry(entry, byId, mealsById) {
  if (entryHabit(entry, byId)) return false;
  if (entry.out) return true;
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

/* Zyn: tracked days from the taper start, clamped at 0 per day.
   `pouches` holds only those days (see taper-core.js); a day that isn't
   in it says nothing, so it adds neither savings nor pouches. */
function zynSavings(range, taperStart, pouches, settings) {
  const s = savingsSettings(settings);
  const out = { days: 0, baseline: 0, actual: 0, avoided: 0, dollars: 0, started: Boolean(taperStart) && taperStart <= range.to };
  if (!taperStart) return out;
  for (let d = laterDate(range.from, taperStart); d <= range.to; d = shiftDate(d, 1)) {
    const used = pouches[d];
    if (used === undefined) continue;
    out.days++;
    out.baseline += s.zyn.perDay;
    out.actual += used;
    out.avoided += Math.max(0, s.zyn.perDay - used);
  }
  out.dollars = (out.avoided / s.zyn.perCan) * s.zyn.canPrice;
  return out;
}

/* One closed day's food-log counts. `openCount` "Ate out" taps have no
   food yet and cost the default; food whose key is in `filled` fills one,
   so it's a meal out whatever it is. */
function foodDaySavings(entries, byId, mealsById, costs, s, openCount = 0, filled = new Set()) {
  let drinks = 0;
  let energy = 0;
  let coffees = 0;
  let coffeeCost = 0;
  const meals = new Map(); // meal key -> what it cost
  const coffeeByMeal = {}; // meal key -> coffee prices inside it
  for (const e of entries) {
    if (e.n && e.n.alcohol > 0) drinks += e.servings;
    const habit = entryHabit(e, byId);
    if (habit === "energy") energy += e.servings;
    if (habit === "coffee") {
      const cost = e.servings * (Number(entryFood(e, byId).price) || 0);
      coffees += e.servings;
      coffeeCost += cost;
      coffeeByMeal[mealKey(e)] = (coffeeByMeal[mealKey(e)] || 0) + cost;
    }
    if (filled.has(mealKey(e)) || isMealOutEntry(e, byId, mealsById)) {
      const key = mealKey(e);
      if (!meals.has(key)) meals.set(key, Number.isFinite(costs[key]) ? costs[key] : s.mealsOut.price);
    }
  }
  let spent = openCount * s.mealsOut.price;
  for (const [key, cost] of meals) {
    // A typed receipt total includes the latte, which the energy line
    // already charges; a default price is food only.
    spent += Number.isFinite(costs[key]) ? Math.max(0, cost - (coffeeByMeal[key] || 0)) : cost;
  }
  return { drinks, energy, coffees, coffeeCost, mealsOut: meals.size + openCount, spent };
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
  // Energy drinks weren't loggable before v37, so earlier days say nothing.
  const energyFrom = laterDate(data.energyStart, start);
  const taps = data.taps || [];
  const filled = filledKeys(taps);
  const openOn = {};
  for (const t of openTaps(taps, data.log)) openOn[t.date] = (openOn[t.date] || 0) + 1;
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
    const f = foodDaySavings(byDate[d] || [], byId, mealsById, data.costs, s, openOn[d], filled);
    alcohol.days++;
    alcohol.baseline += s.alcohol.perWeek / 7;
    alcohol.actual += f.drinks;
    eatingOut.days++;
    eatingOut.baseline += s.mealsOut.perWeek / 7;
    eatingOut.actual += f.mealsOut;
    eatingOut.spent += f.spent;
    if (d < energyFrom) continue;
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
  const r = Math.round(x) + 0; // + 0 turns -0 into 0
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
    zyn: zyn.days ? `${countOf(zyn.avoided, "pouch", "pouches")} avoided · ${priceText(s.zyn.canPrice)} a can`
      : zyn.started ? "No confirmed days yet" : "Starts with your taper",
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

if (typeof module !== "undefined") {
  module.exports = {
    SAVINGS_DEFAULTS, savingsSettings, savingsStartDate, indexById, entryFood, entryHabit, isMealOutEntry, mealKey,
    zynSavings, savingsFor, habitCounts, energyWeek, energyFreeStreak, savingsRange, savingsByWeek, formatMoney, parseMoney, priceText, savingsLines,
  };
}
