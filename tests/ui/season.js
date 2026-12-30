// Weekly check sheet and the Season card on Train (v39). Fixed dates, since
// the real clock decides today's weekday.
const seed = {
  "coach-injury": null, "coach-loop-start": "2026-12-21", "coach-meals-start": "2026-12-21", "coach-sessions-start": "2026-12-21", "coach-weeks": {},
  "coach-season": { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null },
  "coach-visits": { last: today, welcome: null },
};
const MON = "2027-01-04";
const rows = () => $$("#weekly-rows .weekly-row");
const row = (key) => rows().find((r) => r.dataset.key === key);
const week = () => (ls("coach-weeks") || {})[MON] || {};
const gameTime = (d) => (app().scheduleFor(d).find((i) => i.id === "game") || {}).time;

// Opened on the Sunday before, so no day in it has passed.
const onSunday = (date) => { app().todayLocalDateString = () => date; };

// Defaults, and closing without an answer.
await reload(seed);
onSunday("2027-01-03");
app().openWeeklyCheck(MON);
check("sheet opens", !$("#weekly-sheet").hidden && !$("#weekly-scrim").hidden);
eq("five rows", rows().map((r) => r.dataset.key), ["special", "thursday", "tipoff:2027-01-05", "train", "meals-out"]);
eq("nothing confirmed", $$(".weekly-ok", $("#weekly-rows")).map((b) => b.textContent), ["OK", "OK", "OK"]);
eq("defaults selected", [$(".chip.active", row("thursday")).textContent, $("input", row("tipoff:2027-01-05")).value], ["No", "19:00"]);
click("#weekly-done");
check("sheet closes", $("#weekly-sheet").hidden && $("#weekly-scrim").hidden);
check("closing confirms nothing", Object.keys(week().confirmed || {}).length === 0);
eq("closing marks Sunday's check done", ls("coach-checkins")["2027-01-03|plan-week"].status, "done");

// Answers.
app().openWeeklyCheck(MON);
clickText("Yes", row("thursday"));
eq("Thursday saved", week().games["2027-01-07"], true);
check("Thursday gets a tip-off row", Boolean(row("tipoff:2027-01-07")));
eq("its OK turned into a check", $(".weekly-ok", row("thursday")).textContent, "✓");
fill($("input", row("tipoff:2027-01-05")), "20:15");
eq("tip-off saved", week().tipoffs["2027-01-05"], "20:15");
eq("tip-off row confirmed", $(".weekly-ok", row("tipoff:2027-01-05")).textContent, "✓");
eq("Thursday's default follows it", $("input", row("tipoff:2027-01-07")).value, "20:15");
eq("game at 20:15", gameTime("2027-01-05"), "20:15");
clickText("OK", row("tipoff:2027-01-07"));
eq("OK confirms the default", week().tipoffs["2027-01-07"], "20:15");
click('[data-date="2027-01-06"]', row("train"));
eq("training planned", app().scheduleFor("2027-01-06").some((i) => i.id === "train"), true);
check("the week's games shape the hint", $(".hint", row("train")).textContent.startsWith("2 games"), $(".hint", row("train"))?.textContent);
click('[data-date="2027-01-06"]', row("train"));
eq("tap again removes it", app().scheduleFor("2027-01-06").some((i) => i.id === "train"), false);
click("#weekly-scrim");
check("scrim closes it", $("#weekly-sheet").hidden);

