/* The basketball season and the weekly check: the sheet that opens on
   Sunday or Monday, and the Season card on Train. The rules are in
   loop-core.js; storage keys and loadLoop are in coach.js. */

const SEASON_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MAX_SEASON_WEEKS = 30;

const weeklySheet = document.getElementById("weekly-sheet");
const weeklyScrim = document.getElementById("weekly-scrim");
const weeklyRows = document.getElementById("weekly-rows");
let weeklyMonday = null; // the week the open sheet is about
let weeklyDrawnOn = null; // the date its rows were drawn, to lock days that pass while it's open

/* ---- Weekly check ---- */

/* The check waiting on this date: all of Sunday (for the week starting
   tomorrow) and Monday, until it's closed. It's always kept on Sunday's
   plan-week check-in. */
function weeklyCheckFor(todayStr) {
  const weekday = parseLocalDate(todayStr).getDay();
  if (weekday > 1) return null;
  const sunday = shiftDate(todayStr, -weekday);
  if (loadJSON(CHECKINS_KEY, {})[`${sunday}|plan-week`]) return null;
  return { monday: shiftDate(sunday, 1), sunday };
}

function openWeeklyCheck(monday) {
  weeklyMonday = monday;
  document.getElementById("weekly-title").textContent = `Week of ${shortDate(monday)}`;
  renderWeeklyRows();
  weeklySheet.hidden = false;
  weeklyScrim.hidden = false;
}

/* Closing is always fine: it clears the card, and rows he didn't tap
   keep their defaults without counting as answers. */
function closeWeeklyCheck() {
  if (weeklyMonday === null) return;
  const sunday = shiftDate(weeklyMonday, -1);
  if (!loadJSON(CHECKINS_KEY, {})[`${sunday}|plan-week`]) {
    setCheckin(sunday, "plan-week", { status: "done", at: Date.now() });
  }
  weeklyMonday = null;
  mealsFixing = null;
  specialRowOpen = false;
  weeklySheet.hidden = true;
  weeklyScrim.hidden = true;
  refreshSchedule();
}

/* Everything that reads the season or the week's answers. */
function refreshSchedule() {
  renderToday();
  renderSeason();
  if (typeof renderLifts === "function") renderLifts();
}

function saveAnswer(row, patch) {
  saveJSON(WEEKS_KEY, setWeekAnswer(loadJSON(WEEKS_KEY, {}), weeklyMonday, patch, row.key, Date.now()));
  refreshSchedule();
}

function currentWeeklyRows() {
  return weeklyCheckRows(loadLoop(), weeklyMonday, todayLocalDateString());
}

function renderWeeklyRows() {
  weeklyDrawnOn = todayLocalDateString();
  weeklyRows.innerHTML = "";
  for (const row of currentWeeklyRows()) weeklyRows.appendChild(renderWeeklyRow(row));
}

function markConfirmed(li) {
  const ok = li.querySelector(".weekly-ok");
  if (!ok) return;
  ok.textContent = "✓";
  ok.classList.add("confirmed");
  ok.setAttribute("aria-label", "Confirmed");
}

const WEEKLY_LABELS = {
  thursday: () => "Game this Thursday?",
  tipoff: (row) => `${SEASON_DAY_NAMES[parseLocalDate(row.date).getDay()]} tip-off`,
  train: () => "Which days will you train?",
  zyn: (row) => (row.options[0] < row.current ? `Step down to ${row.options[0]} or stay at ${row.current}?` : `Stay at ${row.current}?`),
  special: () => `Anything special ${todayLocalDateString() < weeklyMonday ? "next" : "this"} week? A holiday or a trip?`,
  "meals-out": (row) => `Meals out ${todayLocalDateString() <= shiftDate(row.week, 6) ? "this" : "last"} week: ${row.value}. Right?`,
  "meals-target": () => `Two weeks in a row at ${MEALS_OFFER_MAX} or under. Try ${MEALS_OFFER_TARGET}?`,
  playoffs: () => "Made the playoffs?",
  "next-season": () => "Is there a next session?",
};

