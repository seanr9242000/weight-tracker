// Upgrading a phone that last ran v38, with weeks of gaps: the new rules
// start today, and nothing logged before that changes.
const done = { status: "done", at: 1 };
// 20 scattered days, the latest 5 weeks ago. Every one has "I'm up";
// 9 also have the weigh-in, 3 only a weight entry, and 8 neither.
const offsets = [35, 36, 38, 39, 43, 44, 45, 50, 52, 53, 57, 60, 61, 66, 67, 71, 74, 80, 81, 90];
const checkins = {};
offsets.forEach((n, i) => {
  checkins[`${day(-n)}|wake`] = done;
  if (i < 9) checkins[`${day(-n)}|weigh`] = done;
  checkins[`${day(-n)}|lunch`] = i % 2 ? done : { status: "skipped", reason: "Forgot", at: 1 };
});
const weight = (n, lbs) => ({ id: `w${n}`, date: day(-n), weight: lbs, unit: "lbs" });
const entries = [weight(90, 206), weight(81, 205), weight(80, 204), weight(55, 203)]; // day 55 has a weight and no check-ins
const overrides = { [day(-39)]: { removed: ["lunch"], moved: { breakfast: "10:10" }, added: [{ id: "custom-1", time: "15:00", title: "Call the dentist", kind: "routine" }] } };
const v38 = {
  "coach-started-at": "1760000000000",
  "coach-checkins": checkins,
  "weight-tracker-entries": entries,
  "coach-overrides": overrides,
  "coach-injury": { part: "ankle", start: "2026-10-21", until: day(20), note: "Brace on", pt: [] },
  "coach-habit-log": [{ id: "h1", type: "pouch", at: Date.parse(`${day(-40)}T09:00`), date: day(-40), mg: 6 }],
  "food-log": [{ id: "f1", at: Date.parse(`${day(-36)}T12:00`), date: day(-36), slot: "lunch", name: "Sandwich", servings: 1, confidence: "exact", ref: { food: "sandwich" }, meal: "lunch",
    n: { kcal: 500, protein: 30, carbs: 50, fat: 15, fiber: 3, sugar: 5, addedSugar: 0, sodium: 900, alcohol: 0, upf: 0 } }],
  "water-log": [{ id: "a1", at: Date.parse(`${day(-36)}T12:00`), date: day(-36), oz: 16 }],
  "coach-reminders-on": "1",
};
const raw = (key) => app().localStorage.getItem(key);
const untouched = ["coach-checkins", "weight-tracker-entries", "coach-overrides", "coach-habit-log", "food-log", "water-log"];
const same = (label) => {
  for (const key of untouched) eq(`${label}: ${key} unchanged`, raw(key), JSON.stringify(v38[key]));
};
const again = () => new Promise((r) => { f.onload = () => setTimeout(r, 400); f.src = "/__preview/app?r=" + Math.random(); });

await reload(v38);
eq("the new rules start today", raw("coach-loop-start"), today);
eq("the season is there", ls("coach-season"), { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null });
eq("the ankle ends 2026-12-19, the rest of it stays", ls("coach-injury"), { ...v38["coach-injury"], until: "2026-12-19" });
same("upgrade");
eq("days shown up come from history", $("#total-line").textContent, "12 days shown up");
eq("warm welcome", $("#min-line").textContent, "Good to see you. Just today's two.");
eq("two items on top", $$("#min-list li").length, 2);
check("More is closed", $("#more-body").hidden);
check("nothing asks him to add more yet", $("#growth-offer").hidden);
check("reminders stay on, extras off", raw("coach-reminders-on") === "1" && !$$("#ping-groups input").some((b) => b.checked));

// Old days read exactly as they did.
const a = app();
const injuries = [ls("coach-injury")];
const oldWay = (d) => {
  const items = a.itemsForDate(d, overrides, injuries);
  const goal = a.waterGoal(ls("food-settings") || {}, 203, a.dayType(items));
  return a.withWaterChecks(items, undefined, goal, overrides[d]);
};
const differs = [...offsets, 55].map((n) => day(-n)).filter((d) => JSON.stringify(a.scheduleFor(d)) !== JSON.stringify(oldWay(d)));
eq("past schedules match the old rules", differs, []);
const edited = a.scheduleFor(day(-39));
check("an old Edit day still applies", edited.some((i) => i.title === "Call the dentist") && !edited.some((i) => i.id === "lunch") && edited.find((i) => i.id === "breakfast").time === "10:10");

// A second open is not a second upgrade.
app().localStorage.setItem("coach-loop-start", day(-3));
await again();
eq("the start date is set once", raw("coach-loop-start"), day(-3));

// Restoring a v38 backup onto v39: no start date in it, so it's set again.
const keys = Object.fromEntries(Object.entries(v38).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
await reload({ "coach-loop-start": day(-30), "coach-growth": { items: [{ id: "lunch", added: day(-20) }], lastOffer: day(-20) }, "coach-checkins": { [`${day(-1)}|wake`]: done } });
const made = app().collectBackup(app().localStorage, 1);
check("the restore writes something", app().applyBackup(app().localStorage, { ...made, keys }) > 5);
eq("the backup has no start date", raw("coach-loop-start"), null);
await again();
eq("restored: the rules start today", raw("coach-loop-start"), today);
same("restored");
eq("restored: same total", $("#total-line").textContent, "12 days shown up");
eq("restored: ankle ends 2026-12-19", ls("coach-injury").until, "2026-12-19");
eq("restored: back to two items", $$("#min-list li").map((li) => li.dataset.itemId), ["wake", "weigh"]);
