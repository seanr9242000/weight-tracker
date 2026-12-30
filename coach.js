/* Today checklist + Habits (Zyn taper) tabs. Schedule/taper rules live
   in coach-core.js; this file is storage + rendering. Data stays in
   localStorage for now, like weights and runs - a cloud sync for push
   reminders gets layered on later. */

const CHECKINS_KEY = "coach-checkins";
const OVERRIDES_KEY = "coach-overrides";
const HABIT_LOG_KEY = "coach-habit-log";
const TAPER_START_KEY = "coach-taper-start";
const TAPER_STEPS_KEY = "coach-taper-steps";
const POUCH_TOTALS_KEY = "coach-pouch-totals";
const TRACKED_FROM_KEY = "coach-tracked-from";
const ZYN_NOTE_KEY = "coach-zyn-note";
const LOOP_START_KEY = "coach-loop-start";
const SEASON_KEY = "coach-season";
const SEASON_PAST_KEY = "coach-season-past";
const WEEKS_KEY = "coach-weeks";
const GROWTH_KEY = "coach-growth";
const VISITS_KEY = "coach-visits";
const MORE_OPEN_KEY = "ui-more-open";
const SESSIONS_KEY = "coach-sessions";
const SESSIONS_START_KEY = "coach-sessions-start";
const ANKLE_KEY = "coach-ankle";
const MEALS_START_KEY = "coach-meals-start";
const ATE_OUT_KEY = "coach-ate-out";
const MEALS_TARGET_KEY = "coach-meals-target";
const MEALS_WEEKS_KEY = "coach-meals-weeks";
const GO_TOS_KEY = "coach-go-tos";
const SPECIAL_KEY = "coach-special";
const INJURY_KEY = "coach-injury";
const INJURY_PAST_KEY = "coach-injury-past";

/* Sean's ankle (avulsion fracture, 2026-10-21): brace 6 weeks, no
   basketball, lifting OK, recheck Dec 7. Seeded once; after that the
   Injury card owns it, so ending or editing it sticks. */
if (localStorage.getItem(INJURY_KEY) === null) {
  localStorage.setItem(INJURY_KEY, JSON.stringify({
    part: "ankle", start: "2026-10-21", until: "2026-12-07",
    note: "Avulsion fracture. Brace on; no basketball. Lifting OK, PT later.", pt: [],
  }));
}

/* v39: the schedule rules in loop-core.js apply from the day this first
   runs; earlier days keep the old weekly template. A v38 backup has no
   start date, so restoring one seeds it again. */
if (!localStorage.getItem(LOOP_START_KEY)) {
  saveJSON(INJURY_KEY, settleAnkle(loadInjury()));
  localStorage.setItem(LOOP_START_KEY, todayLocalDateString());
}
/* v42: from the day this first runs, a planned day is "Train today"
   instead of a lift. A day whose lift is already checked, moved or
   removed keeps it, and the change starts tomorrow. */
if (!localStorage.getItem(SESSIONS_START_KEY)) {
  const now = todayLocalDateString();
  const o = loadJSON(OVERRIDES_KEY, {})[now] || {};
  const touched = loadJSON(CHECKINS_KEY, {})[`${now}|lift`] || (o.moved || {}).lift || (o.removed || []).includes("lift");
  localStorage.setItem(SESSIONS_START_KEY, touched ? shiftDate(now, 1) : now);
}
/* v43: meals out are counted, and Wednesdays get the no-cook item, from
   the day this first runs. */
if (!localStorage.getItem(MEALS_START_KEY)) localStorage.setItem(MEALS_START_KEY, todayLocalDateString());
if (loadJSON(SEASON_KEY, null) === null) saveJSON(SEASON_KEY, SEASON_SEED);

/* v40: the taper starts over on 2027-01-04, and from the day this first
   runs only confirmed days count as tracked. After that Monday there's
   no guessing which step he's on, so the app asks (taperNeedsStart).
   TAPER_START_KEY keeps its old date, because savings count from it. */
