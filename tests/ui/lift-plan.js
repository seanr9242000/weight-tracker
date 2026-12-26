// Train tab Lifts card and Edit plan (step T).
await reload({ "coach-injury": null }, "train-panel");
eq("nothing planned yet", $("#lift-next").textContent, "No training planned yet. Pick days in the weekly check.");
await reload({ "coach-injury": null, "coach-loop-start": today,
  "coach-weeks": { [app().weekDates(day(1))[0]]: { games: {}, tipoffs: {}, train: [day(1)], confirmed: {} } } }, "train-panel");
check("Lifts card on Train", Boolean($("#lifts-card")));
check("next lift line", $("#lift-next").textContent.startsWith("Next: "), $("#lift-next").textContent);
check("no workouts yet", $("#lift-history-empty").style.display === "block");

click("#lift-plan-btn");
check("editor open", !$("#lift-plan-editor").hidden);
eq("button says Done", $("#lift-plan-btn").textContent, "Done");
const rows = () => $$(".plan-row", $("#lift-plan-editor"));
eq("Upper A first", $(".plan-ex", rows()[0]).value, "bench-press");
fill($(".plan-sets", rows()[0]), "4");
eq("sets saved", ls("lift-plan").days.upperA[0].sets, 4);
fill($(".plan-ex", rows()[0]), "db-bench-press");
eq("swap made default", [ls("lift-plan").days.upperA[0].exId, ls("lift-plan").days.upperA[0].baseId], ["db-bench-press", "bench-press"]);
click(".plan-down", rows()[0]);
eq("moved down", ls("lift-plan").days.upperA.slice(0, 2).map((r) => r.exId), ["seated-cable-row", "db-bench-press"]);
check("first row can't move up", $(".plan-up", rows()[0]).disabled);
click(".plan-remove", rows()[1]);
check("removed", !ls("lift-plan").days.upperA.some((r) => r.exId === "db-bench-press"));
fill(".plan-add-select", "push-up");
clickText("Add", $("#lift-plan-editor"));
eq("added at the end", ls("lift-plan").days.upperA.at(-1), { exId: "push-up", baseId: "push-up", sets: 3, repMin: 10, repMax: 12, rest: 75 });
fill($(".plan-rep-max", rows()[0]), "2");
eq("reps can't cross", [ls("lift-plan").days.upperA[0].repMin, app().liftPlan(ls("lift-plan")).days.upperA[0].repMax], [8, 8]);
clickText("Lower A", $("#lift-plan-editor"));
eq("other day", $(".plan-ex", rows()[0]).value, "leg-extension");
const bike = rows().at(-1);
check("timed row edits minutes only", Boolean($(".plan-min", bike)) && !$(".plan-sets", bike));
fill($(".plan-min", bike), "10");
eq("minutes saved", [ls("lift-plan").days.lowerA.at(-1).repMin, ls("lift-plan").days.lowerA.at(-1).repMax], [10, 10]);

// An edit doesn't change a workout already in progress.
click("#lift-start-btn");
check("Train starts a workout", !$("#workout").hidden);
const startedIds = ls("lift-active").exercises.map((e) => e.exId);
click("#workout-min");
tab("train-panel");
eq("Train says Resume", $("#lift-start-btn").textContent, "Resume workout");
clickText(app().liftDayName(ls("lift-active").day), $("#lift-plan-editor"));
click(".plan-remove", rows()[0]);
eq("active workout untouched by edits", ls("lift-active").exercises.map((e) => e.exId), startedIds);

// Reset to default.
app().confirm = () => true;
clickText("Reset to default", $("#lift-plan-editor"));
eq("reset", [ls("lift-plan").days, app().liftPlan(ls("lift-plan")).days.upperA.length], [{}, 6]);

// An emptied day can't start an empty workout.
await reload({ "coach-started-at": "0", "coach-injury": null, "lift-plan": { days: { upperA: [], lowerA: [], upperB: [], lowerB: [] } } }, "train-panel");
click("#lift-start-btn");
check("empty day doesn't start", ls("lift-active") === null && $("#workout").hidden);
check("says why", $("#toast-text").textContent.includes("has no exercises"));

// History: newest first, with Delete.
await reload({ "coach-started-at": "0", "coach-injury": null, "lift-sessions": [{
  id: "s1", date: today, day: "lowerA", start: Date.now() - 50 * 60000, end: Date.now(),
  exercises: [{ exId: "leg-extension", baseId: "leg-extension", sets: [{ w: 50, reps: 12, min: null }, { w: 50, reps: 12, min: null }] }] }] }, "train-panel");
eq("history row", $("#lift-history li .entry-weight").textContent, "Lower A · 50 min");
check("history meta", $("#lift-history li .entry-meta").textContent.endsWith("2 sets"));
app().confirm = () => true;
clickText("Delete", $("#lift-history"));
eq("deleted", ls("lift-sessions"), []);
check("empty again", $("#lift-history-empty").style.display === "block");

