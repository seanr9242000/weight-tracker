/* Savings UI (step C): the Energy drinks -> coffee card on Progress ->
   Habits, the Today chip and drawer, and Progress -> Savings. All the
   math is in savings-core.js; this file reads storage and renders. */

function renderEnergyCard() {
  const today = todayLocalDateString();
  const log = foodLog();
  const lib = foodLibrary();
  const week = habitCounts(log, lib, weekDates(today).filter((d) => d <= today));
  const start = laterDate(localStorage.getItem(SAVINGS_ENERGY_START_KEY), savingsStartDate(localStorage.getItem(SAVINGS_START_KEY), foodDays(), today));
  const grid = document.getElementById("energy-stats");
  grid.innerHTML = "";
  for (const [value, label] of [
    [fmtQty(week.energy), "Energy drinks this week · goal 0"],
    [fmtQty(week.coffee), "Coffees this week"],
    [`${energyFreeStreak(log, lib, today, start)}`, "Energy-free days"],
  ]) {
    const t = el("div", "stat-tile");
    t.append(el("div", "stat-value", value), el("div", "stat-label", label));
    grid.appendChild(t);
  }
  const list = document.getElementById("energy-week");
  list.innerHTML = "";
  for (const d of energyWeek(log, lib, today)) {
    const row = el("li", d.energy > 0 ? "over" : "");
    row.appendChild(el("span", "", new Date(d.date + "T12:00").toLocaleDateString(undefined, { weekday: "short" })));
    const bar = el("span", "pouch-bar");
    const fill = el("span", "pouch-bar-fill");
    fill.style.width = `${Math.min(100, (d.coffee / 2) * 100)}%`;
    bar.appendChild(fill);
    row.appendChild(bar);
    row.appendChild(el("span", "pouch-num", `${fmtQty(d.energy)} ⚡ ${fmtQty(d.coffee)} ☕`));
    list.appendChild(row);
  }
}

const SAVINGS_CATEGORIES = [["zyn", "Zyn"], ["alcohol", "Drinks"], ["eatingOut", "Meals out"], ["energy", "Energy drinks → coffee"]];
const SAVINGS_RANGES = [["week", "This week"], ["month", "This month"], ["all", "All time"]];
const SAVINGS_FIELDS = [
  ["zyn", "perDay", "Zyn pouches a day", "1"],
  ["zyn", "perCan", "Pouches per can", "1"],
  ["zyn", "canPrice", "Price per can ($)", "0.01"],
  ["alcohol", "perWeek", "Drinks a week", "0.5"],
  ["alcohol", "price", "Price per drink ($)", "0.01"],
  ["mealsOut", "perWeek", "Meals out a week", "0.5"],
  ["mealsOut", "price", "Default meal price ($)", "0.01"],
  ["energy", "perWeek", "Energy drinks a week", "0.5"],
  ["energy", "price", "Price per energy drink ($)", "0.01"],
];
const savingsSheet = document.getElementById("savings-sheet");
let sheetRange = "month";
let viewRange = "month";

const savingsStored = () => loadJSON(SAVINGS_SETTINGS_KEY, null);

function savingsData(todayStr) {
  const days = foodDays();
  return {
    log: foodLog(), days, library: foodLibrary(), meals: foodMeals(), costs: foodMealCosts(), taps: loadJSON(ATE_OUT_KEY, []),
    pouches: trackedNow(), taperStart: localStorage.getItem(TAPER_START_KEY),
    savingsStart: savingsStartDate(localStorage.getItem(SAVINGS_START_KEY), days, todayStr),
    energyStart: localStorage.getItem(SAVINGS_ENERGY_START_KEY), today: todayStr,
  };
}

/* Today hero chip: this month's total. Tapping it opens the drawer. */
function savingsChip() {
  const today = todayLocalDateString();
  const total = savingsFor(savingsRange("month", today), savingsData(today), savingsStored()).total;
  const chip = el("button", `hero-chip savings-chip${total < 0 ? " neg" : ""}`);
  chip.type = "button";
  chip.id = "savings-chip";
  chip.append("💵 ", el("b", "", formatMoney(total)), total < 0 ? " this month" : " saved this month");
  chip.addEventListener("click", openSavingsSheet);
  return chip;
}

function savingsNote(todayStr) {
  const start = savingsData(todayStr).savingsStart;
  return `Zyn counts the days you confirmed since your taper started. Drinks, meals out and energy drinks count only days you closed the food log, from ${formatDate(start)}.`;
}

function renderRangeSeg(wrap, current, onPick) {
  wrap.innerHTML = "";
  for (const [kind, label] of SAVINGS_RANGES) {
    const btn = el("button", `seg-btn${kind === current ? " active" : ""}`, label);
    btn.type = "button";
    btn.addEventListener("click", () => onPick(kind));
    wrap.appendChild(btn);
  }
}

/* The total plus one row per line, each with the figures behind it. */
function renderBreakdown(wrap, kind) {
  const today = todayLocalDateString();
  const r = savingsFor(savingsRange(kind, today), savingsData(today), savingsStored());
  const lines = savingsLines(r, savingsStored());
  wrap.innerHTML = "";
  const total = el("div", `savings-total${r.total < 0 ? " neg" : ""}`);
  total.append(el("span", "savings-total-num", formatMoney(r.total)), el("span", "savings-total-label", r.total < 0 ? "more than your old habits" : "saved"));
  wrap.appendChild(total);
  for (const [key, label] of SAVINGS_CATEGORIES) {
    const row = el("div", `savings-row${r[key] < 0 ? " neg" : ""}`);
    row.dataset.cat = key;
    const text = el("div", "savings-row-text");
    text.append(el("div", "savings-row-name", label), el("div", "savings-row-line", lines[key]));
    row.append(text, el("div", "savings-row-num", formatMoney(r[key])));
    wrap.appendChild(row);
    const note = key === "zyn" ? zynNote() : null;
    if (note) wrap.appendChild(note);
  }
}

