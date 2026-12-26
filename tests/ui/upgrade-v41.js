// Upgrading a phone that last ran v41, with gaps: nothing logged changes,
// planned days already past keep their Lift, later ones say "Train today".
const done = { status: "done", at: 1 };
const monday = app().weekDates(today)[0];
const old = day(-9);
const weekOf = (d) => app().weekDates(d)[0];
const plan = (...ds) => ds.reduce((w, d) => { (w[weekOf(d)] ||= { games: {}, tipoffs: {}, train: [], confirmed: {} }).train.push(d); return w; }, {});
const v41 = {
  "coach-loop-start": day(-20), "coach-injury": null, "coach-taper-start": "2026-10-12", "coach-tracked-from": day(-5), "coach-zyn-note": "1",
  "coach-taper-steps": [{ from: "2027-01-04", allowance: 6, firstPouch: 30 }],
  "coach-weeks": plan(old, today, day(1), day(8)),
  "coach-checkins": { [`${old}|lift`]: done, [`${day(-4)}|wake`]: done, [`${today}|game`]: done },
  "coach-feel-log": [{ id: "f", date: old, itemId: "lift", kind: "lift", at: 1, energy: 4, ate: [] }],
  "lift-sessions": [{ id: "s1", date: old, day: "lowerA", start: 1, end: 60001, exercises: [{ exId: "leg-extension", baseId: "leg-extension", sets: [{ w: 50, reps: 12, min: null }] }] }],
  "lift-plan": { days: { upperA: [{ exId: "bench-press", baseId: "bench-press", sets: 4, repMin: 6, repMax: 8, rest: 120 }] } },
  "weight-tracker-entries": [{ id: "w1", date: day(-4), weight: 203, unit: "lbs" }],
  "weight-tracker-runs": [{ id: "r1", date: day(-3), type: "run", durationSeconds: 1500, distanceMiles: 2 }],
  "coach-season": { start: "2020-01-07", weeks: 8, gameDays: [2], playoffsUntil: false },
};
const raw = (key) => app().localStorage.getItem(key);
const has = (d, id) => app().scheduleFor(d).some((i) => i.id === id);
await reload(v41);
// Today was planned and has a game checked, so "Train today" is ticked too.
const { [`${today}|train`]: auto, ...checkins } = ls("coach-checkins");
eq("Train today ticks itself", [auto.status, auto.auto], ["done", true]);
eq("the other check-ins unchanged", checkins, v41["coach-checkins"]);
for (const key of Object.keys(v41).filter((k) => typeof v41[k] !== "string" && v41[k] && k !== "coach-checkins")) eq(`${key} unchanged`, raw(key), JSON.stringify(v41[key]));
eq("sessions start today", raw("coach-sessions-start"), today);
check("a planned day already past keeps its Lift", has(old, "lift") && !has(old, "train"));
check("today and later say Train today", [today, day(1), day(8)].every((d) => has(d, "train") && !has(d, "lift")));
eq("this week's checked game counts", $("#session-line").textContent.startsWith(app().daysBetween(monday, today) >= 3 ? "2 sessions" : "1 session"), true);

// Today's lift was already checked off in v41: it stays as it was.
await reload({ ...v41, "coach-checkins": { [`${today}|lift`]: done } });
eq("starts tomorrow instead", raw("coach-sessions-start"), day(1));
check("today keeps its Lift, with Rate it", Boolean(item("Lift — 45 min")) && Boolean($(".rate-btn", item("Lift — 45 min"))));
check("tomorrow is a Train day", has(day(1), "train"));
check("and today counts", $("#session-line").textContent.includes("session"));

// A workout in progress reopens with its sets and finishes.
const log = [{ w: 135, reps: 8, min: null, done: true }, { w: 135, reps: 8, min: null, done: false }];
await reload({ ...v41, "coach-checkins": {}, "lift-active": { id: "lift-1", date: today, day: "upperA", start: Date.now() - 60000, restEndsAt: null,
  exercises: [{ exId: "bench-press", baseId: "bench-press", sets: 2, repMin: 6, repMax: 8, rest: 120, skipped: false, log, suggestion: { kind: "hold", text: "" }, last: null }] } });
check("the workout is open", !$("#workout").hidden);
eq("with its set done", $$(".set-row.done").length, 1);
click("#workout-stop");
clickText("Finish", $("#workout-finish"));
eq("saved", ls("lift-sessions").length, 2);
check("counts this week", $("#session-line").textContent.includes("session"));
