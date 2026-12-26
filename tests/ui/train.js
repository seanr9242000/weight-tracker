// Batch 2 step 4: "Train today", weekly sessions and 10-minute versions.
const monday = app().weekDates(today)[0];
const plan = (...ds) => { const w = {}; for (const d of ds) (w[app().weekDates(d)[0]] ||= { games: {}, tipoffs: {}, train: [], confirmed: {} }).train.push(d); return w; };
const base = { "coach-loop-start": day(-20), "coach-sessions-start": day(-20), "coach-injury": null, "coach-weeks": {},
  "coach-season": { start: "2020-01-07", weeks: 8, gameDays: [2], playoffsUntil: false } };
const planned = { ...base, "coach-weeks": plan(today) };
const sheet = () => $("#train-sheet");
const row = (kind) => $(`[data-kind="${kind}"]`, sheet());
const kinds = () => $$(".train-row", sheet()).map((r) => r.dataset.kind);
const buttons = (kind) => $$("button", row(kind)).map((b) => b.textContent);
const line = () => $("#session-line").textContent;
const trainItem = () => $('#plan-list li[data-item-id="train"]');
const oz = () => app().waterGoalFor(today);

// A day with nothing planned.
await reload(base);
check("nothing in the top part", $("#plan-card").hidden || !trainItem());
eq("no sessions yet", line(), "0 sessions this week");
const restOz = oz();
click("#train-btn");
check("the button opens the sheet", !sheet().hidden);
eq("suggested first, every kind there", [kinds()[0], [...kinds()].sort()], ["lift", ["conditioning", "game", "lift", "play"]]);
eq("one Suggested tag, on the first", $$(".train-tag", sheet()).map((t) => [t.closest(".train-row").dataset.kind, t.textContent]), [["lift", "Suggested"]]);
eq("lift", buttons("lift"), [`Start · ${app().liftDayName(app().nextLiftDay(today))}`, "10-minute version", "Already did it"]);
eq("conditioning", buttons("conditioning"), ["Start · 8 rounds, 20 min", "10 min easy intervals", "10 min brisk walk", "Already did it"]);
eq("play", buttons("play"), ["I played", "10-minute version"]);
eq("game", buttons("game"), ["Add today's game"]);

clickText("I played", row("play"));
check("logging closes the sheet", sheet().hidden);
eq("saved", ls("coach-sessions").map(({ id, at, ...s }) => s), [{ date: today, kind: "play" }]);
eq("one session", line(), "1 session this week");
eq("water goal goes up like a lift day", oz() - restOz, 20);
eq("toast", $("#toast-text").textContent, "Play logged · 1 session this week");
click("#toast-undo");
eq("Undo removes it", [ls("coach-sessions"), line(), oz()], [[], "0 sessions this week", restOz]);

// Words for the week.
click("#train-btn");
clickText("I played", row("play"));
click("#train-btn");
check("a done kind says so, last, with Remove", kinds().at(-1) === "play" && $(".train-tag.done", row("play")).textContent === "Done today" && buttons("play").join() === "Remove");
clickText("Already did it", row("conditioning"));
eq("two", line(), "2 sessions · Good week");
click("#train-btn");
clickText("Already did it", row("lift"));
eq("three", line(), "3 sessions · Full week");
check("the lift has its row, to rate", Boolean(item("Lift — 45 min")) && Boolean($(".feel-panel", item("Lift — 45 min"))));
click("#toast-undo");
eq("undoing the lift takes its row too", [line(), Boolean(item("Lift — 45 min"))], ["2 sessions · Good week", false]);
click("#train-btn");
clickText("Remove", row("play"));
eq("Remove in the sheet", line(), "1 session this week");
click("#train-btn");
clickText("Add today's game", row("game"));
check("game added", Boolean(item("League game")));
click("#train-btn");
check("no second game to add", buttons("game").length === 0);
eq("the game is suggested first", kinds()[0], "game");
click("#train-close");

// A planned day.
await reload(planned);
check("Train today is in the top part", Boolean(trainItem()) && !$("#plan-card").hidden);
const ping = () => app().pingRows(today).find((r) => r.item_id === "train" && r.day === today);
const wd = new Date(`${today}T12:00`).getDay();
eq("it pings at its time", Date.parse(ping().due_at), new Date(`${today}T${wd % 6 ? "17:45" : "10:30"}`).getTime());
check("no Skip on it", !byText("Skip", trainItem()));
click(".check-box", trainItem());
check("tapping it opens the sheet", !sheet().hidden);
clickText("I played", row("play"));
eq("shown done", [trainItem().classList.contains("done"), $(".check-title", trainItem()).textContent], [true, "Trained: play"]);
eq("its ping is done", ping().status, "done");
click("#toast-undo");
eq("Undo opens it again", [trainItem().classList.contains("done"), $(".check-title", trainItem()).textContent, ping().status], [false, "Train today", "pending"]);

// A 10-minute lift is a real workout.
click("#train-btn");
clickText("10-minute version", row("lift"));
check("workout open", !$("#workout").hidden);
eq("2 exercises, 2 sets each", ls("lift-active").exercises.map((e) => e.log.length), [2, 2]);
$$(".set-row", $("#workout")).slice(0, 1).forEach((r) => { fill($(".set-w", r), "100"); fill($(".set-reps", r), "8"); click(".set-check", r); });
click("#workout-stop");
clickText("Finish", $("#workout-finish"));
eq("saved with the workouts", [ls("lift-sessions").length, ls("lift-sessions")[0].short], [1, true]);
eq("counts the same", line(), "1 session this week");
check("one row for it, not two", Boolean(item("Lift — 45 min")) && !trainItem());

// An unused planned day leaves nothing behind.
await reload({ ...base, "coach-weeks": plan(day(-1)) });
check("yesterday's plan is gone", !trainItem() && !$("#plan-list").textContent.includes("Train"));

// Edit day can move it; its reminder opens the sheet.
await reload(planned);
click("#more-toggle");
click("#edit-day-btn");
fill($(".check-time-input", trainItem()), "18:30");
eq("moved", app().scheduleFor(today).find((i) => i.id === "train").time, "18:30");
await reload(planned, "food-panel", "item=train");
await wait(200);
check("the reminder opens the sheet", !sheet().hidden);