function renderSavingsSheet() {
  renderRangeSeg(document.getElementById("savings-sheet-range"), sheetRange, (kind) => {
    sheetRange = kind;
    renderSavingsSheet();
  });
  renderBreakdown(document.getElementById("savings-sheet-breakdown"), sheetRange);
  document.getElementById("savings-sheet-note").textContent = savingsNote(todayLocalDateString());
}

function openSavingsSheet() {
  sheetRange = "month";
  renderSavingsSheet();
  savingsSheet.hidden = false;
}

function closeSavingsSheet() {
  savingsSheet.hidden = true;
}

/* Last 8 weeks, one bar strip per line; bars below the middle line are
   weeks that cost more than the old habits. */
function renderSavingsWeeks() {
  const weeks = savingsByWeek(8, savingsData(todayLocalDateString()), savingsStored());
  const wrap = document.getElementById("savings-weeks");
  wrap.innerHTML = "";
  for (const [key, label] of SAVINGS_CATEGORIES) {
    const max = Math.max(1, ...weeks.map((w) => Math.abs(w[key])));
    const row = el("div", "savings-week-row");
    row.dataset.cat = key;
    row.appendChild(el("div", "savings-week-name", label));
    const bars = el("div", "savings-bars");
    for (const w of weeks) {
      const col = el("div", "savings-bar");
      col.title = `Week of ${formatDate(w.from)}: ${formatMoney(w[key])}`;
      const fill = el("span", `savings-bar-fill${w[key] < 0 ? " neg" : ""}`);
      fill.style.height = `${(Math.abs(w[key]) / max) * 50}%`;
      col.appendChild(fill);
      bars.appendChild(col);
    }
    row.appendChild(bars);
    wrap.appendChild(row);
  }
  const axis = el("div", "savings-week-axis");
  axis.append(el("span", "", formatDate(weeks[0].from)), el("span", "", "This week"));
  wrap.appendChild(axis);
}

function setFoodPrice(foodId, price) {
  const lib = foodLibrary();
  for (const f of lib) if (f.id === foodId) f.price = price;
  saveJSON(FOOD_LIBRARY_KEY, lib);
}

/* One labeled input. It saves on change, then shows the cleaned value,
   so a blank field shows the default instead of NaN. */
function settingsField(wrap, label, name, type, step, read, save) {
  const field = el("label", "savings-field");
  const input = el("input");
  input.type = type;
  input.name = name;
  if (type === "number") {
    input.inputMode = "decimal";
    input.step = step;
    input.min = "0";
  }
  input.value = read();
  input.addEventListener("change", () => {
    save(input.value.trim());
    input.value = read();
    afterSavingsChange();
  });
  field.append(el("span", "", label), input);
  wrap.appendChild(field);
}

function renderSavingsSettings() {
  const wrap = document.getElementById("savings-settings");
  wrap.innerHTML = "";
  for (const [cat, key, label, step] of SAVINGS_FIELDS) {
    settingsField(wrap, label, `${cat}-${key}`, "number", step,
      () => String(savingsSettings(savingsStored())[cat][key]),
      (raw) => {
        const stored = savingsStored() || {};
        stored[cat] = { ...(stored[cat] || {}), [key]: raw === "" ? null : Number(raw) };
        saveJSON(SAVINGS_SETTINGS_KEY, stored);
      });
  }
  for (const food of foodLibrary().filter((f) => f.habit === "coffee")) {
    settingsField(wrap, `${food.name} ($)`, `coffee-${food.id}`, "number", "0.01",
      () => String(Number((foodLibrary().find((f) => f.id === food.id) || {}).price) || 0),
      (raw) => {
        const price = parseMoney(raw);
        // Blank goes back to the built-in price, like the other fields.
        if (price !== null || raw === "") setFoodPrice(food.id, price ?? (FOOD_SEED_LIBRARY.find((f) => f.id === food.id) || {}).price ?? 0);
      });
  }
  settingsField(wrap, "Count food-log days from", "savings-start", "date", null,
    () => savingsData(todayLocalDateString()).savingsStart,
    (raw) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) localStorage.setItem(SAVINGS_START_KEY, raw);
      else localStorage.removeItem(SAVINGS_START_KEY);
    });
}

function renderSavingsView() {
  renderRangeSeg(document.getElementById("savings-view-range"), viewRange, (kind) => {
    viewRange = kind;
    renderSavingsView();
  });
  renderBreakdown(document.getElementById("savings-view-breakdown"), viewRange);
  document.getElementById("savings-view-note").textContent = savingsNote(todayLocalDateString());
  renderSavingsWeeks();
  if (!document.getElementById("savings-settings").contains(document.activeElement)) renderSavingsSettings();
}

/* Called after anything that changes food or savings data. */
function renderSavingsViews() {
  renderEnergyCard();
  if (!document.getElementById("savings-view").hidden) renderSavingsView();
  if (!savingsSheet.hidden) renderSavingsSheet();
}

function afterSavingsChange() {
  renderSavingsViews();
  renderToday();
  renderHabits();
}

/* Energy drinks couldn't be logged before v37, so days before the first
   run say nothing about them: the energy line and streak start here. */
if (!localStorage.getItem(SAVINGS_ENERGY_START_KEY)) localStorage.setItem(SAVINGS_ENERGY_START_KEY, todayLocalDateString());

document.getElementById("savings-sheet-close").addEventListener("click", closeSavingsSheet);
attachSwipeClose(savingsSheet, { close: closeSavingsSheet });

renderSavingsViews();
renderToday(); // the first Today render ran before this file loaded
