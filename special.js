/* Special weeks: a holiday or a trip, set from Today or the weekly
   check. The rules are in loop-core.js; this file is the form, the sheet,
   the card under More and the weekly check's row. While one is on, meals
   out, sessions and the taper aren't judged. */

const SPECIAL_REASONS = ["Holiday", "Trip", "Busy week"];
const specialSheet = document.getElementById("special-sheet");
let specialRowOpen = false; // the weekly check's row is showing its form

/* "Trip · Dec 30 – Jan 3 · no scale" */
function specialText(s) {
  const dates = s.start === s.end ? shortDate(s.start) : `${shortDate(s.start)} – ${shortDate(s.end)}`;
  return [s.reason || "Special", dates, s.noScale && "no scale"].filter(Boolean).join(" · ");
}

/* Stores the list and takes back a Zyn step picked for a week that's now
   special. Returns what to tell him about the step, or null. */
function applySpecials(list) {
  saveJSON(SPECIAL_KEY, list);
  const steps = taperSteps();
  const kept = dropTaperStep(steps, list, todayLocalDateString());
  const dropped = steps.find((s) => !kept.includes(s));
  if (dropped) saveJSON(TAPER_STEPS_KEY, kept);
  renderHabits();
  refreshSchedule();
  if (weeklyMonday !== null) renderWeeklyRows();
  return dropped ? `Zyn stays at ${taperStepOn(kept, dropped.from).allowance} that week. Your step to ${dropped.allowance} is taken back.` : null;
}

/* Saves a new one, or an edit of `replacing`. Returns why not, or null. */
function trySaveSpecial(next, replacing) {
  const { list, error } = saveSpecial(loadSpecial(), next, replacing);
  if (error) return error;
  specialRowOpen = false;
  haptic();
  showToast(applySpecials(list) || "Special week saved");
  return null;
}

function changeSpecials(list, text) {
  const before = loadSpecial();
  specialRowOpen = false;
  applySpecials(list);
  showToast(text, () => applySpecials(before));
}

/* Dates, a reason and "No scale with me". `onSave` gets the values and
   returns an error to show, or null. */
function specialForm({ value, onSave }) {
  const next = { ...value };
  const box = el("div", "special-form");
  for (const [key, label] of [["start", "First day"], ["end", "Last day"]]) {
    const field = weeklyDateField(next[key], (date) => { next[key] = date; });
    field.querySelector("input").setAttribute("aria-label", label);
    const line = el("div", "special-date");
    line.append(el("span", "weekly-sub", label), field);
    box.appendChild(line);
  }
  const chips = el("div", "chip-row");
  for (const reason of SPECIAL_REASONS) {
    const chip = el("button", "chip small", reason);
    chip.type = "button";
    chip.addEventListener("click", () => {
      next.reason = next.reason === reason ? "" : reason;
      sync();
    });
    chips.appendChild(chip);
  }
  const sync = () => {
    for (const chip of chips.children) {
      const on = chip.textContent === next.reason;
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", String(on));
    }
  };
  sync();
  const scale = el("label", "special-scale");
  const check = el("input");
  check.type = "checkbox";
  check.checked = Boolean(next.noScale);
  check.addEventListener("change", () => { next.noScale = check.checked; });
  scale.append(check, el("span", "", "No scale with me"));
  const status = el("p", "hint special-status");
  const save = el("button", "primary-btn", "Save");
  save.type = "button";
  save.addEventListener("click", () => { status.textContent = onSave(next) || ""; });
  box.append(chips, scale, status, save);
  return box;
}

/* The ways out of one: ending it keeps the days it already covered. */
function specialExits(special, after) {
  const row = el("div", "special-exits");
  const exit = (label, list, text) => {
    const btn = el("button", "link-btn", label);
    btn.type = "button";
    btn.addEventListener("click", () => {
      changeSpecials(list(), text);
      after();
    });
    row.appendChild(btn);
  };
  if (special.start < todayLocalDateString()) {
    exit("End it early", () => endSpecial(loadSpecial(), special, todayLocalDateString()), "Special week ended");
  }
  exit("Remove", () => loadSpecial().filter((s) => s.start !== special.start), "Special week removed");
  return row;
}

/* ---- Today: the sheet and the card under More ---- */

/* `special` is one to edit; `dates` prefills a new one. */
function openSpecialSheet({ special = null, dates } = {}) {
  const today = todayLocalDateString();
  const [start, end] = dates || [today, weekDates(today)[6]];
  const body = document.getElementById("special-body");
  body.innerHTML = "";
  body.appendChild(specialForm({
    value: special || { start, end, reason: "", noScale: false },
    onSave: (next) => {
      const error = trySaveSpecial(next, special);
      if (!error) closeSpecialSheet();
      return error;
    },
  }));
  if (special) body.appendChild(specialExits(special, closeSpecialSheet));
  specialSheet.hidden = false;
}

function closeSpecialSheet() {
  specialSheet.hidden = true;
}

function specialLine(special, onEdit) {
  const row = el("div", "special-row");
  const edit = el("button", "pill-btn", "Edit");
  edit.type = "button";
  edit.addEventListener("click", onEdit);
  row.append(el("span", "special-text", specialText(special)), edit);
  return row;
}

function renderSpecial(dateStr) {
  const list = loadSpecial();
  const now = specialOn(list, dateStr);
  const line = document.getElementById("special-line");
  line.hidden = !now;
  line.textContent = now ? `Special week${now.reason ? `: ${now.reason}` : ""}, until ${shortDate(now.end)}` : "";
  const coming = list.filter((s) => s.end >= dateStr);
  const rows = document.getElementById("special-list");
  rows.innerHTML = "";
  for (const s of coming) rows.appendChild(specialLine(s, () => openSpecialSheet({ special: s })));
  document.getElementById("special-add").textContent = coming.length ? "Add another" : "Holiday or trip?";
}

document.getElementById("special-add").addEventListener("click", () => openSpecialSheet());
document.getElementById("busy-week-btn").addEventListener("click", () => {
  const week = weekDates(todayLocalDateString());
  openSpecialSheet({ dates: [week[0], week[6]] });
});
document.getElementById("special-close").addEventListener("click", closeSpecialSheet);
attachSwipeClose(specialSheet, { close: closeSpecialSheet });

/* ---- The weekly check's row (season.js) ---- */

function specialControl(row, answer) {
  const box = el("div");
  const toggle = () => {
    specialRowOpen = !specialRowOpen;
    renderWeeklyRows();
  };
  if (row.value) box.appendChild(specialLine(row.value, toggle));
  else {
    const chips = el("div", "chip-row");
    const no = () => {
      specialRowOpen = false;
      answer();
    };
    for (const [label, on, onPick] of [["No", row.confirmed && !specialRowOpen, no], ["Yes", specialRowOpen, toggle]]) {
      const chip = el("button", `chip${on ? " active" : ""}`, label);
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(on));
      chip.addEventListener("click", onPick);
      chips.appendChild(chip);
    }
    box.appendChild(chips);
  }
  if (!specialRowOpen) return box;
  box.appendChild(specialForm({
    value: row.value || { start: weeklyMonday, end: shiftDate(weeklyMonday, 6), reason: "", noScale: false },
    onSave: (next) => {
      const error = trySaveSpecial(next, row.value);
      if (!error) answer();
      return error;
    },
  }));
  if (row.value) box.appendChild(specialExits(row.value, () => {}));
  return box;
}