// The Zyn row, from the second week.
const S6 = { from: "2027-01-04", allowance: 6, firstPouch: 30 };
const S4 = { from: "2027-01-11", allowance: 4, firstPouch: 60 };
await reload({ ...seed, "coach-taper-steps": [S6] });
onSunday("2027-01-03");
app().openWeeklyCheck(MON);
check("nothing to choose in week 1", !row("zyn"));
app().closeWeeklyCheck();
onSunday("2027-01-10");
app().openWeeklyCheck("2027-01-11");
eq("the question", $(".weekly-label", row("zyn")).textContent, "Step down to 4 or stay at 6?");
eq("stay is the default", $(".chip.active", row("zyn")).textContent, "Stay at 6");
click("#weekly-done");
eq("no answer means stay", ls("coach-taper-steps"), [S6]);
app().openWeeklyCheck("2027-01-11");
clickText("Step down to 4", row("zyn"));
eq("steps down on Monday", ls("coach-taper-steps"), [S6, S4]);
eq("answered", $(".weekly-ok", row("zyn")).textContent, "✓");
clickText("✓", row("zyn"));
eq("OK keeps it", ls("coach-taper-steps"), [S6, S4]);
app().closeWeeklyCheck();
await reload({ ...seed, "coach-taper-steps": [{ ...S6, from: "2027-01-04" }, S4] });
app().todayLocalDateString = () => "2027-01-13";
app().openWeeklyCheck("2027-01-11");
check("midweek it's locked", $$(".chip", row("zyn")).every((c) => c.disabled) && !$(".weekly-ok", row("zyn")));
app().closeWeeklyCheck();

// Left open from Monday to Wednesday.
await reload({ ...seed, "coach-taper-steps": [S6] });
onSunday("2027-01-11");
app().openWeeklyCheck("2027-01-11");
onSunday("2027-01-13");
clickText("Step down to 4", row("zyn"));
eq("a late tap changes nothing", [ls("coach-taper-steps"), Boolean((ls("coach-weeks")["2027-01-11"] || {}).confirmed)], [[S6], false]);
check("and the row locks", $$(".chip", row("zyn")).every((c) => c.disabled));
app().closeWeeklyCheck();
onSunday("2027-01-11");
app().openWeeklyCheck("2027-01-11");
onSunday("2027-01-13");
app().document.dispatchEvent(new (app().Event)("visibilitychange"));
check("coming back redraws it", $$(".chip", row("zyn")).every((c) => c.disabled));
app().closeWeeklyCheck();

// Meals out: the count of the week that's ending.
const taps = (...dates) => dates.map((d, i) => ({ id: `${d}-${i}`, date: d, at: new Date(`${d}T12:00`).getTime() }));
const label = (key) => $(".weekly-label", row(key)).textContent;
const mealsLine = () => $("#meals-out-line").textContent;
await reload({ ...seed, "coach-ate-out": taps("2026-12-29", "2026-12-30", "2026-12-31", "2027-01-02", "2027-01-05") });
onSunday("2027-01-03");
app().openWeeklyCheck(MON);
eq("on Sunday", label("meals-out"), "Meals out this week: 4. Right?");
app().closeWeeklyCheck();
eq("closing confirms nothing", ls("coach-meals-weeks"), null);
onSunday(MON);
app().openWeeklyCheck(MON);
eq("on Monday", label("meals-out"), "Meals out last week: 4. Right?");
clickText("Yes", row("meals-out"));
eq("Yes confirms that week", [ls("coach-meals-weeks")["2026-12-28"].count, ls("coach-meals-weeks")["2026-12-28"].seen, Object.keys(ls("coach-meals-weeks")).length], [4, 4, 1]);
check("and shows it", Boolean($(".weekly-ok.confirmed", row("meals-out"))));
app().closeWeeklyCheck();
onSunday("2027-01-03");
app().openWeeklyCheck(MON);
clickText("Fix it", row("meals-out"));
fill($("input", row("meals-out")), "");
clickText("Save", row("meals-out"));
eq("blank saves nothing", ls("coach-meals-weeks")["2026-12-28"].count, 4);
fill($("input", row("meals-out")), "5");
click(".chip", row("train"));
eq("a typed number is kept when another row redraws", $("input", row("meals-out")).value, "5");
clickText("Save", row("meals-out"));
eq("his number", [label("meals-out"), ls("coach-meals-weeks")["2026-12-28"].count], ["Meals out this week: 5. Right?", 5]);
eq("Today shows it", mealsLine(), "Meals out: 5 of 6");
check("no offer after one week", !row("meals-target"));
app().closeWeeklyCheck();
app().logAteOut();
eq("Sunday dinner still counts", mealsLine(), "Meals out: 6 of 6");

// The sheet left open into Monday: the answer goes to the week it's about.
await reload({ ...seed, "coach-ate-out": taps("2026-12-29", MON) });
onSunday("2027-01-03");
app().openWeeklyCheck(MON);
onSunday(MON);
clickText("Yes", row("meals-out"));
eq("the week on the row", Object.entries(ls("coach-meals-weeks")).map(([m, w]) => [m, w.count]), [["2026-12-28", 1]]);
app().closeWeeklyCheck();

