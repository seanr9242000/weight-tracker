/* Meals out: the "Ate out" tap, the count and target under More on
   Today, and filling a tap with food later. The rules are in
   meals-core.js; this file is storage and rendering. Loads after food.js. */

const MEALS_TARGET_KEY = "coach-meals-target";
const ATE_OUT_ASK_DAYS = 7; // how long an unfilled tap keeps its row on Today

const ateOutTaps = () => loadJSON(ATE_OUT_KEY, []);
const mealsTargets = () => loadJSON(MEALS_TARGET_KEY, []);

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
  const count = mealsOutOn(weekDates(dateStr), data);
  document.getElementById("meals-out-line").textContent = `Meals out: ${count} of ${mealsTargetOn(mealsTargets(), dateStr)}`;
  const from = shiftDate(dateStr, 1 - ATE_OUT_ASK_DAYS);
  const list = document.getElementById("meals-out-taps");
  list.innerHTML = "";
  for (const tap of openTaps(data.taps, data.log)) if (tap.date >= from && tap.date <= dateStr) list.appendChild(ateOutRow(tap));
}

/* ---- Change target ---- */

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
  const text = mealsTargetInput.value.trim();
  const target = Number(text);
  if (!text || !Number.isInteger(target) || target < 0 || target > MEALS_TARGET_MAX) {
    showToast(`Pick a number from 0 to ${MEALS_TARGET_MAX}`);
    return;
  }
  saveJSON(MEALS_TARGET_KEY, setMealsTarget(mealsTargets(), weekDates(todayLocalDateString())[0], target));
  mealsTargetForm.hidden = true;
  mealsTargetInput.blur();
  renderToday();
});

renderFood(); // its first render ran before this file loaded; savings.js renders Today again
