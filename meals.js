/* Meals out: the "Ate out" tap, the count and target under More on
   Today, and filling a tap with food later. The rules are in
   meals-core.js; this file is storage and rendering. Loads after food.js. */

const BUSY_WEEK_OVER = 3; // this many over the target offers to mark the week special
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
  const target = mealsTargetOn(mealsTargets(), dateStr);
  const special = weekIsSpecial(loadSpecial(), week[0]);
  document.getElementById("meals-out-line").textContent = special ? `Meals out: ${count} · special week` : `Meals out: ${count} of ${target}`;
  document.getElementById("meals-target-btn").hidden = special;
  if (special) mealsTargetForm.hidden = true;
  document.getElementById("busy-week-btn").hidden = special || count < target + BUSY_WEEK_OVER;
  const from = shiftDate(dateStr, 1 - ATE_OUT_ASK_DAYS);
  const list = document.getElementById("meals-out-taps");
  list.innerHTML = "";
  for (const tap of openTaps(data.taps, data.log)) if (tap.date >= from && tap.date <= dateStr) list.appendChild(ateOutRow(tap));
}

/* ---- Rows in the weekly check (season.js) ---- */

const MAX_WEEK_MEALS = 50;
let mealsFixing = null; // { week, text }: the count being typed, kept through a re-render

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
    mealsFixing = mealsFixing && mealsFixing.week === row.week ? null : { week: row.week, text: String(row.value) };
    renderWeeklyRows();
  });
  chips.append(yes, fix);
  box.appendChild(chips);
  if (!mealsFixing || mealsFixing.week !== row.week) return box;
  const form = el("form", "weigh-inline");
  const input = el("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.min = "0";
  input.max = String(MAX_WEEK_MEALS);
  input.value = mealsFixing.text;
  input.setAttribute("aria-label", "Meals out that week");
  input.addEventListener("input", () => { mealsFixing.text = input.value; });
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

/* ---- Go-to orders ---- */

const MAX_GO_TOS = 3;
const GO_TO_DEFAULT = ["meal-chipotle-bowl"];
const goToName = document.getElementById("go-to-name");

/* Up to three saved meals he orders out. */
function goTos() {
  const meals = foodMeals();
  return loadJSON(GO_TOS_KEY, GO_TO_DEFAULT).map((id) => meals.find((m) => m.id === id)).filter(Boolean);
}

const isGoTo = (mealId) => goTos().some((m) => m.id === mealId);

/* Marked `out`, so it counts as a meal out whatever is in it, and with
   its own tray row, so it never merges with the same meal had at home. */
function goToPick(meal) {
  const pick = mealPick(meal);
  return { ...pick, key: `out:${pick.key}`, out: true };
}

/* A saved meal picked in the food sheet. */
const savedMealPick = (meal) => (isGoTo(meal.id) ? goToPick(meal) : mealPick(meal));

function goToRow(meal, onPick) {
  const { n } = mealNutrients(meal, foodLibrary(), []);
  const row = pickRow(meal.name, `${fmt(n.kcal)} kcal · ${fmt(n.protein)} g P`, onPick);
  row.classList.add("go-to-row");
  return row;
}

/* Under the planned meal on Today's lunch and dinner: one tap logs it. */
function renderGoTos(panel, item) {
  const list = ["lunch", "dinner"].includes(MEAL_BY_SLOT[item.id]) ? goTos() : [];
  if (!list.length) return;
  panel.appendChild(el("div", "pick-section", "Go-tos"));
  for (const meal of list) panel.appendChild(goToRow(meal, () => logGoTo(meal, item)));
}

function logGoTo(meal, item) {
  const { name, n, confidence, ref } = goToPick(meal);
  const date = todayLocalDateString();
  const before = loadJSON(CHECKINS_KEY, {})[`${date}|${item.id}`] || null;
  logFood({ slot: item.id, name, n, confidence, ref, out: true });
  const { id } = foodLog().at(-1);
  closeMealPanel();
  renderToday();
  haptic();
  showToast(`${name} logged`, () => {
    saveJSON(FOOD_LOG_KEY, foodLog().filter((e) => e.id !== id));
    setCheckin(date, item.id, before);
    refreshFood();
  });
}

function goTosFull() {
  if (goTos().length < MAX_GO_TOS) return false;
  showToast("Three go-tos at most. Take one off first.");
  return true;
}

/* Taking one off keeps the saved meal and everything logged. */
function toggleGoTo(mealId) {
  const ids = goTos().map((m) => m.id);
  if (ids.includes(mealId)) saveJSON(GO_TOS_KEY, ids.filter((id) => id !== mealId));
  else if (!goTosFull()) saveJSON(GO_TOS_KEY, [...ids, mealId]);
  renderToday();
}

function starButton(meal) {
  const btn = trayButton("star-btn", "", `${meal.name}: go-to`, () => {
    toggleGoTo(meal.id);
    sync();
  });
  const sync = () => {
    const on = isGoTo(meal.id);
    btn.textContent = on ? "★" : "☆";
    btn.setAttribute("aria-pressed", String(on));
  };
  sync();
  return btn;
}

/* The tray's items as a saved meal. A food or saved meal whose numbers
   still match the library is saved as its foods; anything else (takeout,
   quick add, an entry he corrected) gets a food holding its numbers. */
function trayAsMealItems(items, library, meals) {
  const added = [];
  const same = (a, b) => Math.abs(a.kcal - b.kcal) < 0.5;
  const parts = items.flatMap((it) => {
    const ref = it.ref || {};
    const food = library.find((f) => f.id === ref.food);
    if (food && same(foodNutrients(food), it.n)) return [{ foodId: food.id, servings: it.servings }];
    const meal = meals.find((m) => m.id === ref.meal);
    if (meal && same(mealNutrients(meal, library, ref.addons).n, it.n)) {
      return [...meal.items, ...(ref.addons || []).map((foodId) => ({ foodId, servings: 1 }))]
        .map((p) => ({ foodId: p.foodId, servings: p.servings * it.servings }));
    }
    const own = { id: `custom-${newId()}`, name: it.name, serving: "1 serving", n: { ...it.n }, confidence: it.confidence, source: "custom", processing: it.n.upf > 0 ? "ultra" : "processed" };
    added.push(own);
    return [{ foodId: own.id, servings: it.servings }];
  });
  return { parts, added };
}

/* Energy drinks, coffees and alcohol keep their own tray rows and log
   entries: inside a saved meal they'd stop counting as drinks. */
function saveTrayAsGoTo(name) {
  const byId = indexById(foodLibrary());
  const isDrink = (it) => Boolean(entryHabit(it, byId)) || it.n.alcohol > 0;
  const drinks = sheetTray.items.filter(isDrink);
  const food = sheetTray.items.filter((it) => !isDrink(it));
  if (!food.length) {
    showToast("Add some food first. Drinks are logged on their own.");
    return;
  }
  const { parts, added } = trayAsMealItems(food, foodLibrary(), foodMeals());
  if (added.length) saveJSON(FOOD_LIBRARY_KEY, [...foodLibrary(), ...added]);
  const meal = { id: `meal-${newId()}`, name, items: parts, slots: [], days: [], source: "custom" };
  const ids = goTos().map((m) => m.id);
  saveJSON(FOOD_MEALS_KEY, [...foodMeals(), meal]);
  saveJSON(GO_TOS_KEY, [...ids, meal.id]);
  // The tray now holds the order itself, so logging it counts as one.
  sheetTray.items = [{ ...goToPick(meal), servings: 1 }, ...drinks];
  goToForm.hidden = true;
  goToName.blur();
  renderTray();
  if (refreshSearch) refreshSearch();
  renderToday();
  showToast(`${name} saved as a go-to${drinks.length ? ". Drinks stay separate." : ""}`);
}

document.getElementById("go-to-save-btn").addEventListener("click", () => {
  if (goToForm.hidden && goTosFull()) return;
  goToForm.hidden = !goToForm.hidden;
  if (goToForm.hidden) return;
  goToName.value = "";
  goToName.focus();
});

goToForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = goToName.value.trim();
  if (name) saveTrayAsGoTo(name);
});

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
