// Go-to orders (v43): one tap from Today's lunch and dinner, first in the
// food sheet, saved from a tray or starred in My foods. All count as meals out.
const N = (kcal, protein = 10) => ({ ...app().emptyNutrients(), kcal, protein });
const base = { "coach-started-at": "0", "coach-injury": null, "ui-more-open": today, "coach-loop-start": day(-30), "coach-meals-start": day(-30) };
const line = () => $("#meals-out-line").textContent;
const titleOf = (id) => app().scheduleFor(today).find((i) => i.id === id).title;
const sheetRows = () => $$("#food-sheet-body .pick-row").map((r) => $(".pick-name", r).textContent);
const star = (name) => $(".star-btn", $$("#food-sheet-body .pick-line").find((l) => $(".pick-name", l).textContent === name));
const openMine = () => { app().openFoodSheet({ meal: "lunch" }); clickText("My foods", $("#food-sheet-tabs")); };

// Today's lunch: one tap.
await reload(base);
const lunch = () => item(titleOf("lunch"));
click(".check-box", lunch());
const goTo = $(".go-to-row", lunch());
eq("the row", [$(".pick-name", goTo).textContent, $(".pick-meta", goTo).textContent], ["My Chipotle bowl", "730 kcal · 48 g P"]);
// Weekends have no planned lunch, only its buttons.
check("under what's planned", Boolean(goTo.compareDocumentPosition($(".meal-name", lunch()) || $(".meal-actions", lunch())) & 2));
click(goTo);
eq("logged", ls("food-log").map((e) => [e.name, e.slot, e.meal, e.out, e.n.kcal]), [["My Chipotle bowl", "lunch", "lunch", true, 730]]);
check("lunch is checked off", lunch().classList.contains("done"));
eq("one meal out", line(), "Meals out: 1 of 6");
click("#toast-undo");
eq("Undo", [line(), ls("food-log"), lunch().classList.contains("done")], ["Meals out: 0 of 6", [], false]);
click(".check-box", item(titleOf("breakfast")));
check("not at breakfast", !$(".go-to-row", item(titleOf("breakfast"))));

// The food sheet: first for lunch and dinner with nothing typed.
app().openFoodSheet({ meal: "dinner" });
eq("first for dinner", [$("#food-sheet-body .pick-section").textContent, sheetRows()[0]], ["Go-tos", "My Chipotle bowl"]);
click('#food-tray-meals [data-meal="breakfast"]');
check("not for breakfast", !sheetRows().includes("My Chipotle bowl"));
click('#food-tray-meals [data-meal="dinner"]');
eq("back for dinner", sheetRows()[0], "My Chipotle bowl");
fill(".food-search", "banana");
eq("typing searches", $$("#food-sheet-body .pick-section").length, 0);
fill(".food-search", "");
clickText("My Chipotle bowl", $("#food-sheet-body"));
click("#food-tray-log");
eq("counts, with the mark", [line(), ls("food-log")[0].out], ["Meals out: 1 of 6", true]);
app().relog(ls("food-log")[0]);
eq("logging it again counts too", line(), "Meals out: 2 of 6");

// A tray saved as a go-to: a USDA food and takeout.
await reload({ ...base, "food-library": [...ls("food-library"), { id: "usda-9", name: "Rice noodles", serving: "1 cup", n: N(200), confidence: "exact", source: "usda", processing: "whole" }] });
app().openFoodSheet({ meal: "dinner" });
clickText("My foods", $("#food-sheet-tabs"));
clickText("Rice noodles", $("#food-sheet-body"));
click('[aria-label="More"]', $("#food-tray-items"));
clickText("Takeout", $("#food-sheet-tabs"));
$$("#food-sheet-body .size-btn")[1].click();
const kcal = app().trayTotals([...$$("#food-tray-items .tray-item")].length ? app().eval("sheetTray.items") : []).kcal;
click("#go-to-save-btn");
$("#go-to-form").requestSubmit();
eq("needs a name", ls("coach-go-tos"), null);
fill("#go-to-name", "Thai place");
$("#go-to-form").requestSubmit();
const saved = ls("food-meals").at(-1);
eq("saved second", [ls("coach-go-tos"), saved.name, saved.slots, saved.items.length], [["meal-chipotle-bowl", saved.id], "Thai place", [], 2]);
eq("same calories", Math.round(app().mealNutrients(saved, ls("food-library"), []).n.kcal), Math.round(kcal));
eq("the tray now holds it", $$("#food-tray-items .tray-name").map((e) => e.textContent), ["Thai place"]);
click("#food-tray-log");
eq("one meal out", line(), "Meals out: 1 of 6");
eq("the same calories logged", Math.round(ls("food-log")[0].n.kcal), Math.round(kcal));