function renderWeeklyRow(row) {
  const li = el("div", "weekly-row");
  li.dataset.key = row.key;
  // A game or day that has passed keeps what it had.
  const locked = Boolean(row.date) && row.date < todayLocalDateString();
  const head = el("div", "weekly-head");
  head.appendChild(el("div", "weekly-label", WEEKLY_LABELS[row.type](row)));
  li.appendChild(head);
  // These have their own buttons, and a default there isn't an answer.
  if (["special", "meals-out", "meals-target"].includes(row.type)) {
    if (row.confirmed) head.appendChild(el("span", "pill-btn weekly-ok confirmed", "✓"));
  } else if (row.type !== "next-season" && !locked) {
    const ok = el("button", "pill-btn weekly-ok", "OK");
    ok.type = "button";
    ok.addEventListener("click", () => confirmRow(row, li));
    head.appendChild(ok);
    if (row.confirmed) markConfirmed(li);
  }
  li.appendChild(WEEKLY_CONTROLS[row.type](row, li, locked));
  return li;
}

/* OK keeps the value on screen. */
function confirmRow(row, li) {
  if (row.type === "playoffs") return answerPlayoffs(row, row.value);
  if (row.type === "tipoff") {
    const time = li.querySelector("input").value;
    if (!time) return;
    saveAnswer(row, { tipoffs: { [row.date]: time } });
  } else if (row.type === "thursday") {
    saveAnswer(row, { games: { [row.date]: row.value } });
  } else if (row.type === "zyn") {
    saveAnswer(row, {}); // the step on screen is already saved
  } else {
    saveAnswer(row, { train: row.value });
  }
  renderWeeklyRows();
}

function yesNo(value, locked, onPick) {
  const chips = el("div", "chip-row");
  for (const [label, v] of [["No", false], ["Yes", true]]) {
    const chip = el("button", `chip${value === v ? " active" : ""}`, label);
    chip.type = "button";
    chip.disabled = locked;
    chip.setAttribute("aria-pressed", String(value === v));
    chip.addEventListener("click", () => onPick(v));
    chips.appendChild(chip);
  }
  return chips;
}

/* A date input under a readable date, like the other date fields. */
function weeklyDateField(value, onChange) {
  const field = el("div", "date-field");
  const display = el("div", "date-display");
  const input = el("input", "date-input-overlay");
  input.type = "date";
  input.value = value || "";
  const sync = () => { display.textContent = input.value ? formatDate(input.value) : "Pick a date"; };
  input.addEventListener("change", () => {
    sync();
    if (onChange) onChange(input.value);
  });
  sync();
  field.append(display, input);
  return field;
}

/* Goes through saveSeason, so the answer counts from today and days
   already past keep the games they had. */
function setPlayoffs(until) {
  const { from, ...season } = loadLoop().season;
  if (season.playoffsUntil !== until) saveSeason({ ...season, playoffsUntil: until });
}

/* Yes runs games two weeks past the last regular one; the date can change. */
function answerPlayoffs(row, yes) {
  const season = loadLoop().season;
  setPlayoffs(yes ? season.playoffsUntil || shiftDate(lastRegularGame(season), PLAYOFF_DAYS) : false);
  saveAnswer(row, {});
  renderWeeklyRows();
}

