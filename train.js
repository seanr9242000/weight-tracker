/* Weekly sessions (v42): the "Train today" sheet, logging any kind of
   training, and the interval timer. The rules are in train-core.js;
   storage keys and loadTraining are in coach.js, workout mode in lift.js.
   The timer in progress is saved, so a reload or iOS closing the app
   reopens it at the right second. */

const INTERVAL_KEY = "coach-interval-active";

const trainSheet = document.getElementById("train-sheet");
const trainScrim = document.getElementById("train-scrim");

/* ---- Logging ---- */

function refreshTraining() {
  renderToday();
  renderLifts();
}

/* "Play logged · 2 sessions this week". No count for one saved after its
   week ended. */
function sessionToast(kind, dateStr, onUndo) {
  const today = todayLocalDateString();
  const { count } = weekSessions(today, loadTraining());
  const total = weekDates(today).includes(dateStr) ? ` · ${count} ${count === 1 ? "session" : "sessions"} this week` : "";
  showToast(`${capitalize(TRAIN_NAMES[kind])} logged${total}`, onUndo);
}

function removeSession(id) {
  saveJSON(SESSIONS_KEY, loadJSON(SESSIONS_KEY, []).filter((s) => s.id !== id));
  refreshTraining();
}

/* fields: { kind, date?, at?, short?, easy?, partial?, rounds? } */
function logSession(fields) {
  const session = { id: newId(), date: todayLocalDateString(), at: Date.now(), ...fields };
  saveJSON(SESSIONS_KEY, [...loadJSON(SESSIONS_KEY, []), session]);
  haptic();
  refreshTraining();
  sessionToast(session.kind, session.date, () => removeSession(session.id));
}

/* A lift done without workout mode: a checked Lift item, like the one a
   finished workout leaves. Undo puts the day back as it was. */
function logLiftByHand() {
  const today = todayLocalDateString();
  const before = [loadJSON(OVERRIDES_KEY, {})[today], loadJSON(CHECKINS_KEY, {})[`${today}|lift`]];
  markLiftDone(today, Date.now());
  haptic();
  refreshTraining();
  sessionToast("lift", today, () => {
    const overrides = loadJSON(OVERRIDES_KEY, {});
    if (before[0]) overrides[today] = before[0];
    else delete overrides[today];
    saveJSON(OVERRIDES_KEY, overrides);
    setCheckin(today, "lift", before[1] || null);
    if (feelOpenFor === "lift") feelOpenFor = null;
    refreshTraining();
  });
}

/* ---- The sheet ---- */

function weekGameDates(dateStr) {
  const loop = loadLoop();
  const injuries = loadInjuries();
  return weekDates(dateStr).filter((d) => !injuryOn(injuries, d) && isGameDay(loop, d, loop.overrides[d]));
}

/* What the sheet lists for that day, the suggested kind first. */
function trainChoices(dateStr) {
  return suggestKinds({
    dateStr, data: loadTraining(), gameDates: weekGameDates(dateStr), injured: Boolean(injuryOn(loadInjuries(), dateStr)),
  });
}

function trainOptions(kind, today, injured) {
  const done = { label: "Already did it" };
  const timer = loadInterval();
  // A hard timer started before an injury isn't the easy cardio offered now.
  if (timer && timer.kind === kind && (!injured || timer.easy)) return [{ label: "Resume timer", run: openIntervals }];
  if (kind === "lift") {
    if (loadActive()) return [{ label: "Resume workout", run: openWorkout }];
    return [
      { label: `Start · ${liftDayName(nextLiftDay(today))}`, run: () => startWorkout(today) },
      { label: "10-minute version", run: () => startWorkout(today, { short: true }) },
      { ...done, run: logLiftByHand },
    ];
  }
  if (kind === "pt") return [{ label: "Did them", run: () => logSession({ kind }) }];
  if (kind === "play") {
    return [
      { label: "I played", run: () => logSession({ kind }) },
      { label: "10-minute version", run: () => startIntervals({ kind, short: true }, "ball") },
    ];
  }
  if (kind === "game") {
    if (scheduleFor(today).some((i) => i.id === "game")) return [];
    return [{
      label: "Add today's game",
      run: () => {
        addTodaysGame();
        showToast("Game added to today");
      },
    }];
  }
  if (injured) {
    return [
      { label: "Start 10 minutes", run: () => startIntervals({ kind, easy: true, short: true }, "cardio") },
      { ...done, run: () => logSession({ kind, easy: true }) },
    ];
  }
  const rounds = conditioningRounds(loadJSON(SESSIONS_KEY, []), weekDates(today)[0]);
  const minutes = Math.round(intervalPhases("full", rounds).reduce((n, p) => n + p.sec, 0) / 60);
  return [
    { label: `Start · ${rounds} rounds, ${minutes} min`, run: () => startIntervals({ kind, rounds }, "full") },
    { label: "10 min easy intervals", run: () => startIntervals({ kind, short: true }, "easy") },
    { label: "10 min brisk walk", run: () => startIntervals({ kind, short: true }, "walk") },
    { ...done, run: () => logSession({ kind }) },
  ];
}

