// "Ate out" (v43): one tap counts a meal, food can be added later, and a
// restaurant meal logged the normal way fills the tap instead of adding one.
const base = { "coach-started-at": "0", "coach-injury": null, "ui-more-open": today, "coach-meals-start": day(-30) };
const week = app().weekDates(today);
const at = (d, hhmm) => new Date(`${d}T${hhmm}`).getTime();
const tap = (id, d, hhmm = "12:40") => ({ id, date: d, at: at(d, hhmm) });
const line = () => $("#meals-out-line").textContent;
const rows = () => $$("#meals-out-taps .ate-out");
const tapTile = () => { click("#fab"); click('[data-qa="out"]'); };
const kcal = () => $("#food-kcal").textContent;
const toast = () => $("#toast-text").textContent;

// One tap, and Undo.
await reload(base);
eq("nothing yet", line(), "Meals out: 0 of 6");
const before = kcal();
tapTile();
check("the + sheet closes", $("#quick-add").hidden);
eq("toast", toast(), "Ate out, counted");
eq("counted", line(), "Meals out: 1 of 6");
eq("calories unchanged", kcal(), before);
eq("stored apart from the food log", [ls("coach-ate-out").length, ls("coach-ate-out")[0].date, (ls("food-log") || []).length], [1, today, 0]);
check("it shows in the Food tab's log too", $$("#food-log-list .ate-out").length === 1);
click("#toast-undo");
eq("Undo", [line(), ls("coach-ate-out")], ["Meals out: 0 of 6", []]);
eq("and its rows go", [rows().length, $$("#food-log-list .ate-out").length], [0, 0]);

// Fill in a tap from two days ago.
const past = day(-2);
const n = week.includes(past) ? 1 : 0;
await reload({ ...base, "coach-ate-out": [tap("t1", past)] });
eq("two days ago", [line(), rows().length], [`Meals out: ${n} of 6`, 1]);
clickText("Add what you ate", rows()[0]);
eq("Ate at starts at the tap's time", $("#food-tray-at").value, "12:40");
fill(".food-search", "banana");
clickText("Banana", $("#food-sheet-body .search-results"));
check("Paid shows for any food", !$("#food-tray-paid-row").hidden);
fill("#food-tray-paid", "17");
click("#food-sheet-cancel");
click("#fab");
click('[data-qa="food"]');
eq("the normal tray is its own", $$("#food-tray-items .tray-item").length, 0);
click("#food-sheet-cancel");
clickText("Add what you ate", rows()[0]);
eq("the tap's tray waited", $$("#food-tray-items .tray-item").length, 1);
click("#food-tray-log");
const entry = ls("food-log")[0];
eq("logged on the tap's day and time", [entry.date, entry.at, entry.slot, entry.meal], [past, at(past, "12:40"), "extra", "lunch"]);
eq("the tap points at it", ls("coach-ate-out")[0].filled, entry.mealGroup);
eq("what he paid", ls("food-meal-costs")[entry.mealGroup], 17);
eq("still counted once, and the row goes", [line(), rows().length], [`Meals out: ${n} of 6`, 0]);
click("#toast-undo");
eq("Undo brings the row back", [line(), rows().length], [`Meals out: ${n} of 6`, 1]);

// Food that filled today's tap: the editor prices it, and deleting it brings the row back.
const mins = app().minutesNow();
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const soup = { id: "e1", date: today, at: Date.now(), slot: "extra", name: "Soup", servings: 1, n: { ...app().emptyNutrients(), kcal: 300 }, confidence: "estimate", meal: "lunch", mealGroup: "g1" };
await reload({ ...base, "food-log": [soup], "coach-ate-out": [{ ...tap("t1", today, hhmm(mins)), filled: "g1" }] });
eq("filled", [line(), rows().length], ["Meals out: 1 of 6", 0]);
click($$("#food-log-list .food-entry").find((li) => li.textContent.includes("Soup")));
check("a filled tap's food has a price", Boolean($("#food-sheet-body .meal-price-form")));
clickText("Delete entry", $("#food-sheet-body"));
eq("deleted: the row is back", [line(), rows().length], ["Meals out: 1 of 6", 1]);
click('[aria-label="Remove"]', rows()[0]);
eq("a tap can be removed", [line(), rows().length, ls("coach-ate-out")], ["Meals out: 0 of 6", 0, []]);
click("#toast-undo");
eq("with Undo", [line(), rows().length], ["Meals out: 1 of 6", 1]);