const WEEKLY_CONTROLS = {
  thursday: (row, li, locked) => yesNo(row.value, locked, (v) => {
    saveAnswer(row, { games: { [row.date]: v } });
    renderWeeklyRows();
  }),
  tipoff: (row, li, locked) => {
    const input = el("input", "weekly-time");
    input.type = "time";
    input.value = row.value;
    input.disabled = locked;
    input.setAttribute("aria-label", WEEKLY_LABELS.tipoff(row));
    input.addEventListener("change", () => {
      if (!input.value) return;
      saveAnswer(row, { tipoffs: { [row.date]: input.value } });
      // Updated in place: rebuilding the rows would close the time picker.
      markConfirmed(li);
      for (const r of currentWeeklyRows()) {
        const other = weeklyRows.querySelector(`[data-key="${r.key}"] .weekly-time`);
        if (other && other !== input && !r.confirmed) other.value = r.value;
      }
    });
    return input;
  },
  train: (row) => {
    const chips = el("div", "chip-row");
    for (const date of weekDates(weeklyMonday)) {
      const on = row.value.includes(date);
      const chip = el("button", `chip small${on ? " active" : ""}`, SEASON_DAY_NAMES[parseLocalDate(date).getDay()].slice(0, 3));
      chip.type = "button";
      chip.dataset.date = date;
      chip.disabled = date < todayLocalDateString();
      chip.setAttribute("aria-pressed", String(on));
      chip.addEventListener("click", () => {
        saveAnswer(row, { train: on ? row.value.filter((d) => d !== date) : [...row.value, date].sort() });
        renderWeeklyRows();
      });
      chips.appendChild(chip);
    }
    const box = el("div");
    const games = weekGameDates(weeklyMonday).length;
    box.append(chips, el("p", "hint", games === 0 ? "Aim for 3 sessions, any mix. Two lifts and conditioning work well."
      : games === 1 ? "One game: add a lift, and conditioning or play."
      : games === 2 ? "2 games: add a lift." : `${games} games is a full week already.`));
    return box;
  },
  zyn: (row, li, locked) => {
    const box = el("div", "chip-row");
    box.append(...taperChips(row, locked, (allowance) => {
      if (saveTaperStep(weeklyMonday, allowance)) saveAnswer(row, {});
      renderWeeklyRows();
    }));
    return box;
  },
  special: (row) => specialControl(row, () => {
    saveAnswer(row, {});
    renderWeeklyRows();
  }),
  "meals-out": (row) => mealsOutControl(row),
  "meals-target": (row) => mealsTargetControl(row, () => {
    saveAnswer(row, {});
    renderWeeklyRows();
  }),
  playoffs: (row) => {
    const box = el("div");
    box.appendChild(yesNo(row.value, false, (yes) => answerPlayoffs(row, yes)));
    if (row.value) {
      const season = loadLoop().season;
      box.append(el("div", "weekly-sub", "Games until"), weeklyDateField(season.playoffsUntil, (until) => {
        if (!until) return;
        setPlayoffs(until);
        saveAnswer(row, {});
      }));
    }
    return box;
  },
  "next-season": () => {
    const box = el("div");
    const start = weeklyDateField("");
    const weeks = el("input", "weekly-weeks");
    weeks.type = "number";
    weeks.inputMode = "numeric";
    weeks.min = "1";
    weeks.max = String(MAX_SEASON_WEEKS);
    weeks.value = String(loadLoop().season.weeks);
    weeks.setAttribute("aria-label", "Weeks");
    const save = el("button", "pill-btn dark", "Save");
    save.type = "button";
    const status = el("p", "hint weekly-status");
    save.addEventListener("click", () => {
      const next = { start: start.querySelector("input").value, weeks: Number(weeks.value), gameDays: loadLoop().season.gameDays, playoffsUntil: null };
      if (!seasonIsValid(next)) {
        status.textContent = "Add a start date and a number of weeks.";
        return;
      }
      saveSeason(next);
      renderWeeklyRows();
      showToast("Next session saved");
    });
    const line = el("div", "weekly-next");
    line.append(start, weeks, el("span", "weekly-sub", "weeks"), save);
    box.append(line, status);
    return box;
  },
};

document.getElementById("weekly-done").addEventListener("click", closeWeeklyCheck);
weeklyScrim.addEventListener("click", closeWeeklyCheck);
attachSwipeClose(weeklySheet, { close: closeWeeklyCheck, scrim: weeklyScrim });

/* ---- Season card ---- */

function seasonIsValid(season) {
  return Boolean(season.start) && Number.isInteger(season.weeks) && season.weeks >= 1 &&
    season.weeks <= MAX_SEASON_WEEKS && season.gameDays.length > 0;
}

function saveSeason(next) {
  const { season, pastSeasons } = loadLoop();
  const swapped = replaceSeason(season, pastSeasons, next, todayLocalDateString());
  saveJSON(SEASON_KEY, swapped.season);
  saveJSON(SEASON_PAST_KEY, swapped.pastSeasons);
  refreshSchedule();
}