const TRAIN_SUBS = {
  lift: "10 minutes is 2 exercises, 2 sets.",
  conditioning: "30 seconds hard, 60 easy. A 10-minute run on Train counts too.",
  play: "Pickup or a scrimmage. 10 minutes is ball handling and form shooting.",
  game: "Check it off on Today once you've played.",
  pt: "The exercises your PT gave you.",
};

function renderTrainRow(kind, { today, suggested, injury, doneToday }) {
  const injured = Boolean(injury);
  const row = el("div", "train-row");
  row.dataset.kind = kind;
  const cardio = injured && kind === "conditioning";
  const head = el("div", "train-head");
  head.appendChild(el("div", "weekly-label", cardio ? "Easy cardio" : { game: "Game", lift: "Lift", play: "Play", conditioning: "Conditioning", pt: "PT exercises" }[kind]));
  if (doneToday) head.appendChild(el("span", "train-tag done", "Done today"));
  else if (suggested) head.appendChild(el("span", "train-tag", "Suggested"));
  row.appendChild(head);
  let sub = cardio ? "Only what your doctor or PT has cleared." : TRAIN_SUBS[kind];
  if (kind === "lift" && injured) sub = `${isAnkle(injury.part) ? "Upper days as normal, ankle-safe legs." : injuryLiftNote(injury.part)} ${sub}`;
  if (!doneToday) row.appendChild(el("div", "weekly-sub", sub));

  const logged = loadJSON(SESSIONS_KEY, []).filter((s) => s.date === today && s.kind === kind);
  const options = !doneToday ? trainOptions(kind, today, injured)
    : logged.length ? [{ label: "Remove", run: () => removeSession(logged.at(-1).id) }] : [];
  if (options.length) {
    const actions = el("div", "chip-row");
    options.forEach((o, i) => actions.appendChild(actionBtn(o.label, () => {
      if (refreshTrainSheet()) return;
      closeTrainSheet();
      o.run();
    }, `pill-btn${suggested && i === 0 ? " dark" : ""}`)));
    row.appendChild(actions);
  }
  return row;
}

function openTrainSheet() {
  const today = todayLocalDateString();
  const injury = injuryOn(loadInjuries(), today);
  const advice = injury && isAnkle(injury.part) ? null : ankleAdvice(loadAnkle(), today);
  const adviceEl = document.getElementById("train-advice");
  adviceEl.hidden = !advice;
  adviceEl.textContent = advice ? ANKLE_ADVICE[advice] : "";
  const did = trainedKinds(today, loadTraining());
  trainSheet.dataset.date = today;
  document.getElementById("train-rows").replaceChildren(...trainChoices(today).map((kind, i) =>
    renderTrainRow(kind, { today, injury, suggested: i === 0 && !did.includes(kind), doneToday: did.includes(kind) })));
  trainSheet.hidden = false;
  trainScrim.hidden = false;
  trainSheet.scrollTop = 0;
}

/* Left open past midnight, the sheet still shows the day before: redraw it
   instead of logging to the wrong day. True if it was out of date. */
function refreshTrainSheet() {
  if (trainSheet.hidden || trainSheet.dataset.date === todayLocalDateString()) return false;
  openTrainSheet();
  return true;
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshTrainSheet();
});

function closeTrainSheet() {
  trainSheet.hidden = true;
  trainScrim.hidden = true;
}

document.getElementById("train-btn").addEventListener("click", openTrainSheet);
document.getElementById("train-close").addEventListener("click", closeTrainSheet);
trainScrim.addEventListener("click", closeTrainSheet);
attachSwipeClose(trainSheet, { close: closeTrainSheet, scrim: trainScrim });

/* ---- "How's the ankle?" ---- */