if (!localStorage.getItem(TRACKED_FROM_KEY)) localStorage.setItem(TRACKED_FROM_KEY, todayLocalDateString());
if (!localStorage.getItem(TAPER_START_KEY)) localStorage.setItem(TAPER_START_KEY, TAPER_PLAN_START);
if (taperNeedsStart() && todayLocalDateString() <= TAPER_PLAN_START) {
  saveJSON(TAPER_STEPS_KEY, [{ from: TAPER_PLAN_START, ...TAPER_STEPS[0] }]);
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadInjury() {
  return loadJSON(INJURY_KEY, null);
}

/* The current injury first, then older ones newest first, so each past
   day is read with the injury that was on then. */
function loadInjuries() {
  return [loadInjury(), ...loadJSON(INJURY_PAST_KEY, []).slice().reverse()].filter(Boolean);
}

/* The season and weekly answers, in the shape loop-core.js takes. */
function loadLoop() {
  return {
    start: localStorage.getItem(LOOP_START_KEY),
    season: loadJSON(SEASON_KEY, null) || SEASON_SEED,
    pastSeasons: loadJSON(SEASON_PAST_KEY, []),
    weeks: loadJSON(WEEKS_KEY, {}),
    overrides: loadJSON(OVERRIDES_KEY, {}),
    sessionsFrom: localStorage.getItem(SESSIONS_START_KEY),
    mealsFrom: localStorage.getItem(MEALS_START_KEY),
    taper: taperSteps(),
    special: loadSpecial(),
    mealsOut: {
      from: localStorage.getItem(MEALS_START_KEY),
      steps: loadJSON(MEALS_TARGET_KEY, []),
      weeks: loadJSON(MEALS_WEEKS_KEY, {}),
      liveOn: (monday) => mealsOutOn(weekDates(monday), mealsData()), // only the weekly check asks
    },
  };
}

function taperSteps() {
  const steps = loadJSON(TAPER_STEPS_KEY, []);
  return Array.isArray(steps) ? steps : [];
}

/* First opened after the taper's start date: he says where he is. */
function taperNeedsStart() {
  return taperSteps().length === 0;
}

/* Everything that can count as a session, in train-core.js's shape.
   "lift-sessions" is LIFT_SESSIONS_KEY in lift.js, which loads later. */
function loadTraining() {
  return {
    checkins: loadJSON(CHECKINS_KEY, {}),
    workouts: loadJSON("lift-sessions", []),
    runs: loadRuns(),
    sessions: loadJSON(SESSIONS_KEY, []),
  };
}

/* The kind of day for water and snacks: what's planned, or anything he
   did on a day with nothing planned. */
function dayTypeFor(dateStr, items) {
  const type = dayType(items);
  if (type !== "rest" || dateStr > todayLocalDateString()) return type;
  return trainedKinds(dateStr, loadTraining()).length ? "lift" : "rest";
}

/* What Sean added to his minimum, and when he last answered an offer. */
function loadGrowth() {
  return { items: [], lastOffer: null, ...loadJSON(GROWTH_KEY, null) };
}

/* Every date with a weight entry; any of them counts as that day's weigh-in. */
function weightDates() {
  return new Set(loadEntries().map((e) => e.date));
}

function loadSpecial() {
  return loadJSON(SPECIAL_KEY, []);
}

/* A special day he has no scale on: "I'm up" is the whole minimum. */
function noScaleOn(dateStr) {
  return Boolean((specialOn(loadSpecial(), dateStr) || {}).noScale);
}

/* Days that don't need a weigh-in to count: weighed, or without a scale. */
function coveredDates() {
  const dates = weightDates();
  for (const s of loadSpecial().filter((x) => x.noScale)) {
    for (let d = s.start; d <= s.end; d = shiftDate(d, 1)) dates.add(d);
  }
  return dates;
}

/* A day's checklist: the weekly plan, Injury mode, that day's edits, then
   the generated water checks (step D). Everything that reads the schedule
   goes through here. food.js loads after this file, so the goal's weight
   is read only once it exists, and settings come straight from storage. */
function scheduleFor(dateStr) {
  const overrides = loadJSON(OVERRIDES_KEY, {});
  const items = itemsForDate(dateStr, overrides, loadInjuries(), loadLoop());
  const step = taperStepOn(taperSteps(), dateStr);
  const brush = step && items.find((i) => i.id === "brush-am");
  if (brush) {
    const checkin = loadJSON(CHECKINS_KEY, {})[`${dateStr}|brush-am`];
    brush.title = brushTitle(step, checkin && checkin.status === "done" ? checkin.at : null);
    brush.keepTitle = step.firstPouch !== null; // still useful once it's checked off
  }
  const food = loadJSON("food-settings", null) || {};
  const weight = typeof latestWeight === "function" ? latestWeight() : null;
  const goal = waterGoal(food, weight, dayTypeFor(dateStr, items));
  return withWaterChecks(items, food.water, goal, overrides[dateStr]);
}

function newId() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function minutesNow() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function timeToMinutes(time) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function formatTime12(time) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function pouchesByDate() {
  const counts = {};
  for (const log of loadJSON(HABIT_LOG_KEY, [])) {
    if (log.type === "pouch") counts[log.date] = (counts[log.date] || 0) + 1;
  }
  return counts;
}

/* Finished days whose pouch count can be trusted (taper-core.js). */
function trackedNow() {
  return trackedPouches(pouchesByDate(), loadJSON(POUCH_TOTALS_KEY, {}), localStorage.getItem(TRACKED_FROM_KEY), todayLocalDateString());
}

/* Why the Zyn savings went down with v40, until he taps "Got it". null
   when no day stopped counting. */
function zynNote() {
  if (localStorage.getItem(ZYN_NOTE_KEY) === "1") return null;
  const tracked = trackedNow();
  let d = localStorage.getItem(TAPER_START_KEY);
  const until = localStorage.getItem(TRACKED_FROM_KEY);
  while (d < until && tracked[d] !== undefined) d = shiftDate(d, 1);
  if (d >= until) return null;
  const note = el("div", "zyn-note");
  const ok = el("button", "link-btn", "Got it");
  ok.type = "button";
  ok.addEventListener("click", () => {
    localStorage.setItem(ZYN_NOTE_KEY, "1");
    for (const n of document.querySelectorAll(".zyn-note")) n.remove();
  });
  note.append(el("span", "", "Days you didn't track no longer count as zero."), ok);
  return note;
}

/* ---- Today tab ---- */

let editingDay = false;
let weighOpenFor = null;
let mealOpenFor = null; // item id whose food panel (food.js) is open
let waterOpenFor = null; // water check id whose log panel (food.js) is open
let feelOpenFor = null; // game/lift item id whose "how did it go?" card is open
let recheckOpenFor = null; // injury recheck item whose "Cleared?" panel (injury.js) is open

/* Meal items open a log-this-meal panel instead of a bare checkbox.
   Meal prep is cooking, not eating, so it stays a plain checkbox. */
function hasMealPanel(item) {
  return item.kind === "meal" && item.id !== "meal-prep" && typeof renderMealPanel === "function";
}

/* Water checks open a log-water panel instead of a bare checkbox. */
function hasWaterPanel(item) {
  return item.kind === "water" && typeof renderWaterPanel === "function";
}

/* Games and lifts get a quick "how did it go?" check-in once done. */
function hasFeelPanel(item) {
  return (item.id === "game" || item.id === "lift") && typeof renderFeelPanel === "function";
}

/* The injury recheck asks "Cleared?" instead of a bare checkbox. */
function hasRecheckPanel(item) {
  return item.kind === "appointment" && typeof renderRecheckPanel === "function";
}

/* The weekly check opens its sheet (season.js), which checks it off. */
function hasWeeklySheet(item) {
  return item.kind === "check" && typeof openWeeklyCheck === "function";
}

function openWaitingCheck() {
  const waiting = weeklyCheckFor(todayLocalDateString());
  if (waiting) openWeeklyCheck(waiting.monday);
}

function setCheckin(dateStr, itemId, value) {
  const checkins = loadJSON(CHECKINS_KEY, {});
  const key = `${dateStr}|${itemId}`;
  if (value) checkins[key] = value;
  else delete checkins[key];
  saveJSON(CHECKINS_KEY, checkins);
}

function updateOverride(dateStr, mutate) {
  const overrides = loadJSON(OVERRIDES_KEY, {});
  const o = overrides[dateStr] || { removed: [], moved: {}, added: [] };
  mutate(o);
  overrides[dateStr] = o;
  saveJSON(OVERRIDES_KEY, overrides);
}

/* A weight entry for today (from either tab) counts as the weigh-in. */
function syncWeighInFromEntries(dateStr) {
  const checkins = loadJSON(CHECKINS_KEY, {});
  const key = `${dateStr}|weigh`;
  if (!checkins[key] && loadEntries().some((e) => e.date === dateStr)) {
    setCheckin(dateStr, "weigh", { status: "done", at: Date.now() });
  }
}

/* Anything he trained checks off the day's "Train today", which also
   stops its ping; removing it opens the item again. */
function syncTrainItem(dateStr, items) {
  const checkin = loadJSON(CHECKINS_KEY, {})[`${dateStr}|train`];
  const trained = items.some((i) => i.id === "train") && trainedKinds(dateStr, loadTraining()).length > 0;
  if (trained && !checkin) setCheckin(dateStr, "train", { status: "done", at: Date.now(), auto: true });
  else if (!trained && checkin && checkin.auto) setCheckin(dateStr, "train", null);
}

/* The latest date with anything logged, for the first v39 run. */
function lastActiveDate(checkins) {
  const dates = Object.keys(checkins).map((k) => k.split("|")[0]);
  for (const key of [HABIT_LOG_KEY, "food-log", "water-log"]) dates.push(...loadJSON(key, []).map((e) => e.date));
  return [...dates, ...weightDates()].filter(Boolean).sort().pop() || null;
}

/* Records today's visit; true when today gets the welcome line. */
function welcomeToday(dateStr, checkins) {
  const prev = loadJSON(VISITS_KEY, null);
  const next = visit(prev, dateStr, prev ? null : lastActiveDate(checkins));
  if (JSON.stringify(prev) !== JSON.stringify(next)) saveJSON(VISITS_KEY, next);
  return next.welcome === dateStr;
}

function renderTodaySummary(dateStr, items, checkins) {
  document.getElementById("today-date").textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric",
  });
  const type = dayTypeFor(dateStr, items);
  const pill = document.getElementById("day-pill");
  pill.hidden = false;
  pill.textContent = { game: "Game day", lift: "Training day", rest: "Rest day" }[type];
  pill.className = `day-pill ${type === "rest" ? "area-sleep-pill" : "area-train"}`;

  const stats = document.getElementById("today-stats");
  stats.innerHTML = "";
  const sleep = sleepHours(checkins, dateStr);
  if (sleep !== null) {
    const c = el("span", "hero-chip");
    c.append("🌙 ", el("b", "", `${Math.floor(sleep)}h ${Math.round((sleep % 1) * 60)}m`), " sleep");
    stats.appendChild(c);
  }
  // injury.js loads after this file; the first render happens without it.
  const injuryTag = typeof injuryChip === "function" ? injuryChip(dateStr) : null;
  if (injuryTag) stats.appendChild(injuryTag);
  // savings.js loads after this file; the first render happens without it.
  if (typeof savingsChip === "function") stats.appendChild(savingsChip());
  // food.js loads after this file; the first render happens without it.
  if (typeof renderFuelRow === "function") renderFuelRow(dateStr);
}