// Stars in My foods: three at most.
openMine();
eq("both are starred", ["My Chipotle bowl", "Thai place", "My Chipotle order"].map((n) => star(n).getAttribute("aria-pressed")), ["true", "true", "false"]);
click(star("My Chipotle order"));
eq("a third", ls("coach-go-tos").length, 3);
click(star("Eggs, shake, yogurt"));
eq("a fourth is refused", [ls("coach-go-tos").length, $("#toast-text").textContent, star("Eggs, shake, yogurt").getAttribute("aria-pressed")], [3, "Three go-tos at most. Take one off first.", "false"]);
clickText("Banana", $("#food-sheet-body"));
click("#go-to-save-btn");
check("saving a fourth is refused too", $("#go-to-form").hidden && $("#toast-text").textContent.startsWith("Three go-tos"));
click(star("Thai place"));
eq("taken off", [ls("coach-go-tos").includes(saved.id), ls("food-meals").some((m) => m.id === saved.id)], [false, true]);

// Starring a meal leaves an old log of it alone.
const eggs = { id: "e1", date: today, at: Date.now(), slot: "lunch", name: "Eggs, shake, yogurt", servings: 1, n: N(600), confidence: "exact", ref: { meal: ls("food-meals").find((m) => m.name === "Eggs, shake, yogurt").id }, meal: "lunch" };
await reload({ ...base, "food-log": [eggs] });
openMine();
click(star("Eggs, shake, yogurt"));
eq("still not a meal out", line(), "Meals out: 0 of 6");
clickText("Eggs, shake, yogurt", $("#food-sheet-body"));
click("#food-tray-log");
eq("picked as a go-to, it is", line(), "Meals out: 1 of 6");

// Drinks in the tray stay their own rows, so they still count as drinks.
await reload(base);
const trayNames = () => $$("#food-tray-items .tray-name").map((e) => e.textContent);
const addMine = (name) => { clickText("My foods", $("#food-sheet-tabs")); clickText(name, $("#food-sheet-body")); };
app().openFoodSheet({ meal: "dinner" });
for (const name of ["C4 Energy (16 oz)", "Light beer"]) addMine(name);
click("#go-to-save-btn");
fill("#go-to-name", "Just drinks");
$("#go-to-form").requestSubmit();
eq("drinks alone aren't a go-to", [ls("coach-go-tos"), trayNames(), $("#toast-text").textContent], [null, ["C4 Energy (16 oz)", "Light beer"], "Add some food first. Drinks are logged on their own."]);
addMine("Banana");
$("#go-to-form").requestSubmit();
const bar = ls("food-meals").at(-1);
eq("only the food is saved", [bar.name, bar.items.map((i) => i.foodId)], ["Just drinks", ["banana"]]);
eq("the drinks stay in the tray", [trayNames(), $("#toast-text").textContent], [["Just drinks", "C4 Energy (16 oz)", "Light beer"], "Just drinks saved as a go-to. Drinks stay separate."]);
click("#food-tray-log");
const byId = app().indexById(ls("food-library"));
eq("both still count", [ls("food-log").some((e) => app().entryHabit(e, byId) === "energy"), ls("food-log").some((e) => e.n.alcohol > 0), line()], [true, true, "Meals out: 1 of 6"]);

// Wednesday.
await reload(base);
const wed = app().shiftDate(app().weekDates(today)[0], 9);
app().todayLocalDateString = () => wed;
app().renderToday();
const cook = () => item("Grab 2 no-cook meals for Thursday and Friday");
check("on the plan", Boolean(cook()) && $("#plan-list").contains(cook()));
click(".check-box", cook());
check("one tap checks it off", cook().classList.contains("done"));
