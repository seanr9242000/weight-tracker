// Savings (step C1): the Today chip and drawer, Progress -> Savings with
// weekly bars and settings, and the Habits stats card on top. Money is
// compared with app().savingsFor, since the test runs on the real date.
const N = (kcal, alcohol = 0) => ({ kcal, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, addedSugar: 0, sodium: 0, alcohol, upf: 0 });
const seed = {
  "coach-started-at": "0", "coach-injury": null, "coach-taper-start": today, "savings-start": today,
  "food-days": { [today]: { complete: true, at: 0 } },
  "food-log": [{ id: "b1", date: today, at: Date.now(), slot: "extra", name: "Light beer", servings: 3, n: N(95, 11), confidence: "exact", ref: { food: "light-beer" }, meal: "dinner" }],
};
await reload(seed);
const money = (kind) => app().formatMoney(app().savingsFor(app().savingsRange(kind, today), app().savingsData(today), ls("savings-settings")).total);
const rows = (root) => $$(".savings-row", root).map((r) => [r.dataset.cat, $(".savings-row-num", r).textContent]);

// Today chip -> drawer.
const chip = () => $("#savings-chip");
check("chip under the rings", Boolean(chip()) && chip().closest("#today-stats"));
check("chip text", chip().textContent.includes(money("month")), chip().textContent);
click(chip());
check("drawer opens", !$("#savings-sheet").hidden);
eq("opens on This month", $("#savings-sheet-range .seg-btn.active").textContent, "This month");
eq("four rows", rows($("#savings-sheet")).map((r) => r[0]), ["zyn", "alcohol", "eatingOut", "energy"]);
eq("drawer total matches the chip", $("#savings-sheet .savings-total-num").textContent, money("month"));
const drinksRow = $('#savings-sheet .savings-row[data-cat="alcohol"]');
check("negative drinks row", drinksRow.classList.contains("neg") && $(".savings-row-num", drinksRow).textContent.startsWith("−$"), drinksRow.textContent);
check("drinks line explains it", $(".savings-row-line", drinksRow).textContent.includes("over baseline"), drinksRow.textContent);
check("note says which days count", $("#savings-sheet-note").textContent.includes("closed"));
clickText("All time", $("#savings-sheet-range"));
eq("All time switches", $("#savings-sheet .savings-total-num").textContent, money("all"));
click("#savings-sheet-close");
check("drawer closes", $("#savings-sheet").hidden);

// Un-closing today drops the food lines from the chip.
tab("food-panel");
click("#food-complete");
tab("today-panel");
const zynOnly = app().formatMoney(app().savingsFor(app().savingsRange("month", today), app().savingsData(today), null).zyn);
check("un-closing today drops the food lines", chip().textContent.includes(zynOnly), chip().textContent);
tab("food-panel");
click("#food-complete");
tab("today-panel");

// Progress -> Savings.
tab("progress-panel");
clickText("Savings", $("#progress-seg"));
check("Savings view shows", !$("#savings-view").hidden);
eq("view total", $("#savings-view .savings-total-num").textContent, money("month"));
eq("a bar row per line, 8 weeks each", $$("#savings-weeks .savings-week-row").map((r) => $$(".savings-bar", r).length), [8, 8, 8, 8]);
check("this week's drinks bar dips below zero", $$('#savings-weeks .savings-week-row[data-cat="alcohol"] .savings-bar-fill').at(-1).classList.contains("neg"));

// Settings save on change and clean blanks.
const field = (name) => $(`#savings-settings [name="${name}"]`);
eq("defaults shown", [field("zyn-perDay").value, field("alcohol-price").value, field("mealsOut-price").value], ["8", "9", "13.5"]);
fill(field("alcohol-price"), "10");
eq("stored", ls("savings-settings").alcohol.price, 10);
eq("view updates", $("#savings-view .savings-total-num").textContent, money("month"));
fill(field("alcohol-perWeek"), "");
eq("blank field shows the default", field("alcohol-perWeek").value, "13.5");
check("no NaN anywhere", !$("#savings-view").textContent.includes("NaN"));
eq("homemade latte price", field("coffee-latte-homemade").value, "1");
fill(field("coffee-latte-homemade"), "1.5");
eq("coffee price saved on the food", ls("food-library").find((f) => f.id === "latte-homemade").price, 1.5);
fill(field("coffee-latte-homemade"), "");
eq("blank coffee price restores the seed price", [field("coffee-latte-homemade").value, ls("food-library").find((f) => f.id === "latte-homemade").price], ["1", 1]);
eq("start date shown", field("savings-start").value, today);
eq("energy line starts on the first v37 day", app().localStorage.getItem("savings-energy-start"), today);

// The segment survives a reload.
await reload({ ...seed, "weight-tracker-progress-seg": "savings-view", "weight-tracker-active-tab": "progress-panel" }, "progress-panel");
check("Savings segment remembered", !$("#savings-view").hidden);

// Habits: the stats card is on top and Saved reads savings-core.
clickText("Habits", $("#progress-seg"));
eq("stats card first", $("#habits-view").firstElementChild.id, "habit-progress");
const saved = $$("#habit-stats .stat-tile").find((t) => $(".stat-label", t).textContent === "Saved");
eq("Saved tile = all-time Zyn", $(".stat-value", saved).textContent,
  app().formatMoney(app().zynSavings({ from: null, to: today }, today, app().trackedNow(), null).dollars));

// Zyn counts tracked days only (v40), with a one-time note about the drop.
const gappy = { ...seed, "coach-taper-start": day(-10), "coach-tracked-from": today,
  "coach-habit-log": [1, 2, 3, 4].map((n) => ({ id: `p${n}`, type: "pouch", date: day(-5), at: n })) };
const NOTE = "Days you didn't track no longer count as zero.";
await reload(gappy);
click("#savings-chip");
clickText("All time", $("#savings-sheet-range"));
const zynLine = () => $('#savings-sheet .savings-row[data-cat="zyn"] .savings-row-line').textContent;
eq("only the logged day counts", zynLine(), "4 pouches avoided · $5.50 a can");
check("the note says why", ($("#savings-sheet .zyn-note") || { textContent: "" }).textContent.includes(NOTE));
check("and it's on Habits", ($("#habit-progress .zyn-note") || { textContent: "" }).textContent.includes(NOTE));
clickText("Got it", $("#savings-sheet .zyn-note"));
eq("Got it hides it everywhere", $$(".zyn-note").length, 0);
await reload({ ...gappy, "coach-zyn-note": "1" });
eq("it stays hidden", $$(".zyn-note").length, 0);
await reload({ ...gappy, "coach-taper-start": day(-5), "coach-pouch-totals": { [day(-1)]: 0, [day(-2)]: 0, [day(-3)]: 0, [day(-4)]: 0 } });
click("#savings-chip");
clickText("All time", $("#savings-sheet-range"));
eq("confirmed zeros count", zynLine(), "36 pouches avoided · $5.50 a can");
eq("nothing dropped, no note", $$(".zyn-note").length, 0);
// Final screenshot: the note in the drawer.
await reload(gappy);
click("#savings-chip");