const seasonForm = document.getElementById("season-form");
const seasonStart = document.getElementById("season-start");
const seasonWeeks = document.getElementById("season-weeks");
const seasonPlayoffs = document.getElementById("season-playoffs");
const seasonStatus = document.getElementById("season-status");
let seasonDays = []; // the form's picked weekdays

function seasonLine(season) {
  const days = [...season.gameDays].sort().map((d) => `${SEASON_DAY_NAMES[d]}s`);
  let first = season.start;
  while (!season.gameDays.includes(parseLocalDate(first).getDay())) first = shiftDate(first, 1);
  const until = season.playoffsUntil ? ` · playoffs until ${shortDate(season.playoffsUntil)}` : "";
  return `${days.join(", ")} · ${shortDate(first)} – ${shortDate(lastRegularGame(season))}${until}`;
}

function renderSeason() {
  const { season } = loadLoop();
  document.getElementById("season-summary").textContent = seasonLine(season);
  const over = document.getElementById("season-over");
  over.hidden = seasonState(season, todayLocalDateString()) !== "over";
  // On Sunday the week to plan is the one starting tomorrow.
  document.getElementById("season-week-btn").textContent = new Date().getDay() === 0 ? "Next week" : "This week";
  document.getElementById("season-edit-btn").textContent = seasonForm.hidden ? "Edit" : "Cancel";
}

function syncSeasonDates() {
  document.getElementById("season-start-display").textContent = seasonStart.value ? formatDate(seasonStart.value) : "Pick a date";
  document.getElementById("season-playoffs-display").textContent = seasonPlayoffs.value ? formatDate(seasonPlayoffs.value) : "Not set";
}

function renderSeasonDays() {
  const box = document.getElementById("season-days");
  box.innerHTML = "";
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const on = seasonDays.includes(d);
    const chip = el("button", `chip small${on ? " active" : ""}`, SEASON_DAY_NAMES[d].slice(0, 3));
    chip.type = "button";
    chip.setAttribute("aria-pressed", String(on));
    chip.addEventListener("click", () => {
      seasonDays = on ? seasonDays.filter((x) => x !== d) : [...seasonDays, d];
      renderSeasonDays();
    });
    box.appendChild(chip);
  }
}

document.getElementById("season-edit-btn").addEventListener("click", () => {
  seasonForm.hidden = !seasonForm.hidden;
  if (!seasonForm.hidden) {
    const { season } = loadLoop();
    seasonStart.value = season.start;
    seasonWeeks.value = String(season.weeks);
    seasonPlayoffs.value = season.playoffsUntil || "";
    seasonDays = [...season.gameDays];
    seasonStatus.textContent = "";
    syncSeasonDates();
    renderSeasonDays();
  }
  renderSeason();
});

seasonStart.addEventListener("change", syncSeasonDates);
seasonPlayoffs.addEventListener("change", syncSeasonDates);

seasonForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const { season } = loadLoop();
  const next = {
    start: seasonStart.value,
    weeks: Number(seasonWeeks.value),
    gameDays: [...seasonDays].sort(),
    // Left empty: still "no" if he said no, else not asked yet.
    playoffsUntil: seasonPlayoffs.value || (season.playoffsUntil === false && season.start === seasonStart.value ? false : null),
  };
  if (!seasonIsValid(next)) {
    seasonStatus.textContent = "Add a start date, weeks and at least one game day.";
    return;
  }
  // A date from before this season's last game is left over from the old one.
  if (next.playoffsUntil && next.playoffsUntil <= lastRegularGame(next)) next.playoffsUntil = null;
  seasonForm.hidden = true;
  const { from, ...current } = season;
  if (JSON.stringify(current) === JSON.stringify(next)) renderSeason();
  else saveSeason(next);
});

document.getElementById("season-week-btn").addEventListener("click", () => {
  const today = todayLocalDateString();
  openWeeklyCheck(new Date().getDay() === 0 ? shiftDate(today, 1) : weekDates(today)[0]);
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  renderSeason();
  if (weeklyMonday !== null && weeklyDrawnOn !== todayLocalDateString()) renderWeeklyRows();
});

renderSeason();
