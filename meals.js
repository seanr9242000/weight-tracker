/* Meals out: the "Ate out" tap, the count and target under More on
   Today, and filling a tap with food later. The rules are in
   meals-core.js; this file is storage and rendering. Loads after food.js. */

const ATE_OUT_ASK_DAYS = 7; // how long an unfilled tap keeps its row on Today

const ateOutTaps = () => loadJSON(ATE_OUT_KEY, []);
const mealsTargets = () => loadJSON(MEALS_TARGET_KEY, []);
const mealsWeeks = () => loadJSON(MEALS_WEEKS_KEY, {});

function mealsData() {
  return { log: foodLog(), taps: ateOutTaps(), byId: indexById(foodLibrary()), mealsById: indexById(foodMeals()) };
}

function openTapDates() {
  return new Set(openTaps(ateOutTaps(), foodLog()).map((t) => t.date));
}

function removeTap(id) {
  saveJSON(ATE_OUT_KEY, ateOutTaps().filter((t) => t.id !== id));
  refreshFood();
}

function logAteOut() {
  const tap = { id: newId(), date: todayLocalDateString(), at: Date.now() };
  saveJSON(ATE_OUT_KEY, [...ateOutTaps(), tap]);
  refreshFood();
  haptic();
  showToast("Ate out, counted", () => removeTap(tap.id));
}

/* The food with this meal key is what he had at that tap. */
function fillTap(tapId, key) {
  saveJSON(ATE_OUT_KEY, ateOutTaps().map((t) => (t.id === tapId ? { ...t, filled: key } : t)));
}

/* A restaurant meal logged the normal way fills the tap it belongs to,
   so it isn't counted twice. */
function fillMatchingTap(key, when) {
  const tap = matchTap(ateOutTaps(), foodLog(), when);
  if (tap) fillTap(tap.id, key);
}

/* One open tap: when, a way to add the food, and a way to take it off. */
function ateOutRow(tap) {
  const li = el("li", "food-entry ate-out");
  const main = el("div", "food-entry-main");
  const dayName = tap.date === todayLocalDateString() ? "" : `${parseLocalDate(tap.date).toLocaleDateString(undefined, { weekday: "short" })} · `;
  main.append(el("div", "food-entry-name", "Ate out"), el("div", "food-entry-meta", dayName + timeOnDate(tap.at, tap.date)));
  const add = el("button", "pill-btn", "Add what you ate");
  add.type = "button";
  add.addEventListener("click", () => openFoodSheet({ tap, title: "Add what you ate" }));
  const remove = trayButton("tray-remove", "✕", "Remove", () => {
    removeTap(tap.id);
    showToast("Ate out removed", () => {
      saveJSON(ATE_OUT_KEY, [...ateOutTaps(), tap].sort((a, b) => a.at - b.at));
      refreshFood();
    });
  });
  li.append(main, add, remove);
  return li;
}

function renderMealsOut(dateStr) {
  const data = mealsData();
  const week = weekDates(dateStr);
  const count = mealsWeekCount(mealsWeeks()[week[0]], mealsOutOn(week, data));
  document.getElementById("meals-out-line").textContent = `Meals out: ${count} of ${mealsTargetOn(mealsTargets(), dateStr)}`;
  const from = shiftDate(dateStr, 1 - ATE_OUT_ASK_DAYS);
  const list = document.getElementById("meals-out-taps");
  list.innerHTML = "";
  for (const tap of openTaps(data.taps, data.log)) if (tap.date >= from && tap.date <= dateStr) list.appendChild(ateOutRow(tap));
}

/* ---- Rows in the weekly check (season.js) ---- */

const MAX_WEEK_MEALS = 50;
let mealsFixing = null; // the week whose count is being typed

/* `row.live` is what's logged for that week, so a meal added after he
   answers still counts on top. */
function confirmMealsWeek(row, count) {
  saveJSON(MEALS_WEEKS_KEY, { ...mealsWeeks(), [row.week]: { count, seen: row.live, at: Date.now() } });
  mealsFixing = null;
  refreshSchedule();
  renderWeeklyRows();
}

function mealsOutControl(row) {
  const box = el("div");
  const chips = el("div", "chip-row");
  const yes = el("button", "chip", "Yes");
  const fix = el("button", "chip", "Fix it");
  yes.type = fix.type = "button";
  yes.addEventListener("click", () => confirmMealsWeek(row, row.value));
  fix.addEventListener("click", () => {
    mealsFixing = mealsFixing === row.week ? null : row.week;
    renderWeeklyRows();
  });
  chips.append(yes, fix);
  box.appendChild(chips);
  if (mealsFixing !== row.week) return box;
  const form = el("form", "weigh-inline");
  const input = el("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.min = "0";
  input.max = String(MAX_WEEK_MEALS);
  input.value = row.value;
  input.setAttribute("aria-label", "Meals out that week");
  const save = el("button", "pill-btn dark", "Save");
  save.type = "submit";
  form.append(input, save);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const count = wholeNumber(input.value, MAX_WEEK_MEALS);
    if (count !== null) confirmMealsWeek(row, count);
  });
  box.appendChild(form);
  return box;
}

function mealsTargetControl(row, save) {
  const chips = el("div", "chip-row");
  for (const [label, target] of [[`Try ${MEALS_OFFER_TARGET}`, MEALS_OFFER_TARGET], [`Stay at ${row.current}`, row.current]]) {
    const chip = el("button", `chip${row.value === target ? " active" : ""}`, label);
    chip.type = "button";
    chip.setAttribute("aria-pressed", String(row.value === target));
    chip.addEventListener("click", () => {
      saveJSON(MEALS_TARGET_KEY, setMealsTarget(mealsTargets(), weeklyMonday, target));
      save();
    });
    chips.appendChild(chip);
  }
  return chips;
}

/* ---- Change target ---- */

/* A typed whole number from 0 to `max`, else null. */
function wholeNumber(text, max) {
  const n = Number(text);
  return text.trim() && Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

const mealsTargetForm = document.getElementById("meals-target-form");
const mealsTargetInput = document.getElementById("meals-target-input");

document.getElementById("meals-target-btn").addEventListener("click", () => {
  mealsTargetForm.hidden = !mealsTargetForm.hidden;
  if (mealsTargetForm.hidden) return;
  mealsTargetInput.value = mealsTargetOn(mealsTargets(), todayLocalDateString());
  mealsTargetInput.focus();
});

mealsTargetForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const target = wholeNumber(mealsTargetInput.value, MEALS_TARGET_MAX);
  if (target === null) {
    showToast(`Pick a number from 0 to ${MEALS_TARGET_MAX}`);
    return;
  }
  saveJSON(MEALS_TARGET_KEY, setMealsTarget(mealsTargets(), weekDates(todayLocalDateString())[0], target));
  mealsTargetForm.hidden = true;
  mealsTargetInput.blur();
  renderToday();
});

renderFood(); // its first render ran before this file loaded; savings.js renders Today again
