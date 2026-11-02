// Meal prices (step C1): a "Paid $" field next to Log when the tray holds a
// meal out, the price stored per meal group, Undo removing it, and the
// entry panel adding or fixing a price later.
const N = (kcal) => ({ kcal, protein: 10, carbs: 10, fat: 5, fiber: 0, sugar: 0, addedSugar: 0, sodium: 100, alcohol: 0, upf: kcal });
await reload({ "coach-started-at": "0", "coach-injury": null }, "food-panel");
const paidRow = () => $("#food-tray-paid-row");
const pickChain = (name) => {
  clickText("Chains", $("#food-sheet-tabs"));
  clickText(name, $("#food-sheet-body"));
};

click("#food-log-btn");
check("empty tray: no Paid field", paidRow().hidden);
clickText("Search", $("#food-sheet-tabs"));
fill(".food-search", "banana");
clickText("Banana", $("#food-sheet-body .search-results"));
check("banana only: no Paid field", paidRow().hidden);
click('[aria-label="Remove"]', $$("#food-tray-items .tray-item")[0]);
pickChain("Dunkin' caramel iced latte (medium)");
check("latte-only tray: no Paid field", paidRow().hidden);
pickChain("Chick-fil-A Chicken Sandwich");
check("chain item shows Paid", !paidRow().hidden);
eq("placeholder is the default price", $("#food-tray-paid").placeholder, "13.50");
fill("#food-tray-paid", "18.5");
click("#food-tray-log");
const group = ls("food-log")[0].mealGroup;
eq("price stored for the meal group", ls("food-meal-costs"), { [group]: 18.5 });
click("#toast-undo");
eq("undo removes the price", ls("food-meal-costs") || {}, {});
eq("undo removes the entries", ls("food-log") || [], []);

// Takeout shows it too; logging with it blank stores nothing.
click("#food-log-btn");
check("the typed price didn't stick to the next tray", $("#food-tray-paid").value === "");
clickText("Takeout", $("#food-sheet-tabs"));
$$("#food-sheet-body .size-btn")[1].click(); // Pizza, M
check("takeout shows Paid", !paidRow().hidden);
click("#food-tray-log");
eq("blank = no stored price", ls("food-meal-costs") || {}, {});

// The entry panel adds a price later, shows it, and clears it.
const pizza = ls("food-log").find((e) => e.ref && e.ref.takeout);
click($$(".food-entry").find((li) => li.textContent.includes("Pizza")));
check("entry panel shows Paid for this meal", Boolean(byText("Paid for this meal", $("#food-sheet-body"))));
fill('#food-sheet-body [name="paid"]', "22");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("price saved from the panel", ls("food-meal-costs")[pizza.mealGroup], 22);
click($$(".food-entry").find((li) => li.textContent.includes("Pizza")));
eq("panel shows the saved price", $('#food-sheet-body [name="paid"]').value, "22");
fill('#food-sheet-body [name="paid"]', "-4");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("an invalid price is ignored", ls("food-meal-costs")[pizza.mealGroup], 22);
click($$(".food-entry").find((li) => li.textContent.includes("Pizza")));
fill('#food-sheet-body [name="paid"]', "");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("blank clears it", pizza.mealGroup in (ls("food-meal-costs") || {}), false);

// An entry logged on its own is keyed by its id; regular food shows no field.
await reload({ "coach-started-at": "0", "coach-injury": null, "food-log": [
  { id: "solo", date: today, at: Date.now(), slot: "extra", name: "Chick-fil-A Chicken Sandwich", servings: 1, n: N(420), confidence: "exact", ref: { food: "cfa-sandwich" }, meal: "lunch" },
  { id: "plain", date: today, at: Date.now(), slot: "extra", name: "Banana", servings: 1, n: N(105), confidence: "exact", ref: { food: "banana" }, meal: "snack" },
] }, "food-panel");
click($$(".food-entry").find((li) => li.textContent.includes("Chick-fil-A")));
fill('#food-sheet-body [name="paid"]', "9.99");
$("#food-sheet-body .meal-price-form").requestSubmit();
eq("ungrouped entry keyed by id", ls("food-meal-costs"), { solo: 9.99 });
click($$(".food-entry").find((li) => li.textContent.includes("Banana")));
check("no Paid field on regular food", !$('#food-sheet-body [name="paid"]'));
