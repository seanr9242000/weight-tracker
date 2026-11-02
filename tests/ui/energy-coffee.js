// Energy drinks -> coffee (step C2): two one-tap tiles on the + sheet, the
// three new foods in search and Chains, the Habits card, and a nutrition
// form on the habit drinks' entry panel.
await reload({ "coach-started-at": "0", "coach-injury": null });

// One-tap tiles log to Snacks, with Undo.
click("#fab");
check("Energy drink tile", Boolean($('.qa-tile[data-qa="energy"]')));
check("Coffee tile", Boolean($('.qa-tile[data-qa="coffee"]')));
click('.qa-tile[data-qa="energy"]');
let log = ls("food-log");
eq("C4 logged to snacks", [log.length, log[0].ref, log[0].meal, log[0].name], [1, { food: "c4-energy" }, "snack", "C4 Energy (16 oz)"]);
eq("toast", $("#toast-text").textContent, "C4 Energy (16 oz) logged");
click("#toast-undo");
eq("undo removes it", ls("food-log") || [], []);
click("#fab");
click('.qa-tile[data-qa="coffee"]');
eq("Coffee tile logs the homemade latte", ls("food-log")[0].ref, { food: "latte-homemade" });

// The Dunkin' latte is in Chains and search.
tab("food-panel");
click("#food-log-btn");
clickText("Chains", $("#food-sheet-tabs"));
check("Dunkin' latte in Chains", Boolean(byText("Dunkin' caramel iced latte (medium)", $("#food-sheet-body"))));
clickText("Search", $("#food-sheet-tabs"));
fill(".food-search", "caramel");
const names = $$("#food-sheet-body .search-results *").map((n) => n.textContent);
check("search finds both lattes", names.includes("Caramel iced latte (homemade)") && names.includes("Dunkin' caramel iced latte (medium)"), names.join(" | "));
click("#food-sheet-cancel");

// Habits card: this week, coffees, streak, 7 days.
click("#fab");
click('.qa-tile[data-qa="energy"]');
tab("progress-panel");
clickText("Habits", $("#progress-seg"));
const stats = () => $$("#energy-stats .stat-tile").map((t) => [$(".stat-value", t).textContent, $(".stat-label", t).textContent]);
eq("card stats after a C4 and a coffee", stats(), [["1", "Energy drinks this week · goal 0"], ["1", "Coffees this week"], ["0", "Energy-free days"]]);
eq("seven days", $$("#energy-week li").length, 7);
check("today's row is marked", $$("#energy-week li").at(-1).classList.contains("over"));
click("#fab");
click('.qa-tile[data-qa="energy"]');
click("#toast-undo");
tab("progress-panel");
eq("undo also updates the card", stats()[0][0], "1");

// Nutrition can be fixed on a habit drink's entry, not on other foods.
tab("food-panel");
click($$(".food-entry").find((li) => li.textContent.includes("C4 Energy")));
check("nutrition form on a habit drink", Boolean($("#food-sheet-body .nutrition-form")));
fill('#food-sheet-body .nutrition-form [name="kcal"]', "10");
$("#food-sheet-body .nutrition-form").requestSubmit();
eq("library food updated", ls("food-library").find((f) => f.id === "c4-energy").n.kcal, 10);
eq("this entry updated", ls("food-log").find((e) => e.ref && e.ref.food === "c4-energy").n.kcal, 10);
check("upf follows kcal on an ultra food", ls("food-log").find((e) => e.ref && e.ref.food === "c4-energy").n.upf === 10);
await reload({ "coach-started-at": "0", "coach-injury": null, "food-log": [{ id: "x1", date: today, at: Date.now(), slot: "extra", name: "Banana", servings: 1, n: { kcal: 105, protein: 1, carbs: 27, fat: 0, fiber: 3, sugar: 14, addedSugar: 0, sodium: 1, alcohol: 0, upf: 0 }, confidence: "exact", ref: { food: "banana" }, meal: "snack" }] }, "food-panel");
click(".food-entry");
check("no nutrition form on a regular food", !$("#food-sheet-body .nutrition-form"));
