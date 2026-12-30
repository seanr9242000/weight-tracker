// Special weeks (v43): a holiday or trip set from Today or the weekly check.
// Meals out, sessions and the taper aren't judged; the minimum stays.
const mon = app().weekDates(today)[0];
const sun = app().shiftDate(mon, 6);
const short = (d) => app().shortDate(d);
const base = { "coach-started-at": "0", "coach-injury": null, "ui-more-open": today, "coach-loop-start": day(-30), "coach-meals-start": day(-30), "coach-sessions-start": day(-30),
  "coach-weeks": {}, "coach-season": { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null }, "coach-visits": { last: today, welcome: null } };
const special = (over) => [{ start: day(-1), end: day(3), reason: "Trip", noScale: false, ...over }];
const line = () => $("#special-line").textContent;
const meals = () => $("#meals-out-line").textContent;
const minimum = () => $$("#min-list .check-title").map((e) => e.textContent);
const more = () => $$("#checklist .check-title").map((e) => e.textContent);
const weigh = "Weigh in before you brush";
const sheet = () => $("#special-sheet");
const taps = (n) => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, date: today, at: Date.now() }));
const setDates = (root, start, end) => { const [a, b] = $$("input[type=date]", root); fill(a, start); fill(b, end); };

// Set one from Today.
await reload({ ...base, "coach-ate-out": taps(3), "coach-sessions": ["pt", "conditioning", "play"].map((kind, i) => ({ id: `s${i}`, date: today, kind, at: Date.now() })) });
check("no line on a normal week", $("#special-line").hidden);
eq("a full week of sessions", $("#session-line").textContent, "3 sessions · Full week");
clickText("Holiday or trip?", $("#special-card"));
check("the sheet opens", !sheet().hidden);
setDates(sheet(), today, day(-1));
clickText("Save", sheet());
eq("backwards dates", [$(".special-status", sheet()).textContent, ls("coach-special")], ["The last day comes before the first.", null]);
setDates(sheet(), today, day(4));
clickText("Trip", sheet());
click("input[type=checkbox]", sheet());
clickText("Save", sheet());
eq("saved", [sheet().hidden, ls("coach-special")], [true, [{ start: today, end: day(4), reason: "Trip", noScale: true }]]);
eq("the week card says so", [line(), $("#special-line").hidden], [`Special week: Trip, until ${short(day(4))}`, false]);
eq("meals out aren't measured", [meals(), $("#meals-target-btn").hidden], ["Meals out: 3 · special week", true]);
eq("sessions show only the number", $("#session-line").textContent, "3 sessions this week");

// No scale: I'm up is enough.
eq("one thing in the minimum", minimum(), ["I'm up"]);
check("the weigh-in is under More", more().includes(weigh));
const total = $("#total-line").textContent;
click(".check-box", item("I'm up"));
check("one tap and the day counts", $("#min-line").textContent.startsWith("That's today's minimum") && $("#total-line").textContent !== total);
click("#fab");
check("+ doesn't suggest the scale", !$("#qa-suggest").textContent.includes("Weigh in"));
click('[data-qa="weight"]');
fill("#qa-weight-input", "201");
$("#qa-weight").requestSubmit();
eq("a weigh-in still saves", ls("weight-tracker-entries").map((e) => [e.date, e.weight]), [[today, 201]]);
check("and is checked off", item(weigh).classList.contains("done"));

// Overlap, edit, end early, remove.
clickText("Add another", $("#special-card"));
setDates(sheet(), day(3), day(9));
clickText("Save", sheet());
eq("overlap", $(".special-status", sheet()).textContent, "Those dates overlap one you already have.");
click(".special-close", sheet());
clickText("Edit", $("#special-card"));
check("one that starts today can only be removed", !byText("End it early", sheet()) && Boolean(byText("Remove", sheet())));
setDates(sheet(), today, day(2));
clickText("Holiday", sheet());
clickText("Save", sheet());
eq("edited", line(), `Special week: Holiday, until ${short(day(2))}`);
clickText("Edit", $("#special-card"));
clickText("Remove", sheet());
eq("removed", [ls("coach-special"), $("#special-line").hidden, minimum()], [[], true, ["I'm up", weigh]]);
click("#toast-undo");
eq("with Undo", ls("coach-special").length, 1);

await reload({ ...base, "coach-special": special() });
eq("started yesterday", line(), `Special week: Trip, until ${short(day(3))}`);
clickText("Edit", $("#special-card"));
clickText("End it early", sheet());
eq("ended yesterday", [ls("coach-special")[0].end, $("#special-line").hidden], [day(-1), true]);
eq("with a scale, the minimum is two", minimum().length, 2);