const ANKLE_ANSWERS = [["fine", "Fine"], ["sore", "A bit sore"], ["swollen", "Swollen or painful"]];
const ANKLE_ADVICE = {
  sore: "Ankle a bit sore. Make the next one easier.",
  swollen: "Ankle swollen or painful. Rest it and check with your PT.",
};

function loadAnkle() {
  return { from: null, days: {}, ...loadJSON(ANKLE_KEY, null) };
}

/* `answer` undefined takes it back. */
function saveAnkle(date, when, answer) {
  const ankle = loadAnkle();
  const answers = { ...ankle.days[date], [when]: answer };
  saveJSON(ANKLE_KEY, { ...ankle, days: { ...ankle.days, [date]: answers } });
  renderToday();
  renderAnkleStopped();
}

/* Under the minimum: the question, or what today's answer means. */
function renderAnkleAsk(dateStr, checkins) {
  const box = document.getElementById("ankle-ask");
  const ankle = loadAnkle();
  const injuries = loadInjuries();
  const training = loadTraining();
  const ask = ankleAsk({
    todayStr: dateStr, ankle, injuries,
    kindsOn: (d) => trainedKinds(d, training),
    sessionsFrom: localStorage.getItem(SESSIONS_START_KEY),
    up: (checkins[`${dateStr}|wake`] || {}).status === "done",
  });
  box.replaceChildren();
  if (ask) {
    box.appendChild(el("p", "growth-text", ask.when === "now" ? "How's the ankle?" : "How's the ankle after yesterday?"));
    const row = el("div", "chip-row");
    for (const [answer, label] of ANKLE_ANSWERS) {
      row.appendChild(actionBtn(label, () => {
        saveAnkle(ask.date, ask.when, answer);
        showToast("Ankle saved", () => saveAnkle(ask.date, ask.when, undefined));
      }, "chip small"));
    }
    box.appendChild(row);
  } else if (!ankleHurtOn(injuries, dateStr)) {
    const answer = (ankle.days[dateStr] || {}).now || (ankle.days[shiftDate(dateStr, -1)] || {}).morning;
    if (ANKLE_ADVICE[answer]) box.appendChild(el("p", "growth-text", ANKLE_ADVICE[answer]));
    if (answer === "swollen") box.appendChild(actionBtn("Turn on Injury mode", () => openInjuryEditor("ankle"), "link-btn"));
  }
  box.hidden = !box.childElementCount;
}

/* On the Injury card, once the question has stopped. */
function renderAnkleStopped() {
  const injuries = loadInjuries();
  document.getElementById("ankle-stopped").hidden = ankleHurtOn(injuries, todayLocalDateString()) || !ankleStopped(loadAnkle(), injuries);
}

document.getElementById("ankle-again").addEventListener("click", () => {
  saveJSON(ANKLE_KEY, { ...loadAnkle(), from: todayLocalDateString() });
  renderToday();
  renderAnkleStopped();
  showToast("It will ask after your next game, play or conditioning.");
});

/* ---- Interval timer ---- */

const intervalsEl = document.getElementById("intervals");
const intervalFinish = document.getElementById("interval-finish");
let intervalTicker = null;
let intervalSeen = null; // the part last drawn, so a change can beep

function loadInterval() {
  return loadJSON(INTERVAL_KEY, null);
}

function intervalNow(a) {
  return intervalAt(a.phases, ((a.pausedAt || Date.now()) - a.start) / 1000);
}

/* fields: what logSession will save; `type` is an intervalPhases type.
   Only one timer runs at a time, so another one is shown instead. */
function startIntervals(fields, type) {
  const running = loadInterval();
  if (running) {
    showToast(`Your ${TRAIN_NAMES[running.kind]} timer is still open. Save or discard it first.`);
  } else {
    saveJSON(INTERVAL_KEY, { ...fields, date: todayLocalDateString(), phases: intervalPhases(type, fields.rounds), start: Date.now(), pausedAt: null });
  }
  unlockAudio();
  openIntervals();
}

function openIntervals() {
  intervalSeen = null;
  intervalFinish.hidden = true;
  intervalsEl.hidden = false;
  document.body.classList.add("workout-open");
  if (!intervalTicker) intervalTicker = setInterval(tickIntervals, 250);
  tickIntervals();
  keepAwake(true);
}

function hideIntervals() {
  intervalsEl.hidden = true;
  if (workoutEl.hidden) document.body.classList.remove("workout-open");
  keepAwake(!workoutEl.hidden);
  tickIntervals();
}