// ---- v42: full body or Upper/Lower ----
const lift = { "coach-started-at": "0", "coach-injury": null };
const next = () => $("#lift-next").textContent;
const planned = { ...lift, "coach-loop-start": today, "coach-weeks": { [app().weekDates(day(1))[0]]: { games: {}, tipoffs: {}, train: [day(1)], confirmed: {} } } };
const card = () => !$("#lift-mode-card").hidden;
const dayTabs = () => $$(".plan-days .seg-btn").map((b) => b.textContent);
const editorIds = () => rows().map((r) => $(".plan-ex", r).value);
await reload(planned, "train-panel");
check("the card asks", card());
check("nothing changes until he picks", next().includes("Upper A"), next());
click("#lift-mode-full");
eq("full body", [card(), ls("lift-plan").mode], [false, "full"]);
check("next is Full A", next().includes("Full A"), next());
click("#toast-undo");
check("Undo asks again", card() && next().includes("Upper A"));
click("#lift-mode-full");
click("#lift-start-btn");
eq("Full A with its prep", [ls("lift-active").day, ls("lift-active").exercises.length, $$(".prep-label", $("#workout")).length], ["fullA", 8, 1]);
eq("days to choose from", $$("#workout-day option").map((o) => o.textContent), ["Full A", "Full B"]);
const exs = () => $$(".workout-ex");
eq("plank is in seconds", [$(".workout-ex-target", exs()[4]).textContent, $(".set-reps", exs()[4]).placeholder], ["3 × 30–45 sec · rest 1:15", "sec"]);
eq("prep has no rest", $(".workout-ex-target", exs()[5]).textContent, "2 × 10");
click(".set-check", exs()[4]);
eq("asks for seconds", $("#toast-text").textContent, "Enter the seconds first.");
fill($(".set-reps", exs()[5]), "10");
click(".set-check", exs()[5]);
check("no rest timer after prep", $("#rest-bar").hidden);
fill($(".set-reps", exs()[4]), "40");
click(".set-check", exs()[4]);
check("a rest timer after a plank", !$("#rest-bar").hidden);
click("#workout-stop");
clickText("Finish", $("#workout-finish"));
tab("train-panel");
check("then Full B", next().includes("Full B"), next());

// Edit plan follows the mode, and can switch it.
click("#lift-plan-btn");
eq("two days", dayTabs(), ["Full A", "Full B"]);
fill($(".plan-sets", rows()[0]), "4");
eq("only the edited day is stored", Object.keys(ls("lift-plan").days), ["fullA"]);
fill(".plan-add-select", "push-up");
clickText("Add", $("#lift-plan-editor"));
eq("a new lift goes above the prep", editorIds().slice(4, 7), ["plank", "push-up", "small-jumps"]);
fill(".plan-own input", "Band ankle turns");
click(".plan-own button");
const own = Object.keys(ls("lift-plan").custom)[0];
eq("his own is last, in the prep block", [ls("lift-plan").custom[own].name, ls("lift-plan").days.fullA.at(-1)], ["Band ankle turns", { exId: own, baseId: own, sets: 2, repMin: 10, repMax: 10, rest: 0, prep: true }]);
check("and shows its name", $(".plan-ex", rows().at(-1)).textContent === "Band ankle turns");
click(".plan-own button");
eq("an empty name adds nothing", Object.keys(ls("lift-plan").custom).length, 1);
fill(".plan-own input", "band ankle turns");
click(".plan-own button");
eq("the same name is the same exercise", [Object.keys(ls("lift-plan").custom).length, ls("lift-plan").days.fullA.at(-1).exId], [1, own]);
click(".plan-remove", rows().at(-1));
clickText("Upper/Lower", $("#lift-plan-editor"));
eq("switched", [ls("lift-plan").mode, dayTabs()], ["split", ["Upper A", "Lower A", "Upper B", "Lower B"]]);
clickText("Lower A", $(".plan-days"));
eq("normal legs", editorIds(), ["leg-press", "db-rdl", "leg-extension", "seated-leg-curl", "calf-raise", "machine-crunch"]);
clickText("Full body", $("#lift-plan-editor"));
eq("his edits are still there", $(".plan-sets", rows()[0]).value, "4");
clickText("Full B", $(".plan-days"));
click("#lift-start-btn");
fill("#workout-day", "fullA");
const ownRow = exs().at(-1);
eq("his own exercise is in the workout", $(".workout-ex-name", ownRow).textContent, "Band ankle turns");
fill($(".set-reps", ownRow), "12");
click(".set-check", ownRow);
await reload(Object.fromEntries(Object.keys(app().localStorage).map((k) => [k, app().localStorage.getItem(k)])));
eq("named after a reload", $(".workout-ex-name", exs().at(-1)).textContent, "Band ankle turns");
click("#workout-stop");
clickText("Finish", $("#workout-finish"));
eq("and logged", ls("lift-sessions").at(-1).exercises.map((e) => [e.exId, e.sets[0].reps]), [[own, 12]]);
tab("train-panel");
click("#lift-plan-btn");
app().confirm = () => true;
clickText("Reset to default", $("#lift-plan-editor"));
eq("Reset keeps the mode and his exercise", [ls("lift-plan").mode, ls("lift-plan").days, Object.keys(ls("lift-plan").custom)], ["full", {}, [own]]);

// Keep Upper/Lower.
await reload(planned, "train-panel");
click("#lift-mode-split");
check("same next day", next().includes("Upper A") && !card());
click("#lift-start-btn");
fill("#workout-day", "lowerA");
eq("normal lower day", ls("lift-active").exercises.map((e) => e.exId).slice(0, 2), ["leg-press", "db-rdl"]);

// Not while injured.
await reload({ ...planned, "coach-injury": { part: "wrist", start: day(-1), until: day(9), note: "", pt: [] } }, "train-panel");
check("no card while injured", !card());

// Before he picks, a safe day is the lower day, so an edit made while hurt carries over.
await reload({ ...planned, "coach-injury": { part: "ankle", start: day(-1), until: day(9), note: "", pt: [] } }, "train-panel");
click("#lift-plan-btn");
clickText("Safe legs A", $(".plan-days"));
fill($(".plan-sets", rows()[0]), "5");
eq("same day, both names", ["lowerA", "safeA"].map((d) => app().liftPlan(ls("lift-plan")).days[d][0].sets), [5, 5]);
