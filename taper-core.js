/* Taper core: the Zyn step-down that starts 2027-01-04, and which days'
   pouch counts can be trusted. Sean picks every step; nothing here moves
   on by itself. Free of DOM access; needs coach-core.js, food-core.js and
   loop-core.js loaded first.

   `steps` is [{ from, allowance, firstPouch }] sorted by `from`.
   firstPouch is minutes after brushing, "lunch", or null for none.
   `logged` counts logged pouches by date, `totals` holds confirmed ones,
   and `tracked` is what trackedPouches makes of the two. */

const TAPER_PLAN_START = "2027-01-04";
const TAPER_BEST_SEED = 3; // his best before this plan, in pouches a day
const TAPER_STEPS = [
  { allowance: 6, firstPouch: 30 },
  { allowance: 4, firstPouch: 60 },
  { allowance: 3, firstPouch: "lunch" },
  { allowance: 2, firstPouch: "lunch" },
  { allowance: 0, firstPouch: null },
];

/* ---- Steps ---- */

function taperStepOn(steps, dateStr) {
  return (steps || []).filter((s) => s.from <= dateStr).pop() || null;
}

/* The number a day is labelled with. The old fixed plan still labels the
   days before this one starts. */
function taperLabelOn(steps, oldStart, dateStr) {
  const step = dateStr < TAPER_PLAN_START ? taperStepFor(oldStart, dateStr) : taperStepOn(steps, dateStr);
  return step ? step.allowance : null;
}

/* What he can pick for the week starting `monday`: down one, stay, or
   back up one, compared with the day before it. */
function taperChoice(steps, monday) {
  const before = taperStepOn(steps, shiftDate(monday, -1));
  if (!before) return null;
  const at = TAPER_STEPS.findIndex((s) => s.allowance === before.allowance);
  return {
    from: monday,
    current: before.allowance,
    value: taperStepOn(steps, monday).allowance,
    options: [at + 1, at, at - 1].filter((i) => TAPER_STEPS[i]).map((i) => TAPER_STEPS[i].allowance),
  };
}

/* The Monday "Change step" is about: today if there's something to
   change today, else the next one. The number holds through a special
   week (loop-core.js), so those are passed over. Nothing to change until
   the first step has begun. */
function nextTaperChoice(steps, todayStr, special = []) {
  if (!taperStepOn(steps, todayStr)) return null;
  const monday = nextMonday(todayStr);
  const now = monday === todayStr && !weekIsSpecial(special, monday) && taperChoice(steps, monday);
  if (now) return now;
  let next = nextMonday(shiftDate(todayStr, 1));
  while (weekIsSpecial(special, next)) next = shiftDate(next, 7);
  return taperChoice(steps, next);
}

/* Without the steps picked for weeks that turned out special. The first
   step is where he starts, so it stays, and so does anything begun. */
function dropTaperStep(steps, special, todayStr) {
  return steps.filter((s, i) => i === 0 || s.from <= todayStr || !weekIsSpecial(special, s.from));
}

function setTaperStep(steps, monday, allowance) {
  const rest = steps.filter((s) => s.from !== monday);
  const before = taperStepOn(rest, monday);
  if (before && before.allowance === allowance) return rest;
  const step = { from: monday, ...TAPER_STEPS.find((s) => s.allowance === allowance) };
  return [...rest, step].sort((a, b) => a.from.localeCompare(b.from));
}

/* ---- Tracked days ---- */

/* From `trackedFrom` on, only a confirmed total counts: a half-logged day
   would look better than it was. Before it, a day with a pouch logged
   counts as logged. Today isn't over, so it never counts yet. */
function trackedPouches(logged, totals, trackedFrom, todayStr) {
  const out = {};
  for (const d of [...new Set([...Object.keys(logged), ...Object.keys(totals)])].sort()) {
    if (d >= todayStr) continue;
    if (totals[d] !== undefined) out[d] = totals[d];
    else if (d < trackedFrom && logged[d] > 0) out[d] = logged[d];
  }
  return out;
}

/* The lowest daily average of a finished week with all 7 days tracked. */
function bestZynWeek(tracked, todayStr) {
  const thisMonday = weekDates(todayStr)[0];
  let best = null;
  for (const monday of new Set(Object.keys(tracked).map((d) => weekDates(d)[0]))) {
    const days = weekDates(monday);
    if (monday >= thisMonday || days.some((d) => tracked[d] === undefined)) continue;
    const average = days.reduce((sum, d) => sum + tracked[d], 0) / 7;
    if (best === null || average < best) best = average;
  }
  return best;
}

function bestZyn(tracked, todayStr) {
  return Math.min(TAPER_BEST_SEED, bestZynWeek(tracked, todayStr) ?? TAPER_BEST_SEED);
}

/* Confirmed zeros since the step to 0. A pouch ends the run, confirmed
   or not; a day he said nothing about does neither. null when he isn't
   on 0. */
function nicotineFreeDays(steps, tracked, logged, todayStr) {
  const step = taperStepOn(steps, todayStr);
  if (!step || step.allowance !== 0) return null;
  if (logged[todayStr] > 0) return 0;
  let from = step.from;
  for (let s = step; s && s.allowance === 0; s = taperStepOn(steps, shiftDate(s.from, -1))) from = s.from;
  let days = 0;
  for (let d = shiftDate(todayStr, -1); d >= from; d = shiftDate(d, -1)) {
    if ((tracked[d] ?? logged[d] ?? 0) > 0) break;
    if (tracked[d] === 0) days++;
  }
  return days;
}

/* ---- Wording ---- */

function firstPouchText(step) {
  if (step.firstPouch === null) return "No pouches";
  return step.firstPouch === "lunch" ? "First pouch after lunch" : `First pouch ${step.firstPouch} min after brushing`;
}

/* The morning item. `brushedAt` is when he checked it off, or null. */
function brushTitle(step, brushedAt) {
  if (step.firstPouch === null) return "Brush teeth. Gum if you want it";
  if (step.firstPouch === "lunch") return "Brush teeth. First pouch after lunch";
  if (brushedAt === null) return `Brush teeth. First pouch ${step.firstPouch} min later`;
  return `Brush teeth. First pouch after ${clockTime(brushedAt + step.firstPouch * 60000)}`;
}

/* The line under today's count. */
function taperDayLine(used, step, tomorrowStep) {
  const { allowance } = step;
  if (used < allowance) return `${allowance - used} left today`;
  if (used === allowance) return allowance === 0 ? "None today." : `That's today's ${allowance}.`;
  const next = tomorrowStep.allowance;
  if (next === 0) return `${used} today. Back to zero tomorrow.`;
  return `${used} today. The plan is ${next === allowance ? "still " : ""}${next} tomorrow.`;
}

if (typeof module !== "undefined") {
  module.exports = {
    TAPER_PLAN_START, TAPER_BEST_SEED, TAPER_STEPS, taperStepOn, taperLabelOn, taperChoice, nextTaperChoice, setTaperStep, dropTaperStep,
    trackedPouches, bestZynWeek, bestZyn, nicotineFreeDays, firstPouchText, brushTitle, taperDayLine,
  };
}