function closeIntervals() {
  localStorage.removeItem(INTERVAL_KEY);
  clearInterval(intervalTicker);
  intervalTicker = null;
  hideIntervals();
  if (typeof applyPendingUpdate === "function") applyPendingUpdate();
}

function tickIntervals() {
  const a = loadInterval();
  const bar = document.getElementById("interval-bar");
  bar.hidden = !a || !intervalsEl.hidden;
  if (!a) return;
  const now = intervalNow(a);
  const part = a.phases[now.index];
  const rounds = a.phases.filter((p) => p.kind === "hard").length;
  const next = a.phases[now.index + 1];
  const set = (id, text) => {
    const node = document.getElementById(id);
    if (node.textContent !== text) node.textContent = text;
  };
  if (!bar.hidden) set("interval-bar", `${capitalize(TRAIN_NAMES[a.kind])} in progress · ${now.done ? "done" : `${part.name} ${formatDuration(now.left)}`}`);
  const seen = now.done ? "done" : now.index;
  // Back long after a change (phone locked, app switched): nothing to announce.
  if (intervalSeen !== null && seen !== intervalSeen && now.into < 2 && document.visibilityState === "visible") beep();
  if (now.done && intervalSeen !== "done") showIntervalDone();
  intervalSeen = seen;
  intervalsEl.dataset.kind = now.done ? "cool" : part.kind;
  set("interval-name", now.done ? "Done" : part.name);
  set("interval-time", formatDuration(now.left));
  set("interval-round", now.round && !now.done ? `Round ${now.round} of ${rounds}` : "");
  set("interval-next", now.done ? "" : next ? `Next: ${next.name}, ${formatDuration(next.sec)}` : "Last part");
  set("interval-pause", a.pausedAt ? "Resume" : "Pause");
  document.getElementById("interval-tools").hidden = now.done;
  document.getElementById("interval-stop").hidden = now.done;
}

function intervalPanel(title, detail, buttons) {
  const actions = el("div", "meal-actions");
  actions.append(...buttons);
  intervalFinish.replaceChildren(el("div", "meal-name", title), el("div", "meal-detail", detail), actions);
  intervalFinish.hidden = false;
}

/* Closes the timer first, so a second tap can't save it twice. */
function saveIntervals(partial) {
  const a = loadInterval();
  if (!a) return;
  const { kind, date, short, easy, start } = a;
  const now = intervalNow(a);
  const rounds = now.round - (!now.done && a.phases[now.index].kind === "hard" ? 1 : 0);
  closeIntervals();
  logSession({ kind, date, at: start, short, easy, partial: partial || undefined, rounds: rounds || undefined });
}

function showIntervalDone() {
  intervalPanel("Nice work", "Save it to count it this week.", [
    actionBtn("Discard", closeIntervals, "pill-btn danger"),
    actionBtn("Save", () => saveIntervals(false), "pill-btn dark"),
  ]);
}

document.getElementById("interval-pause").addEventListener("click", () => {
  const a = loadInterval();
  if (!a) return;
  if (a.pausedAt) saveJSON(INTERVAL_KEY, { ...a, start: a.start + Date.now() - a.pausedAt, pausedAt: null });
  else saveJSON(INTERVAL_KEY, { ...a, pausedAt: Date.now() });
  tickIntervals();
});

document.getElementById("interval-skip").addEventListener("click", () => {
  const a = loadInterval();
  if (!a) return;
  const { index } = intervalNow(a);
  const end = a.phases.slice(0, index + 1).reduce((n, p) => n + p.sec, 0);
  saveJSON(INTERVAL_KEY, { ...a, start: (a.pausedAt || Date.now()) - end * 1000 });
  tickIntervals();
});

document.getElementById("interval-stop").addEventListener("click", () => {
  intervalPanel("Stop here?", "It can still count this week.", [
    actionBtn("Keep going", () => { intervalFinish.hidden = true; }),
    actionBtn("Discard", closeIntervals, "pill-btn danger"),
    actionBtn("Count it", () => saveIntervals(true), "pill-btn dark"),
  ]);
});

document.getElementById("interval-min").addEventListener("click", hideIntervals);
document.getElementById("interval-bar").addEventListener("click", openIntervals);
/* Any tap counts, so a timer restored by a reload can still beep. */
intervalsEl.addEventListener("click", unlockAudio);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !loadInterval()) return;
  if (!intervalsEl.hidden) keepAwake(true);
  tickIntervals();
});

if (loadInterval()) openIntervals();
renderAnkleStopped();
// coach.js rendered Today before this file loaded; draw the planned day now.
renderToday();