// Zyn: a step he already picked is taken back.
const S6 = { from: "2027-01-04", allowance: 6, firstPouch: 30 };
const S4 = { from: "2027-01-11", allowance: 4, firstPouch: 60 };
const weekly = () => $("#weekly-rows");
const row = (key) => $$(".weekly-row", weekly()).find((r) => r.dataset.key === key);
const on = (date) => { app().todayLocalDateString = () => date; app().renderToday(); };
await reload({ ...base, "coach-taper-steps": [S6, S4], "coach-ate-out": [], "coach-weeks": { "2027-01-11": { confirmed: { zyn: 1 } } } });
on("2027-01-10");
app().openWeeklyCheck("2027-01-11");
eq("on Sunday it asks about next week", $(".weekly-label", row("special")).textContent, "Anything special next week? A holiday or a trip?");
check("Zyn is asked", Boolean(row("zyn")));
clickText("Yes", row("special"));
eq("Yes is picked", $(".chip.active", row("special")).textContent, "Yes");
eq("prefilled Monday to Sunday", $$("input[type=date]", row("special")).map((i) => i.value), ["2027-01-11", "2027-01-17"]);
clickText("Save", row("special"));
eq("saved", ls("coach-special"), [{ start: "2027-01-11", end: "2027-01-17", reason: "", noScale: false }]);
check("the Zyn row goes", !row("zyn"));
eq("the step is taken back", ls("coach-taper-steps"), [S6]);
eq("and he's told", $("#toast-text").textContent, "Zyn stays at 6 that week. Your step to 4 is taken back.");
check("the row shows it", row("special").textContent.includes("Jan 11"));
clickText("Edit", row("special"));
clickText("Remove", row("special"));
check("removed: Zyn is asked again", ls("coach-special").length === 0 && Boolean(row("zyn")));
clickText("No", row("special"));
eq("No is an answer", [Boolean($(".weekly-ok.confirmed", row("special"))), $(".chip.active", row("special")).textContent], [true, "No"]);
app().closeWeeklyCheck();

// The week of January 4: the first step stays.
await reload({ ...base, "coach-taper-steps": [S6] });
on("2027-01-03");
app().openWeeklyCheck("2027-01-04");
clickText("Yes", row("special"));
clickText("Save", row("special"));
app().closeWeeklyCheck();
eq("the first step stays", ls("coach-taper-steps"), [S6]);
on("2027-01-05");
app().renderHabits();
check("and it isn't asked to start over", !$("#today-panel").textContent.includes("Which number are you on now?"));

// Three or more over the target.
await reload({ ...base, "coach-ate-out": taps(8) });
check("8 of 6: nothing", $("#busy-week-btn").hidden);
await reload({ ...base, "coach-ate-out": taps(9) });
eq("9 of 6", [meals(), $("#busy-week-btn").textContent, $("#busy-week-btn").hidden], ["Meals out: 9 of 6", "Busy week? Mark it special.", false]);
click("#busy-week-btn");
eq("that week's dates", $$("input[type=date]", sheet()).map((i) => i.value), [mon, sun]);
clickText("Save", sheet());
eq("marked", [meals(), $("#busy-week-btn").hidden], ["Meals out: 9 · special week", true]);

// One that ended earlier this week can still be taken off (v43 review).
await reload({ ...base, "coach-special": [{ start: "2027-01-05", end: "2027-01-06", reason: "Trip", noScale: false }] });
on("2027-01-08");
const listed = () => $$("#special-list .special-text").map((e) => e.textContent);
eq("it's still listed", listed(), [`Trip · ${short("2027-01-05")} – ${short("2027-01-06")}`]);
clickText("Edit", $("#special-card"));
check("it has already ended", !byText("End it early", sheet()));
clickText("Remove", sheet());
eq("and can be removed", [ls("coach-special"), listed()], [[], []]);
clickText("Holiday or trip?", $("#special-card"));
setDates(sheet(), "2027-01-01", "2027-01-03");
clickText("Save", sheet());
eq("a week that's over stays as it was", [$(".special-status", sheet()).textContent, ls("coach-special")], ["That week is already over.", []]);
click(".special-close", sheet());

// The weekly check keeps what he typed while other rows redraw.
await reload({ ...base, "coach-weeks": {} });
on("2027-01-10");
app().openWeeklyCheck("2027-01-11");
clickText("Yes", row("special"));
setDates(row("special"), "2027-01-13", "2027-01-15");
clickText("Trip", row("special"));
click("input[type=checkbox]", row("special"));
click(".chip", row("train"));
eq("the dates are kept", $$("input[type=date]", row("special")).map((i) => i.value), ["2027-01-13", "2027-01-15"]);
eq("and the reason and the scale", [$(".chip.small.active", row("special")).textContent, $("input[type=checkbox]", row("special")).checked], ["Trip", true]);

// Dates for another week don't answer this one.
setDates(row("special"), "2027-01-20", "2027-01-22");
clickText("Save", row("special"));
eq("saved for the other week", ls("coach-special").map((s) => s.start), ["2027-01-20"]);
eq("this week is still open", [Boolean($(".weekly-ok.confirmed", row("special"))), $$(".chip.active", row("special")).length], [false, 0]);
app().closeWeeklyCheck();