// Two weeks in a row at 6 or under.
const agreed = { "2026-12-28": { count: 6, seen: 0, at: 1 } };
const openOffer = async () => {
  await reload({ ...seed, "coach-meals-weeks": agreed });
  onSunday("2027-01-10");
  app().openWeeklyCheck("2027-01-11");
  check("not until the second week is confirmed", !row("meals-target"));
  clickText("Yes", row("meals-out"));
};
await openOffer();
eq("the offer", label("meals-target"), "Two weeks in a row at 6 or under. Try 5?");
clickText("Try 5", row("meals-target"));
eq("from the coming Monday", ls("coach-meals-target"), [{ from: "2027-01-11", target: 5 }]);
eq("it's marked", $(".chip.active", row("meals-target")).textContent, "Try 5");
eq("this week still says 6", mealsLine(), "Meals out: 0 of 6");
app().closeWeeklyCheck();
onSunday("2027-01-11");
app().renderToday();
eq("next week is out of 5", mealsLine(), "Meals out: 0 of 5");
await openOffer();
clickText("Stay at 6", row("meals-target"));
eq("staying is an answer", [ls("coach-meals-target"), $(".chip.active", row("meals-target")).textContent], [[{ from: "2027-01-11", target: 6 }], "Stay at 6"]);
app().closeWeeklyCheck();

// When it's on Today.
await reload(seed);
const wf = (d) => app().weeklyCheckFor(d);
eq("Sunday and Monday", [wf("2027-01-03"), wf("2027-01-04")], [{ monday: MON, sunday: "2027-01-03" }, { monday: MON, sunday: "2027-01-03" }]);
eq("Tuesday", wf("2027-01-05"), null);
app().setCheckin("2027-01-03", "plan-week", { status: "done", at: 1 });
eq("closed: gone on Monday", wf("2027-01-04"), null);

// Days already past stay as they were.
const thisMon = app().weekDates(today)[0];
app().openWeeklyCheck(thisMon);
const dayChips = $$("[data-date]", row("train"));
eq("seven day chips", dayChips.length, 7);
check("past days are locked", dayChips.every((c) => c.disabled === (c.dataset.date < today)));
app().closeWeeklyCheck();

// On Today: a Monday, then a Sunday, with the app's clock moved there.
await reload(seed);
app().todayLocalDateString = () => MON;
app().renderToday();
eq("Monday still shows Sunday's check", $$("#plan-list .check-title").map((e) => e.textContent), ["Weekly check"]);
clickText("Open", item("Weekly check"));
eq("Open shows this week", $("#weekly-title").textContent, "Week of Jan 4");
app().closeWeeklyCheck();
check("closing clears it, and the empty plan card", !item("Weekly check") && $("#plan-card").hidden);
await reload(seed);
app().todayLocalDateString = () => "2027-01-03";
app().openChecklistItem("plan-week");
eq("Sunday's ping opens next week", $("#weekly-title").textContent, "Week of Jan 4");
app().closeWeeklyCheck();
check("Sunday keeps it, checked off", item("Weekly check").classList.contains("done"));

// After the last regular game.
await reload({ ...seed, "coach-season": { start: day(-14), weeks: 1, gameDays: [0, 1, 2, 3, 4, 5, 6], playoffsUntil: null } });
const last = app().lastRegularGame(ls("coach-season"));
app().openWeeklyCheck(thisMon);
check("asks about the playoffs", Boolean(row("playoffs")) && !row("next-season"));
clickText("Yes", row("playoffs"));
eq("yes runs two more weeks", ls("coach-season").playoffsUntil, app().shiftDate(last, 14));
eq("date is editable", $("input[type=date]", row("playoffs")).value, app().shiftDate(last, 14));
clickText("No", row("playoffs"));
eq("no ends the season", ls("coach-season").playoffsUntil, false);
check("then asks about the next session", Boolean(row("next-season")));
clickText("Save", row("next-season"));
check("needs a start date", $(".weekly-status", row("next-season")).textContent.length > 0);
fill($("input[type=date]", row("next-season")), day(30));
fill($("input[type=number]", row("next-season")), "6");
clickText("Save", row("next-season"));
eq("next season saved", [ls("coach-season").start, ls("coach-season").weeks, ls("coach-season").playoffsUntil, ls("coach-season-past").length], [day(30), 6, null, 1]);
app().closeWeeklyCheck();