let minimumWasDone = null; // null until the first render, so a reload never celebrates

function renderMinimum(dateStr, checkins) {
  const done = isShownUp(checkins, coveredDates(), dateStr);
  const welcome = welcomeToday(dateStr, checkins);
  const line = document.getElementById("min-line");
  line.textContent = done ? "That's today's minimum. Anything else is extra."
    : welcome ? `Good to see you. Just today's ${noScaleOn(dateStr) ? "one" : "two"}.` : "";
  line.hidden = !line.textContent;
  if (done && minimumWasDone !== true && claimCelebration(dateStr, "minimum") && minimumWasDone === false) {
    celebrate("That's today's minimum 🙌", cssVar("--train"));
  }
  minimumWasDone = done;
}

/* This week against the best one, plus the personal bests on Habits. */
function renderShownUp(dateStr, checkins) {
  const { total, thisWeek, best, run } = shownUpStats(checkins, coveredDates(), dateStr, loadSpecial());
  document.getElementById("week-line").textContent = `This week: ${thisWeek} of 7${best ? ` · best ${best}` : ""}`;
  const { count: sessions, word } = weekSessions(dateStr, loadTraining());
  document.getElementById("session-line").textContent = `${sessions} ${sessions === 1 ? "session" : "sessions"}${word && !weekIsSpecial(loadSpecial(), weekDates(dateStr)[0]) ? ` · ${word}` : " this week"}`;
  document.getElementById("total-line").textContent = total ? `${total} ${total === 1 ? "day" : "days"} shown up` : "Today can be day one.";
  const grid = document.getElementById("bests-stats");
  grid.innerHTML = "";
  const count = (n, unit) => (n ? `${n} ${unit}${n === 1 ? "" : "s"}` : "–");
  for (const [label, value] of [["Best week", count(best, "day")], ["Longest run", count(run, "week")], ["Days shown up", `${total}`],
    ["Lowest Zyn week", `${countText(bestZyn(trackedNow(), dateStr))} a day`]]) {
    const tile = el("div", "stat-tile");
    tile.append(el("div", "stat-value", value), el("div", "stat-label", label));
    grid.appendChild(tile);
  }
}

/* "More for today" stays open for the day it was opened on. */
function moreIsOpen(dateStr) {
  return localStorage.getItem(MORE_OPEN_KEY) === dateStr;
}

function setMoreOpen(open) {
  if (open) localStorage.setItem(MORE_OPEN_KEY, todayLocalDateString());
  else localStorage.removeItem(MORE_OPEN_KEY);
}