// A tap, then the restaurant meal logged the normal way: still one.
await reload(base);
tapTile();
click("#fab");
click('[data-qa="food"]');
fill(".food-search", "chick-fil-a chicken sandwich");
clickText("Chick-fil-A Chicken Sandwich", $("#food-sheet-body .search-results"));
click("#food-tray-log");
eq("tray fills the tap", [line(), rows().length], ["Meals out: 1 of 6", 0]);
tapTile();
eq("a second meal out", line(), "Meals out: 2 of 6");
app().relog(ls("food-log")[0]);
eq("a one-tap log fills it too", [line(), rows().length], ["Meals out: 2 of 6", 0]);
tapTile();
app().relog({ name: "Banana", servings: 1, n: app().emptyNutrients(), confidence: "exact", ref: { food: "banana" } });
eq("home food doesn't", rows().length, 1);

// Over the target reads plainly, in the same color.
await reload({ ...base, "coach-ate-out": [1, 2, 3].map((i) => tap(`t${i}`, today, "00:01")) });
const color = app().getComputedStyle($("#meals-out-line")).color;
eq("three", line(), "Meals out: 3 of 6");
await reload({ ...base, "coach-ate-out": [1, 2, 3, 4, 5, 6, 7].map((i) => tap(`t${i}`, today, "00:01")) });
eq("seven", line(), "Meals out: 7 of 6");
eq("no red", app().getComputedStyle($("#meals-out-line")).color, color);

// Change the target: from this week on; last week keeps 6.
await reload({ ...base, "coach-ate-out": [tap("t1", today)] });
click("#meals-target-btn");
fill("#meals-target-input", "22");
$("#meals-target-form").requestSubmit();
eq("22 isn't a target", ls("coach-meals-target"), null);
fill("#meals-target-input", "5");
app().minuteTick();
eq("a typed number survives the minute tick", $("#meals-target-input").value, "5");
$("#meals-target-form").requestSubmit();
eq("changed", [line(), $("#meals-target-form").hidden], ["Meals out: 1 of 5", true]);
eq("from this Monday", ls("coach-meals-target"), [{ from: week[0], target: 5 }]);
eq("last week keeps 6", app().mealsTargetOn(ls("coach-meals-target"), app().shiftDate(week[0], -1)), 6);

// Only the last week's taps wait to be filled in.
await reload({ ...base, "coach-ate-out": [tap("old", day(-8)), tap("new", day(-6))] });
eq("older ones stop asking", rows().length, 1);

// The + sheet left open past midnight: the tap gets the day it was made.
await reload(base);
click("#fab");
const tomorrow = day(1);
app().todayLocalDateString = () => tomorrow;
app().Date.now = () => at(tomorrow, "00:20");
click('[data-qa="out"]');
eq("the new day", [ls("coach-ate-out")[0].date, ls("coach-ate-out")[0].at], [tomorrow, at(tomorrow, "00:20")]);

// Lunch logged late in the afternoon still fills lunch's tap, not a nearer one.
await reload({ ...base, "coach-ate-out": [tap("noon", tomorrow), tap("coffee", tomorrow, "14:45")] });
app().todayLocalDateString = () => tomorrow;
app().Date.now = () => at(tomorrow, "15:00");
app().openFoodSheet({ meal: "lunch" });
clickText("My Chipotle bowl", $("#food-sheet-body"));
click("#food-tray-log");
eq("the lunch tap is filled", ls("coach-ate-out").map((t) => [t.id, Boolean(t.filled)]), [["noon", true], ["coffee", false]]);