// The playoffs answer never changes days already past.
const playoffWeek = { [thisMon]: { games: {}, tipoffs: {}, train: [], confirmed: { playoffs: 1 } } };
const everyDay = { start: day(-14), weeks: 1, gameDays: [0, 1, 2, 3, 4, 5, 6] };
const early = { ...seed, "coach-loop-start": day(-20) };
await reload({ ...early, "coach-weeks": playoffWeek, "coach-season": { ...everyDay, playoffsUntil: day(3) } });
eq("playoff games before the answer", [gameTime(day(-1)), gameTime(today)], ["19:00", "19:00"]);
app().openWeeklyCheck(thisMon);
clickText("No", row("playoffs"));
eq("No keeps yesterday's game, drops today's", [gameTime(day(-1)), gameTime(today)], ["19:00", undefined]);
eq("No is selected", $(".chip.active", row("playoffs")).textContent, "No");
app().closeWeeklyCheck();
await reload({ ...early, "coach-weeks": playoffWeek, "coach-season": { ...everyDay, playoffsUntil: day(3) } });
app().openWeeklyCheck(thisMon);
fill($("input[type=date]", row("playoffs")), day(-3));
eq("an earlier end date keeps yesterday's game", [gameTime(day(-1)), gameTime(today)], ["19:00", undefined]);
app().closeWeeklyCheck();
await reload({ ...early, "coach-season": { ...everyDay, playoffsUntil: null } });
app().openWeeklyCheck(thisMon);
clickText("Yes", row("playoffs"));
eq("a late Yes adds no game to yesterday", [gameTime(day(-1)), gameTime(today)], [undefined, "19:00"]);
app().closeWeeklyCheck();

// Edit day's tip-off is the next game's default.
await reload({ ...early, "coach-overrides": { [today]: { removed: [], moved: { game: "20:15" }, added: [] } }, "coach-season": { ...everyDay, weeks: 8, playoffsUntil: null } });
eq("moved tip-off carries on", [gameTime(today), gameTime(day(1))], ["20:15", "20:15"]);

// Adding the next season with Edit leaves the old playoffs date behind.
await reload({ ...early, "coach-season": { ...everyDay, start: day(-60), playoffsUntil: day(-40) } }, "train-panel");
click("#season-edit-btn");
fill("#season-start", day(10));
$("#season-form").requestSubmit();
eq("next season asks about its own playoffs", ls("coach-season").playoffsUntil, null);
check("summary has no old playoffs date", !$("#season-summary").textContent.includes("playoffs"), $("#season-summary").textContent);

// The Season card.
await reload(seed, "train-panel");
onSunday("2027-01-03");
eq("summary", $("#season-summary").textContent, "Tuesdays · Jan 5 – Feb 23");
click("#season-week-btn");
check("This week opens the sheet", !$("#weekly-sheet").hidden);
app().closeWeeklyCheck();
click("#season-edit-btn");
clickText("Tue", $("#season-days"));
$("#season-form").requestSubmit();
eq("needs a day", $("#season-status").textContent, "Add a start date, weeks and at least one game day.");
check("form stays open", !$("#season-form").hidden);
clickText("Wed", $("#season-days"));
fill("#season-weeks", "31");
$("#season-form").requestSubmit();
check("31 weeks is out of range", !$("#season-form").hidden);
fill("#season-weeks", "8");
$("#season-form").requestSubmit();
check("form closes", $("#season-form").hidden);
eq("new summary", $("#season-summary").textContent, "Wednesdays · Jan 6 – Feb 24");
eq("schedule follows", [gameTime("2027-01-13"), gameTime("2027-01-12")], ["19:00", undefined]);

// Final screenshot: the open sheet.
app().openWeeklyCheck(MON);
clickText("Yes", row("thursday") || rows()[0]);