function renderChecklistItem(dateStr, item, checkin, now) {
  const li = el("li", "check-item");
  li.dataset.itemId = item.id;
  li.dataset.kind = item.kind || "routine";
  if (item.keepTitle) li.classList.add("keep-title");
  const isDue = timeToMinutes(item.time) <= now;
  if (checkin) li.classList.add(checkin.status);
  else if (isDue) li.classList.add("due");

  if (editingDay) {
    const time = el("input", "check-time-input");
    time.type = "time";
    time.value = item.time;
    time.addEventListener("change", () => {
      if (!time.value) return;
      updateOverride(dateStr, (o) => { o.moved[item.id] = time.value; });
      renderToday();
    });
    const title = el("div", "check-title", item.title);
    const remove = el("button", "delete-btn", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      updateOverride(dateStr, (o) => { o.removed.push(item.id); });
      renderToday();
    });
    li.classList.add("editing");
    li.append(time, title);
    if (!MINIMUM_IDS.includes(item.id)) li.appendChild(remove);
    return li;
  }

  const isTrain = item.id === "train" && typeof openTrainSheet === "function";
  if (isTrain) {
    const kind = trainChoices(dateStr)[0];
    const next = kind === "conditioning" && injuryOn(loadInjuries(), dateStr) ? "easy cardio" : TRAIN_NAMES[kind];
    item = checkin
      ? { ...item, title: `Trained: ${trainedKinds(dateStr, loadTraining()).map((k) => TRAIN_NAMES[k]).join(", ")}` }
      : { ...item, note: `Suggested: ${next}. ${item.note}` };
  }
  const box = el("button", "check-box");
  box.type = "button";
  box.setAttribute("aria-label", isTrain ? item.title : checkin ? `Undo ${item.title}` : `Mark ${item.title} done`);
  box.addEventListener("click", () => {
    if (isTrain) {
      openTrainSheet();
      return;
    }
    if (item.id === "close-food-log" && typeof closeFoodLog === "function") {
      closeFoodLog(dateStr, !checkin);
    } else if (checkin) {
      setCheckin(dateStr, item.id, null);
      if (feelOpenFor === item.id) feelOpenFor = null;
    } else if (hasWeeklySheet(item)) {
      openWaitingCheck();
      return; // closing the sheet re-renders
    } else if (hasMealPanel(item)) {
      mealOpenFor = mealOpenFor === item.id ? null : item.id;
    } else if (hasWaterPanel(item)) {
      waterOpenFor = waterOpenFor === item.id ? null : item.id;
    } else if (hasRecheckPanel(item)) {
      recheckOpenFor = recheckOpenFor === item.id ? null : item.id;
      recheckExtending = false; // reopen at "Cleared?", not a stale date picker
    } else if (item.id === "weigh") {
      weighOpenFor = weighOpenFor === dateStr ? null : dateStr;
    } else {
      setCheckin(dateStr, item.id, { status: "done", at: Date.now() });
      if (hasFeelPanel(item)) feelOpenFor = item.id;
    }
    renderToday();
  });

  const body = el("div", "check-body");
  const head = el("div", "check-head");
  head.appendChild(el("span", "check-time", item.timeLabel || formatTime12(item.time)));
  if (checkin && checkin.status === "skipped") head.appendChild(el("span", "check-tag", `Skipped · ${checkin.reason}`));
  body.appendChild(head);
  body.appendChild(el("div", "check-title", item.title));
  const note = item.trigger ? TRIGGER_TIPS[item.trigger] : item.note;
  if (note && !checkin) body.appendChild(el("div", "check-note", note));
  // Step T: today's lift opens workout mode (lift.js).
  if (item.id === "lift" && !checkin && dateStr === todayLocalDateString() && typeof liftStartButton === "function") {
    body.appendChild(liftStartButton(dateStr));
  }

  if (item.id === "weigh" && weighOpenFor === dateStr && !checkin) {
    const form = el("form", "weigh-inline");
    const input = el("input");
    input.type = "number";
    input.inputMode = "decimal";
    input.step = "0.1";
    input.min = "0";
    input.placeholder = "lbs";
    input.required = true;
    const save = el("button", "pill-btn dark", "Save");
    save.type = "submit";
    form.append(input, save);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const weight = parseFloat(input.value);
      if (!Number.isFinite(weight)) return;
      const entries = loadEntries();
      entries.push({ id: newId(), date: dateStr, weight, unit: "lbs", at: Date.now() });
      saveEntries(entries);
      render();
      setCheckin(dateStr, "weigh", { status: "done", at: Date.now() });
      weighOpenFor = null;
      renderToday();
    });
    body.appendChild(form);
    setTimeout(() => input.focus(), 0);
  } else if (item.id === "weigh" && !checkin && localStorage.getItem("coach-scale-token")) {
    const typeIt = el("button", "link-btn rate-btn type-it", "Didn't come through? Type it");
    typeIt.type = "button";
    typeIt.addEventListener("click", () => {
      weighOpenFor = dateStr;
      renderToday();
    });
    body.appendChild(typeIt);
  }

  const done = checkin && checkin.status === "done";
  const rateLater = done && hasFeelPanel(item) && feelOpenFor !== item.id &&
    dateStr === todayLocalDateString() && !feelRated(dateStr, item.id);
  if (rateLater) {
    const rate = el("button", "link-btn rate-btn", "Rate it");
    rate.type = "button";
    rate.addEventListener("click", () => {
      feelOpenFor = item.id;
      renderToday();
    });
    body.appendChild(rate);
  }

  li.append(box, body);

  if (!checkin && hasWeeklySheet(item)) {
    const open = el("button", "pill-btn", "Open");
    open.type = "button";
    open.addEventListener("click", openWaitingCheck);
    li.appendChild(open);
  } else if (!checkin && isTrain) {
    const choose = el("button", "pill-btn dark", "Choose");
    choose.type = "button";
    choose.addEventListener("click", openTrainSheet);
    li.appendChild(choose);
  } else if (!checkin && item.id !== "wake") {
    const skip = el("button", "pill-btn", "Skip");
    skip.type = "button";
    skip.addEventListener("click", () => openReasonSheet(dateStr, item));
    li.appendChild(skip);
  }

  // The food panel wraps onto its own full-width row under the item.
  if (mealOpenFor === item.id && !checkin && hasMealPanel(item)) {
    li.classList.add("has-panel");
    li.appendChild(renderMealPanel(dateStr, item));
  }
  if (waterOpenFor === item.id && !checkin && hasWaterPanel(item)) {
    li.classList.add("has-panel");
    li.appendChild(renderWaterPanel(dateStr, item));
  }
  if (feelOpenFor === item.id && done && hasFeelPanel(item)) {
    li.classList.add("has-panel");
    li.appendChild(renderFeelPanel(dateStr, item));
  }
  if (recheckOpenFor === item.id && !checkin && hasRecheckPanel(item)) {
    li.classList.add("has-panel");
    li.appendChild(renderRecheckPanel(dateStr, item));
  }
  return li;
}

/* "4 pouches" */
function pouchWord(n) {
  return `${n} ${n === 1 ? "pouch" : "pouches"}`;
}

/* Everything that reads confirmed totals. */
function refreshPouchDays() {
  renderHabits();
  renderToday();
  if (typeof renderSavingsViews === "function") renderSavingsViews();
}

/* Confirms or fixes a finished day's count, with Undo. */
function savePouchTotal(dateStr, n) {
  const before = loadJSON(POUCH_TOTALS_KEY, {})[dateStr];
  const put = (value) => {
    const totals = loadJSON(POUCH_TOTALS_KEY, {});
    if (value === undefined) delete totals[dateStr];
    else totals[dateStr] = value;
    saveJSON(POUCH_TOTALS_KEY, totals);
    refreshPouchDays();
  };
  put(n);
  showToast(`${weekdayDate(dateStr)} saved · ${pouchWord(n)}`, () => put(before));
}

let pouchDraft = null; // { date, text } typed but not saved, kept through a re-render

function pouchTotalForm(dateStr, value, onSaved) {
  const form = el("form", "weigh-inline pouch-form");
  const input = el("input");
  input.type = "number";
  input.inputMode = "numeric";
  input.step = "1";
  input.min = "0";
  input.max = "99";
  input.required = true;
  input.value = pouchDraft && pouchDraft.date === dateStr ? pouchDraft.text : String(value);
  input.addEventListener("input", () => { pouchDraft = { date: dateStr, text: input.value }; });
  input.setAttribute("aria-label", `Pouches on ${weekdayDate(dateStr)}`);
  const save = el("button", "pill-btn dark", "Save");
  save.type = "submit";
  form.append(input, save);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const n = Number(input.value);
    if (!input.value.trim() || !Number.isInteger(n) || n < 0 || n > 99) return;
    pouchDraft = null;
    onSaved();
    savePouchTotal(dateStr, n);
  });
  return form;
}

