// Upgrading a phone that last ran v42, with gaps: nothing stored changes,
// meals out start at 6 a week, and past days don't get the new item.
const done = { status: "done", at: 1 };
const monday = app().weekDates(today)[0];
const wed = app().shiftDate(monday, -5); // last week's Wednesday
const old = day(-9);
const n = (kcal) => ({ kcal, protein: 40, carbs: 50, fat: 20, fiber: 5, sugar: 3, addedSugar: 0, sodium: 900, alcohol: 0, upf: 0 });
const food = (id, date, ref, extra = {}) => ({ id, date, slot: "lunch", name: id, servings: 1, n: n(730), confidence: "chain", ref, at: new Date(`${date}T12:30`).getTime(), ...extra });
const v42 = {
  "coach-loop-start": day(-20), "coach-sessions-start": day(-15), "coach-injury": null, "coach-taper-start": "2026-10-12", "coach-tracked-from": day(-5), "coach-zyn-note": "1",
  "savings-start": day(-10), "savings-energy-start": day(-10),
  "coach-taper-steps": [{ from: "2027-01-04", allowance: 6, firstPouch: 30 }],
  "coach-weeks": { [app().weekDates(old)[0]]: { games: {}, tipoffs: {}, train: [old], confirmed: {} } },
  "coach-checkins": { [`${old}|train`]: done, [`${day(-4)}|wake`]: done, [`${wed}|dinner`]: done },
  "coach-sessions": [{ id: "q1", date: day(-2), kind: "mobility", minutes: 10, at: 1 }],
  "coach-season": { start: "2020-01-07", weeks: 8, gameDays: [2], playoffsUntil: false },
  "lift-plan": { days: { upperA: [{ exId: "bench-press", baseId: "bench-press", sets: 4, repMin: 6, repMax: 8, rest: 120 }] } },
  "food-log": [
    food("Chipotle order", day(-6), { meal: "meal-chipotle" }),
    food("Bowl", day(-3), { meal: "meal-chipotle" }, { mealGroup: "g1" }),
    food("Chips", day(-3), { takeout: "asian", size: "medium" }, { mealGroup: "g1" }),
  ],
  "food-days": { [day(-3)]: { complete: true, at: 1 } },
  "food-meal-costs": { g1: 21.5 },
  "weight-tracker-entries": [{ id: "w1", date: day(-4), weight: 203, unit: "lbs" }],
};
const raw = (key) => app().localStorage.getItem(key);
await reload(v42);
for (const key of Object.keys(v42).filter((k) => v42[k])) eq(`${key} unchanged`, raw(key), typeof v42[key] === "string" ? v42[key] : JSON.stringify(v42[key]));
eq("meals out start today", raw("coach-meals-start"), today);
eq("nothing else is written for meals", ["coach-ate-out", "coach-meals-target", "coach-meals-weeks", "coach-go-tos", "coach-special"].map(raw), [null, null, null, null, null]);
// One closed day: 13.5/7 drinks at $9, 4.5/7 meals at $13.50 less the $21.50 he paid, one energy drink at $2.50.
const all = app().savingsFor({ from: null, to: today }, app().savingsData(today), null);
eq("savings total as in v42", Math.round(all.total * 100), Math.round((13.5 / 7 * 9 + 4.5 / 7 * 13.5 - 21.5 + 2.5) * 100));
check("a past Wednesday has no new item", !app().scheduleFor(wed).some((i) => i.id === "no-cook"));
await reload({});
eq("the start date stays", raw("coach-meals-start"), today);