let zynFixFor = null; // the date whose number is being typed on Today

/* The Zyn question under the minimum: which number he's on, if the app
   can't know, else yesterday's count once he's up. It never affects
   whether the day counts. */
function renderZynAsk(dateStr, checkins) {
  const box = document.getElementById("zyn-ask");
  const yesterday = shiftDate(dateStr, -1);
  const up = (checkins[`${dateStr}|wake`] || {}).status === "done";
  box.innerHTML = "";
  if (taperNeedsStart()) {
    box.append(...taperStartQuestion());
  } else if (up && loadJSON(POUCH_TOTALS_KEY, {})[yesterday] === undefined) {
    const logged = pouchesByDate()[yesterday] || 0;
    box.appendChild(el("p", "growth-text", `Yesterday: ${pouchWord(logged)}. Right?`));
    if (zynFixFor === yesterday) {
      box.appendChild(pouchTotalForm(yesterday, logged, () => { zynFixFor = null; }));
    } else {
      const row = el("div", "chip-row");
      for (const [label, onPick] of [
        ["Yes", () => savePouchTotal(yesterday, logged)],
        ["Fix it", () => {
          zynFixFor = yesterday;
          renderToday();
          box.querySelector("input").select();
        }],
      ]) {
        const chip = el("button", "chip small", label);
        chip.type = "button";
        chip.addEventListener("click", onPick);
        row.appendChild(chip);
      }
      box.appendChild(row);
    }
  }
  box.hidden = !box.childElementCount;
}

/* "Want to add one thing?", or "keep it lighter?" when the newest one
   isn't sticking. It stays up until he answers. */
function renderGrowthOffer(dateStr, items, checkins) {
  const growth = loadGrowth();
  const weights = coveredDates();
  const special = loadSpecial();
  const offer = growthOffer({
    growth,
    loopStart: localStorage.getItem(LOOP_START_KEY),
    todayStr: dateStr,
    shown: (d) => isShownUp(checkins, weights, d),
    special: (d) => Boolean(specialOn(special, d)),
    done: (d, id) => (checkins[`${d}|${growthItemId(id, scheduleFor(d))}`] || {}).status === "done",
  });
  // Only what's on today's schedule, so a choice always shows up when tapped.
  const choices = offer && offer.type === "add" ? offer.choices.filter((id) => growthItemId(id, items)) : [];
  const box = document.getElementById("growth-offer");
  box.innerHTML = "";
  box.hidden = !offer || (offer.type === "add" && !choices.length);
  if (box.hidden) return;

  const names = Object.fromEntries(GROWTH_CHOICES);
  const row = el("div", "chip-row");
  const answer = (label, nextItems) => {
    const btn = el("button", "chip small", label);
    btn.type = "button";
    btn.addEventListener("click", () => {
      saveJSON(GROWTH_KEY, { items: nextItems, lastOffer: dateStr });
      renderToday();
    });
    row.appendChild(btn);
  };
  if (offer.type === "add") {
    // Special days were passed over, so these aren't simply the last 14.
    const skipped = special.some((s) => s.start < dateStr && s.end >= shiftDate(dateStr, -GROWTH_WINDOW));
    box.appendChild(el("p", "growth-text", `You showed up ${offer.shownUp} of the last 14 ${skipped ? "regular " : ""}days. Want to add one thing?`));
    for (const id of choices) answer(names[id], [...growth.items, { id, added: dateStr }]);
    answer("Not yet", growth.items);
  } else {
    box.appendChild(el("p", "growth-text", `Want to keep it lighter? ${names[offer.id]} can go back under More.`));
    answer("Take it off", growth.items.filter((g) => g.id !== offer.id));
    answer("Keep it", growth.items);
  }
  box.appendChild(row);
}

/* Today's three lists: the minimum, today's plan (games, training, the
   injury recheck and the weekly check), and the rest under More. */
const PLAN_IDS = ["game", "train", "lift", "injury-recheck", "no-cook", "plan-week"];

function minimumItems(items) {
  const base = noScaleOn(todayLocalDateString()) ? MINIMUM_IDS.filter((id) => id !== "weigh") : MINIMUM_IDS;
  const ids = [...base, ...loadGrowth().items.map((g) => growthItemId(g.id, items))];
  return items.filter((item) => ids.includes(item.id));
}

function planItems(items) {
  return items.filter((item) => PLAN_IDS.includes(item.id));
}

/* Once he has trained, the item says what he did. A game or a lift has
   its own row, so with only those it goes away. */
function showTrainItem(dateStr) {
  const kinds = trainedKinds(dateStr, loadTraining());
  return !kinds.length || kinds.some((kind) => kind !== "game" && kind !== "lift");
}

function renderToday() {
  const dateStr = todayLocalDateString();
  syncWeighInFromEntries(dateStr);
  const items = scheduleFor(dateStr);
  syncTrainItem(dateStr, items);
  const checkins = loadJSON(CHECKINS_KEY, {});
  const now = minutesNow();
  const moreOpen = moreIsOpen(dateStr);
  if (!moreOpen) editingDay = false; // its Done button is inside More

  renderTodaySummary(dateStr, items, checkins);
  renderMinimum(dateStr, checkins);
  renderZynAsk(dateStr, checkins);
  // train.js loads after this file; its own first render adds the question.
  if (typeof renderAnkleAsk === "function") renderAnkleAsk(dateStr, checkins);
  renderGrowthOffer(dateStr, items, checkins);
  renderShownUp(dateStr, checkins);
  if (typeof renderMealsOut === "function") renderMealsOut(dateStr);
  if (typeof renderSpecial === "function") renderSpecial(dateStr);

  const fillList = (id, listItems) => {
    const list = document.getElementById(id);
    list.innerHTML = "";
    for (const item of listItems) {
      list.appendChild(renderChecklistItem(dateStr, item, checkins[`${dateStr}|${item.id}`], now));
    }
  };
  const minimum = minimumItems(items);
  const planned = planItems(items);
  const rest = items.filter((item) => !minimum.includes(item) && !planned.includes(item));
  const plan = planned.filter((item) => item.id !== "train" || editingDay || showTrainItem(dateStr));
  fillList("min-list", minimum);
  fillList("plan-list", plan);
  fillList("checklist", rest);
  // On Monday, Sunday's weekly check is still here until it's closed.
  const waiting = typeof weeklyCheckFor === "function" && !editingDay ? weeklyCheckFor(dateStr) : null;
  const carried = Boolean(waiting && waiting.sunday !== dateStr);
  if (carried) {
    document.getElementById("plan-list").appendChild(renderChecklistItem(waiting.sunday,
      { id: "plan-week", time: "00:00", timeLabel: "This week", title: "Weekly check", kind: "check" }, undefined, now));
  }
  document.getElementById("plan-card").hidden = plan.length === 0 && !carried;
  document.getElementById("checklist-empty").style.display = rest.length ? "none" : "block";

  const open = rest.filter((item) => item.kind !== "water" && !checkins[`${dateStr}|${item.id}`]).length;
  document.getElementById("more-count").textContent = open ? `${open} more` : "All done";
  document.getElementById("more-toggle").setAttribute("aria-expanded", String(moreOpen));
  document.getElementById("more-body").hidden = !moreOpen;

  document.getElementById("edit-day-btn").textContent = editingDay ? "Done" : "Edit day";
  document.getElementById("edit-day-tools").hidden = !editingDay;
  const has = (id) => items.some((item) => item.id === id);
  document.getElementById("add-game-btn").hidden = has("game") || Boolean(injuryOn(loadInjuries(), dateStr));
  document.getElementById("add-train-btn").hidden = has("train") || has("lift");

  // reminders.js loads after this file; it skips the sync if nothing changed.
  if (typeof schedulePingSync === "function") schedulePingSync();
}

document.getElementById("more-toggle").addEventListener("click", () => {
  setMoreOpen(!moreIsOpen(todayLocalDateString()));
  renderToday();
});

/* Edit day's "+ Game" and "+ Training". Undoing a removal is enough when the
   season or the weekly check already has one that day. */
function addPlanItem(item) {
  const dateStr = todayLocalDateString();
  updateOverride(dateStr, (o) => { o.removed = o.removed.filter((id) => id !== item.id); });
  if (!scheduleFor(dateStr).some((i) => i.id === item.id)) {
    updateOverride(dateStr, (o) => { o.added.push(item); });
  }
  renderToday();
}

function addTodaysGame() {
  addPlanItem({ id: "game", time: tipoffFor(loadLoop(), todayLocalDateString()), title: "League game", kind: "game" });
}

document.getElementById("add-game-btn").addEventListener("click", addTodaysGame);

document.getElementById("add-train-btn").addEventListener("click", () => {
  addPlanItem({ ...TRAIN_ITEM, time: TRAIN_TIMES[new Date().getDay()] });
});

document.getElementById("edit-day-btn").addEventListener("click", () => {
  editingDay = !editingDay;
  renderToday();
});

document.getElementById("reset-day-btn").addEventListener("click", () => {
  const overrides = loadJSON(OVERRIDES_KEY, {});
  delete overrides[todayLocalDateString()];
  saveJSON(OVERRIDES_KEY, overrides);
  renderToday();
});

document.getElementById("add-item-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const time = document.getElementById("add-item-time").value;
  const titleInput = document.getElementById("add-item-title");
  const title = titleInput.value.trim();
  if (!time || !title) return;
  updateOverride(todayLocalDateString(), (o) => {
    o.added.push({ id: `custom-${Date.now()}`, time, title, kind: "routine" });
  });
  titleInput.value = "";
  renderToday();
});

/* Tapping a reminder opens its checklist item: the service worker
   launches the app with ?item=<id>, or messages an already-open app.
   Meal items open straight into their log panel. */
function openChecklistItem(id) {
  activateTab("today-panel");
  if (id === "plan-week" && typeof weeklyCheckFor === "function") openWaitingCheck();
  const items = scheduleFor(todayLocalDateString());
  const item = items.find((i) => i.id === id);
  if (item && hasMealPanel(item)) mealOpenFor = id;
  if (item && hasWaterPanel(item)) waterOpenFor = id;
  if (item && hasRecheckPanel(item)) recheckOpenFor = id;
  if (id === "train" && typeof openTrainSheet === "function") openTrainSheet();
  if (item && !minimumItems(items).includes(item) && !planItems([item]).length) setMoreOpen(true);
  renderToday();
  const li = document.querySelector(`.checklist li[data-item-id="${CSS.escape(id)}"]`);
  if (li) li.scrollIntoView({ block: "center" });
}

// "load" fires after food.js has run, so meal panels can render.
window.addEventListener("load", () => {
  const id = new URLSearchParams(location.search).get("item");
  if (!id) return;
  history.replaceState(null, "", location.pathname);
  openChecklistItem(id);
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data && e.data.type === "open-item") openChecklistItem(e.data.id);
  });
}

/* ---- Skip reason sheet ---- */

const reasonSheet = document.getElementById("reason-sheet");

function openReasonSheet(dateStr, item) {
  document.getElementById("reason-sheet-title").textContent = `Skipping: ${item.title}`;
  const options = document.getElementById("reason-options");
  options.innerHTML = "";
  for (const reason of MISS_REASONS) {
    const btn = el("button", "chip", reason);
    btn.type = "button";
    btn.addEventListener("click", () => {
      setCheckin(dateStr, item.id, { status: "skipped", reason, at: Date.now() });
      closeReasonSheet();
      renderToday();
    });
    options.appendChild(btn);
  }
  reasonSheet.hidden = false;
}

function closeReasonSheet() {
  reasonSheet.hidden = true;
}

document.getElementById("reason-cancel").addEventListener("click", closeReasonSheet);
attachSwipeClose(reasonSheet, { close: closeReasonSheet });

/* ---- Habits tab: Zyn taper ---- */

let cravingTrigger = null;

function addHabitLog(entry) {
  const logs = loadJSON(HABIT_LOG_KEY, []);
  logs.push({ id: newId(), at: Date.now(), date: todayLocalDateString(), ...entry });
  saveJSON(HABIT_LOG_KEY, logs);
}

/* "Mon, Jan 4" */
function weekdayDate(dateStr) {
  return parseLocalDate(dateStr).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function taperHeadline(today) {
  const steps = taperSteps();
  const step = taperStepOn(steps, today);
  const best = `best so far ${countText(bestZyn(trackedNow(), today))} a day`;
  return step ? `Taper: ${step.allowance} a day · ${best}`
    : `Taper starts ${weekdayDate(steps[0].from)} at ${steps[0].allowance} a day · ${best}`;
}

/* The change applies from `monday`. Chips drawn before midnight can be
   tapped after it, so a Monday that has passed is refused (false): days
   already lived keep their number. */
function saveTaperStep(monday, allowance) {
  const open = monday >= todayLocalDateString();
  if (open) saveJSON(TAPER_STEPS_KEY, setTaperStep(taperSteps(), monday, allowance));
  renderHabits();
  renderToday();
  return open;
}

/* One chip per step he can pick; `choice` comes from taperChoice. */
function taperChips(choice, locked, onPick) {
  return choice.options.map((allowance) => {
    const label = allowance === choice.current ? `Stay at ${allowance}`
      : allowance < choice.current ? `Step down to ${allowance}` : `Go back up to ${allowance}`;
    const on = allowance === choice.value;
    const chip = el("button", `chip small${on ? " active" : ""}`, label);
    chip.type = "button";
    chip.disabled = locked;
    chip.setAttribute("aria-pressed", String(on));
    chip.addEventListener("click", () => onPick(allowance));
    return chip;
  });
}

function taperStartQuestion() {
  const row = el("div", "chip-row");
  for (const step of TAPER_STEPS) {
    const chip = el("button", "chip small", `${step.allowance}`);
    chip.type = "button";
    chip.setAttribute("aria-label", `${step.allowance} a day`);
    chip.addEventListener("click", () => {
      saveJSON(TAPER_STEPS_KEY, [{ from: todayLocalDateString(), ...step }]);
      renderHabits();
      renderToday();
      showToast(`Starting at ${step.allowance} a day`, () => {
        localStorage.removeItem(TAPER_STEPS_KEY);
        renderHabits();
        renderToday();
      });
    });
    row.appendChild(chip);
  }
  return [el("p", "growth-text", "Zyn taper: Which number are you on now?"), row];
}

let taperChangeOpen = false;

function renderTaperChange(today) {
  const steps = taperSteps();
  const pending = steps.find((s) => s.from > today);
  const next = document.getElementById("taper-next");
  next.hidden = !pending || !taperStepOn(steps, today);
  next.textContent = next.hidden ? "" : `${pending.allowance} a day from ${weekdayDate(pending.from)}`;
  const choice = nextTaperChoice(steps, today, loadSpecial());
  const btn = document.getElementById("taper-change-btn");
  const box = document.getElementById("taper-change");
  btn.hidden = !choice;
  btn.setAttribute("aria-expanded", String(taperChangeOpen));
  box.hidden = !choice || !taperChangeOpen;
  box.innerHTML = "";
  if (box.hidden) return;
  box.append(...taperChips(choice, false, (allowance) => {
    if (saveTaperStep(choice.from, allowance)) {
      taperChangeOpen = false;
      renderHabits();
    }
  }));
}

/* The five steps, with the date for the ones he has picked. */
function renderTaperPlan(today) {
  const list = document.getElementById("taper-plan");
  list.innerHTML = "";
  const steps = taperSteps();
  const current = taperStepOn(steps, today);
  for (const step of TAPER_STEPS) {
    const row = el("li", current && current.allowance === step.allowance ? "current" : "");
    const picked = steps.filter((s) => s.allowance === step.allowance).pop();
    row.append(
      el("span", "plan-week", `${step.allowance} a day`),
      el("span", "plan-date", firstPouchText(step)),
      el("span", "plan-dose", picked ? parseLocalDate(picked.from).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""),
    );
    list.appendChild(row);
  }
}

/* When each of today's pouches happened and how long the stretch
   before it was - the number to grow. */
function renderPouchTimes() {
  const logs = loadJSON(HABIT_LOG_KEY, []);
  const last = lastPouchAt(logs);
  document.getElementById("pouch-last").textContent = last === null
    ? "No pouches logged yet."
    : `Last pouch ${formatGap(Math.max(0, Math.floor((Date.now() - last) / 60000)))} ago`;
  const list = document.getElementById("pouch-times");
  list.innerHTML = "";
  for (const p of pouchTimeline(logs, todayLocalDateString())) {
    const time = clockTime(p.at);
    const row = el("li");
    row.appendChild(el("span", "pouch-time", time));
    row.appendChild(el("span", "pouch-gap", p.gapMin === null ? "first one logged" : `${formatGap(p.gapMin)} after the last`));
    const remove = el("button", "pouch-remove", "✕");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove the ${time} pouch`);
    remove.addEventListener("click", () => {
      saveJSON(HABIT_LOG_KEY, loadJSON(HABIT_LOG_KEY, []).filter((l) => l.id !== p.id));
      renderHabits();
      renderToday();
    });
    row.appendChild(remove);
    list.appendChild(row);
  }
}

/* Today's cravings with their times, oldest first. */
function renderCravingTimes() {
  const list = document.getElementById("craving-times");
  const today = todayLocalDateString();
  const cravings = loadJSON(HABIT_LOG_KEY, [])
    .filter((l) => l.type === "craving" && l.date === today)
    .sort((a, b) => a.at - b.at);
  list.innerHTML = "";
  list.hidden = !cravings.length;
  for (const c of cravings) {
    const row = el("li");
    row.appendChild(el("span", "pouch-time", clockTime(c.at)));
    row.appendChild(el("span", "pouch-gap",
      `${c.trigger ? capitalize(c.trigger) : "Craving"} · urge ${c.urge}/5 · ${c.resisted ? "resisted" : "used a pouch"}`));
    list.appendChild(row);
  }
}

function renderHabits() {
  const today = todayLocalDateString();
  const start = localStorage.getItem(TAPER_START_KEY);
  const steps = taperSteps();
  const counts = pouchesByDate();
  const logs = loadJSON(HABIT_LOG_KEY, []);
  const asking = taperNeedsStart();

  document.getElementById("taper-setup").hidden = !asking;
  document.getElementById("taper-setup-body").replaceChildren(...(asking ? taperStartQuestion() : []));
  document.getElementById("taper-today").hidden = asking;
  renderTaperPlan(today);
  renderPouchTimes();
  renderCravingTimes();
  // savings.js loads after this file; the first render happens without it.
  if (typeof renderEnergyCard === "function") renderEnergyCard();

  const step = taperStepOn(steps, today);
  const used = counts[today] || 0;
  const counter = document.getElementById("pouch-count");
  if (!asking) {
    document.getElementById("taper-week").textContent = taperHeadline(today);
    counter.textContent = step && step.allowance > 0 ? `${used} / ${step.allowance}` : `${used}`;
    document.getElementById("pouch-sub").textContent = step
      ? taperDayLine(used, step, taperStepOn(steps, shiftDate(today, 1)))
      : "Log pouches now to see where you're starting from.";
    renderTaperChange(today);
  }
  counter.classList.toggle("over", Boolean(step) && used > step.allowance);

  const tracked = trackedNow();
  const free = nicotineFreeDays(steps, tracked, counts, today);
  // Same baseline and can price as the Savings view (savings-core).
  const zyn = zynSavings({ from: null, to: today }, start, tracked, loadJSON(SAVINGS_SETTINGS_KEY, null));
  const resisted = logs.filter((l) => l.type === "craving" && l.resisted).length;
  const grid = document.getElementById("habit-stats");
  grid.innerHTML = "";
  for (const tile of [
    { label: "Nicotine-free days", value: free === null ? "–" : `${free}` },
    { label: "Pouches avoided", value: `${Math.round(zyn.avoided)}` },
    { label: "Saved", value: formatMoney(zyn.dollars) },
    { label: "Cravings resisted", value: `${resisted}` },
  ]) {
    const t = el("div", "stat-tile");
    t.appendChild(el("div", "stat-value", tile.value));
    t.appendChild(el("div", "stat-label", tile.label));
    grid.appendChild(t);
  }

  for (const n of document.querySelectorAll("#habit-progress .zyn-note")) n.remove();
  const note = zynNote();
  if (note) grid.before(note);

  const week = document.getElementById("pouch-week");
  week.innerHTML = "";
  for (let i = 7; i >= 0; i--) week.appendChild(pouchBar(shiftDate(today, -i), today, { steps, start, counts, tracked }));
}

let pouchDayOpen = null; // the date open under its bar

/* One day: its count against that day's number. A finished day can be
   tapped to confirm or fix it, and has no bar until it's tracked. */
function pouchBar(dateStr, today, { steps, start, counts, tracked }) {
  const isToday = dateStr === today;
  const logged = counts[dateStr] || 0;
  const n = isToday ? logged : tracked[dateStr];
  const step = taperStepOn(steps, today);
  const limit = isToday ? (step ? step.allowance : null) : taperLabelOn(steps, start, dateStr);
  const li = el("li", n !== undefined && limit !== null && n > limit ? "over" : "");
  li.dataset.date = dateStr;
  const row = el(isToday ? "div" : "button", "pouch-day");
  const bar = el("span", "pouch-bar");
  const fill = el("span", "pouch-bar-fill");
  fill.style.width = `${Math.min(100, ((n || 0) / 8) * 100)}%`;
  bar.appendChild(fill);
  const text = n === undefined ? (logged ? `Confirm ${logged}` : "Add") : limit !== null ? `${n}/${limit}` : `${n}`;
  row.append(
    el("span", "", isToday ? "Today" : parseLocalDate(dateStr).toLocaleDateString(undefined, { weekday: "short" })),
    bar,
    el("span", `pouch-num${n === undefined ? " ask" : ""}`, text),
  );
  li.appendChild(row);
  if (isToday) return li;
  row.type = "button";
  row.setAttribute("aria-expanded", String(pouchDayOpen === dateStr));
  row.addEventListener("click", () => {
    pouchDayOpen = pouchDayOpen === dateStr ? null : dateStr;
    pouchDraft = null;
    renderHabits();
    const input = document.querySelector("#pouch-week input");
    if (input) input.select();
  });
  if (pouchDayOpen === dateStr) li.appendChild(pouchTotalForm(dateStr, n ?? logged, () => { pouchDayOpen = null; }));
  return li;
}

document.getElementById("taper-change-btn").addEventListener("click", () => {
  taperChangeOpen = !taperChangeOpen;
  renderHabits();
});

/* One-tap pouch log (Habits card, Today ring, + sheet), with Undo. */
function logPouch() {
  addHabitLog({ type: "pouch" });
  const id = loadJSON(HABIT_LOG_KEY, []).at(-1).id;
  renderHabits();
  renderToday();
  haptic();
  const today = todayLocalDateString();
  const step = taperStepOn(taperSteps(), today);
  const used = pouchesByDate()[today] || 0;
  showToast(step && step.allowance > 0 ? `Pouch logged · ${used} of ${step.allowance} today` : `Pouch logged · ${used} today`, () => {
    saveJSON(HABIT_LOG_KEY, loadJSON(HABIT_LOG_KEY, []).filter((l) => l.id !== id));
    renderHabits();
    renderToday();
  });
}

document.getElementById("log-pouch-btn").addEventListener("click", logPouch);

document.getElementById("open-craving-btn").addEventListener("click", () => {
  if (typeof openQuickAdd === "function") openQuickAdd("craving");
});

document.getElementById("undo-pouch-btn").addEventListener("click", () => {
  const logs = loadJSON(HABIT_LOG_KEY, []);
  const today = todayLocalDateString();
  for (let i = logs.length - 1; i >= 0; i--) {
    if (logs[i].type === "pouch" && logs[i].date === today) {
      logs.splice(i, 1);
      break;
    }
  }
  saveJSON(HABIT_LOG_KEY, logs);
  renderHabits();
  renderToday();
});

const triggerChips = document.getElementById("trigger-chips");
for (const trigger of Object.keys(TRIGGER_TIPS)) {
  const chip = el("button", "chip", trigger[0].toUpperCase() + trigger.slice(1));
  chip.type = "button";
  chip.dataset.trigger = trigger;
  chip.addEventListener("click", () => {
    cravingTrigger = trigger;
    for (const c of triggerChips.children) c.classList.toggle("active", c.dataset.trigger === trigger);
    document.getElementById("craving-tip").textContent = TRIGGER_TIPS[trigger];
  });
  triggerChips.appendChild(chip);
}

const urgeInput = document.getElementById("urge-input");
urgeInput.addEventListener("input", () => {
  document.getElementById("urge-value").textContent = urgeInput.value;
});

function logCraving(resisted) {
  const status = document.getElementById("craving-status");
  if (!cravingTrigger) {
    status.textContent = "Pick what triggered it first.";
    return;
  }
  addHabitLog({ type: "craving", trigger: cravingTrigger, urge: Number(urgeInput.value), resisted });
  if (!resisted) addHabitLog({ type: "pouch", trigger: cravingTrigger });
  const message = resisted ? "Logged. That's one rep stronger." : "Logged honestly. That counts too.";
  status.textContent = "";
  cravingTrigger = null;
  for (const c of triggerChips.children) c.classList.remove("active");
  document.getElementById("craving-tip").textContent = "";
  renderHabits();
  renderToday();
  haptic();
  if (typeof closeQuickAdd === "function") closeQuickAdd();
  showToast(message);
}

document.getElementById("craving-resisted-btn").addEventListener("click", () => logCraving(true));
document.getElementById("craving-used-btn").addEventListener("click", () => logCraving(false));

renderToday();
renderHabits();

/* Re-render each minute so items turn due on time, and when
   the app comes back to the foreground (iOS freezes timers while it's
   backgrounded, and the date may have rolled over). */
function minuteTick() {
  // Rebuilding the list mid-typing would drop focus (weigh-in, notes, pouches).
  if (!document.activeElement || !document.activeElement.closest(".checklist, #zyn-ask, #meals-target-form")) renderToday();
  renderPouchTimes();
}
setInterval(minuteTick, 60000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    renderToday();
    renderHabits();
  }
});
