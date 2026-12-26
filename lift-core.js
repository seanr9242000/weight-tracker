/* Lift core (step T): the exercise catalog, the default full-body and
   Upper / Lower plans, and the math behind workout mode: what to lift next, new bests
   and the rest timer. DOM-free like coach-core.js, so
   tests/lift-core.test.html loads it on its own. Weights are lb; in a
   weighted exercise 0 lb means bodyweight. */

const LIFT_STEP_LB = 5;
const NEW_WEIGHTED_HINT = "First time: pick a weight you could lift for about 2 more reps than the target.";

/* `swaps` are offered in workout mode and Edit plan. In the ankle-safe
   group they're all seated or lying, so nothing loads or bends the ankle.
   `unit: "sec"` is a bodyweight hold: its "reps" are seconds. */
const W = "weighted";
const BW = "bodyweight";
const TIMED = "timed";
const ex = (name, type, swaps = []) => ({ name, type, swaps });
const hold = (name, swaps = []) => ({ ...ex(name, BW, swaps), unit: "sec" });
const LIFT_EXERCISES = {
  // Upper A
  "bench-press": ex("Barbell bench press", W, ["db-bench-press", "machine-chest-press", "push-up"]),
  "db-bench-press": ex("Dumbbell bench press", W),
  "machine-chest-press": ex("Machine chest press", W),
  "push-up": ex("Push-ups", BW),
  "seated-cable-row": ex("Seated cable row", W, ["machine-row", "cs-db-row", "one-arm-db-row"]),
  "cs-db-row": ex("Chest-supported dumbbell row", W),
  "one-arm-db-row": ex("One-arm dumbbell row", W),
  "seated-db-press": ex("Seated dumbbell shoulder press", W, ["machine-shoulder-press", "arnold-press"]),
  "arnold-press": ex("Seated Arnold press", W),
  "lat-pulldown": ex("Lat pulldown", W, ["neutral-pulldown", "single-arm-pulldown"]),
  "neutral-pulldown": ex("Neutral-grip pulldown", W),
  "single-arm-pulldown": ex("Single-arm cable pulldown", W),
  "triceps-pushdown": ex("Cable triceps pushdown", W, ["overhead-triceps", "skull-crusher"]),
  "skull-crusher": ex("Dumbbell skull crusher", W),
  "db-curl": ex("Dumbbell curl", W, ["cable-curl", "incline-curl", "ez-curl"]),
  "cable-curl": ex("Cable curl", W),
  "incline-curl": ex("Incline dumbbell curl", W),
  "ez-curl": ex("EZ-bar curl", W),
  // Lower A / B (ankle-safe)
  "leg-extension": ex("Leg extension", W, ["sl-leg-extension", "paused-leg-extension"]),
  "sl-leg-extension": ex("Single-leg leg extension (good leg)", W, ["sl-leg-curl"]),
  "paused-leg-extension": ex("Paused leg extension", W),
  "seated-leg-curl": ex("Seated leg curl", W, ["lying-leg-curl", "sl-leg-curl"]),
  "lying-leg-curl": ex("Lying leg curl", W),
  "sl-leg-curl": ex("Single-leg leg curl (good leg)", W, ["sl-leg-extension"]),
  "glute-bridge": ex("Glute bridge (brace on)", W, ["sl-glute-bridge", "frog-pump"]),
  "sl-glute-bridge": ex("Single-leg glute bridge (good leg)", BW),
  "frog-pump": ex("Frog pump", BW),
  "hip-abduction": ex("Hip abduction machine", W, ["banded-abduction", "side-lying-abduction"]),
  "banded-abduction": ex("Banded seated abduction", BW),
  "side-lying-abduction": ex("Side-lying abduction", BW),
  "hip-adduction": ex("Hip adduction machine", W, ["side-lying-adduction", "ball-squeeze"]),
  "side-lying-adduction": ex("Side-lying adduction", BW),
  "ball-squeeze": ex("Seated ball squeeze", BW),
  "machine-crunch": ex("Machine ab crunch", W, ["dead-bug", "knee-raise"]),
  "dead-bug": ex("Dead bug", BW, ["machine-crunch", "knee-raise"]),
  "knee-raise": ex("Captain's-chair knee raise", BW),
  "arm-bike": ex("Arm bike", TIMED, ["battle-ropes", "upper-circuit"]),
  "battle-ropes": ex("Seated battle ropes", TIMED),
  "upper-circuit": ex("Seated upper-body circuit", TIMED),
  // Upper B
  "incline-db-press": ex("Incline dumbbell press", W, ["incline-bench-press", "incline-machine-press", "cable-fly"]),
  "incline-bench-press": ex("Incline barbell press", W),
  "incline-machine-press": ex("Incline machine press", W),
  "cable-fly": ex("Low-to-high cable fly", W),
  "close-grip-pulldown": ex("Close-grip lat pulldown", W, ["neutral-pulldown", "single-arm-pulldown"]),
  "machine-row": ex("Machine row", W, ["seated-cable-row", "one-arm-db-row"]),
  "machine-shoulder-press": ex("Machine shoulder press", W, ["seated-db-press", "arnold-press"]),
  "cable-lateral-raise": ex("Cable lateral raise", W, ["db-lateral-raise", "machine-lateral-raise"]),
  "db-lateral-raise": ex("Dumbbell lateral raise", W),
  "machine-lateral-raise": ex("Machine lateral raise", W),
  "face-pull": ex("Cable face pull", W, ["reverse-pec-deck", "rear-delt-fly"]),
  "reverse-pec-deck": ex("Reverse pec deck", W),
  "rear-delt-fly": ex("Seated rear-delt dumbbell fly", W),
  "hammer-curl": ex("Hammer curl", W, ["rope-curl"]),
  "rope-curl": ex("Cable rope curl", W),
  "overhead-triceps": ex("Overhead cable triceps", W, ["db-overhead-extension"]),
  "db-overhead-extension": ex("Dumbbell overhead extension", W),
  // Full body and normal leg days (v42)
  "leg-press": ex("Leg press", W, ["hack-squat", "goblet-squat", "leg-extension"]),
  "hack-squat": ex("Hack squat machine", W),
  "goblet-squat": ex("Goblet squat", W, ["leg-press", "db-split-squat", "hack-squat"]),
  "db-split-squat": ex("Dumbbell split squat", W),
  "db-rdl": ex("Dumbbell Romanian deadlift", W, ["barbell-rdl", "back-extension", "seated-leg-curl"]),
  "barbell-rdl": ex("Barbell Romanian deadlift", W),
  "back-extension": ex("Back extension", BW),
  plank: hold("Plank", ["side-plank", "knee-plank"]),
  "side-plank": hold("Side plank"),
  "knee-plank": hold("Plank on knees"),
  // Prep: jumps, balance and calves
  "small-jumps": ex("Small jumps", BW, ["line-hops", "jump-rope"]),
  "line-hops": ex("Side-to-side line hops", BW),
  "jump-rope": ex("Jump rope", BW),
  "sl-balance": hold("Single-leg balance", ["sl-balance-closed", "tandem-balance"]),
  "sl-balance-closed": hold("Single-leg balance, eyes closed"),
  "tandem-balance": hold("Heel-to-toe balance"),
  "calf-raise": ex("Calf raises", BW, ["db-calf-raise", "seated-calf-raise"]),
  "db-calf-raise": ex("Dumbbell calf raises", W),
  "seated-calf-raise": ex("Seated calf raise machine", W),
};

/* Exercises he added by name (lift-plan's `custom`). liftPlan() adds them
   here, so the rest of the app can look them up like the others. */
const ownExercises = {};
const isExercise = (id) => Boolean(LIFT_EXERCISES[id] || ownExercises[id]);
/* Anything unknown reads as a bodyweight exercise, so old data never breaks. */
const exInfo = (id) => LIFT_EXERCISES[id] || ownExercises[id] || ex(id, BW);

const LIFT_DAYS = {
  fullA: { name: "Full A", lower: true },
  fullB: { name: "Full B", lower: true },
  upperA: { name: "Upper A", lower: false },
  lowerA: { name: "Lower A", lower: true },
  upperB: { name: "Upper B", lower: false },
  lowerB: { name: "Lower B", lower: true },
  safeA: { name: "Safe legs A", lower: true },
  safeB: { name: "Safe legs B", lower: true },
};
/* The days each plan goes through, in order. `safe` is for a hurt ankle. */
const LIFT_ORDERS = {
  full: ["fullA", "fullB"],
  split: ["upperA", "lowerA", "upperB", "lowerB"],
  safe: ["upperA", "safeA", "upperB", "safeB"],
};
const SAFE_DAYS = { lowerA: "safeA", lowerB: "safeB" };

function exerciseName(id) {
  return exInfo(id).name;
}

function liftDayName(day) {
  return LIFT_DAYS[day] ? LIFT_DAYS[day].name : "Workout";
}

/* Heavier, lower-rep work gets the longer rest. */
function restFor(type, repMax) {
  if (type === TIMED) return 0;
  return repMax <= 10 ? 120 : 75;
}

/* Timed rows keep minutes in repMin/repMax and always have one set. */
function planRow(exId, sets, repMin, repMax) {
  return { exId, baseId: exId, sets, repMin, repMax, rest: restFor(exInfo(exId).type, repMax) };
}

/* Prep rows come after the lifts and start no rest timer. */
function prepRow(exId, sets, repMin, repMax) {
  return { ...planRow(exId, sets, repMin, repMax), rest: 0, prep: true };
}

function newPlanRow(exId) {
  const { type, unit } = exInfo(exId);
  if (type === TIMED) return planRow(exId, 1, 8, 8);
  return unit === "sec" ? planRow(exId, 3, 30, 45) : planRow(exId, 3, 10, 12);
}

const PREP_BLOCK = [prepRow("small-jumps", 2, 10, 10), prepRow("sl-balance", 2, 30, 30), prepRow("calf-raise", 2, 12, 15)];

const DEFAULT_LIFT_DAYS = {
  fullA: [planRow("leg-press", 3, 8, 10), planRow("bench-press", 3, 6, 8), planRow("seated-cable-row", 3, 8, 10),
    planRow("db-rdl", 3, 8, 10), planRow("plank", 3, 30, 45), ...PREP_BLOCK],
  fullB: [planRow("goblet-squat", 3, 8, 10), planRow("lat-pulldown", 3, 8, 10), planRow("seated-db-press", 3, 8, 10),
    planRow("seated-leg-curl", 3, 10, 12), planRow("dead-bug", 3, 10, 12), ...PREP_BLOCK],
  upperA: [planRow("bench-press", 3, 6, 8), planRow("seated-cable-row", 3, 8, 10), planRow("seated-db-press", 3, 8, 10),
    planRow("lat-pulldown", 3, 10, 12), planRow("triceps-pushdown", 2, 12, 15), planRow("db-curl", 2, 12, 15)],
  lowerA: [planRow("leg-press", 3, 8, 10), planRow("db-rdl", 3, 8, 10), planRow("leg-extension", 3, 10, 12),
    planRow("seated-leg-curl", 3, 10, 12), planRow("calf-raise", 3, 12, 15), planRow("machine-crunch", 3, 12, 15)],
  safeA: [planRow("leg-extension", 3, 10, 12), planRow("seated-leg-curl", 3, 10, 12), planRow("glute-bridge", 3, 10, 12),
    planRow("sl-leg-extension", 2, 10, 12), planRow("hip-abduction", 3, 12, 15), planRow("hip-adduction", 2, 12, 15),
    planRow("machine-crunch", 3, 12, 15), planRow("arm-bike", 1, 8, 8)],
  upperB: [planRow("incline-db-press", 3, 8, 10), planRow("close-grip-pulldown", 3, 8, 10), planRow("machine-row", 3, 10, 12),
    planRow("machine-shoulder-press", 3, 10, 12), planRow("cable-lateral-raise", 2, 12, 15), planRow("face-pull", 2, 12, 15),
    planRow("hammer-curl", 2, 12, 15), planRow("overhead-triceps", 2, 12, 15)],
  lowerB: [planRow("goblet-squat", 3, 10, 12), planRow("seated-leg-curl", 3, 10, 12), planRow("leg-extension", 2, 12, 15),
    planRow("hip-abduction", 2, 12, 15), planRow("hip-adduction", 2, 12, 15), planRow("calf-raise", 3, 12, 15), planRow("dead-bug", 3, 10, 12)],
  safeB: [planRow("seated-leg-curl", 3, 10, 12), planRow("leg-extension", 3, 12, 15), planRow("glute-bridge", 3, 12, 15),
    planRow("sl-leg-curl", 2, 10, 12), planRow("hip-abduction", 3, 12, 15), planRow("hip-adduction", 2, 12, 15),
    planRow("dead-bug", 3, 10, 12), planRow("arm-bike", 1, 8, 8)],
};

/* Edit plan saves raw input, so every value is made sane on read. */
function cleanRow(r) {
  const int = (v, lo, hi, fallback) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
  };
  const { type, unit } = exInfo(r.exId);
  const most = unit === "sec" ? 600 : 100;
  const repMin = int(r.repMin, 1, most, 10);
  const repMax = Math.max(repMin, int(r.repMax, 1, most, repMin));
  return {
    exId: r.exId,
    baseId: isExercise(r.baseId) ? r.baseId : r.exId,
    sets: type === TIMED ? 1 : int(r.sets, 1, 10, 3),
    repMin,
    repMax,
    rest: int(r.rest, 0, 600, restFor(type, repMax)),
    ...(r.prep ? { prep: true } : {}),
  };
}

/* The stored plan (lift-plan) day by day: { mode, days, custom }. A day he
   never edited uses the default. Until he picks full body or Upper/Lower
   there's no mode, and the lower days are still the ankle-safe ones. */
function liftPlan(stored) {
  const { mode = null, days: edited = {}, custom = {} } = stored || {};
  for (const [id, own] of Object.entries(custom)) ownExercises[id] = ex(own.name, BW);
  const days = {};
  for (const day of Object.keys(DEFAULT_LIFT_DAYS)) {
    const lower = Object.keys(SAFE_DAYS).find((d) => SAFE_DAYS[d] === day);
    const own = [day, ...(!mode && lower ? [lower] : [])].map((d) => edited[d]).find(Array.isArray);
    const rows = own || DEFAULT_LIFT_DAYS[(!mode && SAFE_DAYS[day]) || day];
    days[day] = rows.filter((r) => r && isExercise(r.exId)).map(cleanRow);
  }
  return { mode, days, custom };
}

/* His pick of plan. The first time, the lower days he edited are copied to
   the ankle-safe ones. The ones he didn't are dropped from storage (before
   v42 one edit stored all four days), so they become normal leg days. */
function pickLiftMode(stored, mode) {
  const days = { ...((stored || {}).days || {}) };
  if (!(stored || {}).mode) {
    for (const [lower, safe] of Object.entries(SAFE_DAYS)) {
      if (!Array.isArray(days[lower])) continue;
      const old = DEFAULT_LIFT_DAYS[safe].map(cleanRow);
      if (JSON.stringify(liftPlan(stored).days[lower]) === JSON.stringify(old)) delete days[lower];
      else if (!days[safe]) days[safe] = days[lower];
    }
  }
  return { ...stored, mode, days };
}

/* Those days go back to the default. The mode, his own exercises and the
   other days stay. Before he picks, a safe day is the lower day too. */
function resetLiftDays(stored, order) {
  const days = { ...((stored || {}).days || {}) };
  for (const day of order) delete days[day];
  if (!(stored || {}).mode) for (const [lower, safe] of Object.entries(SAFE_DAYS)) if (order.includes(safe)) delete days[lower];
  return { ...stored, days };
}

/* The slot's main exercise and its swaps, minus the one in use. */
function swapOptions(row) {
  return [row.baseId, ...exInfo(row.baseId).swaps].filter((id) => id !== row.exId);
}

/* The days he goes through. A hurt ankle means the ankle-safe leg days in
   any mode; any other injury keeps his plan. */
function liftOrder(plan, injury) {
  if (injury && isAnkle(injury.part)) return LIFT_ORDERS.safe;
  return LIFT_ORDERS[plan.mode === "full" ? "full" : "split"];
}

/* The next day after his latest workout that's in the order. An
   ankle-safe day holds the same place as the lower day it stands in for. */
function liftDayFor(plan, sessions, injury) {
  const place = (day) => SAFE_DAYS[day] || day;
  const order = liftOrder(plan, injury);
  const places = order.map(place);
  const last = [...sessions].sort((a, b) => b.start - a.start).find((s) => places.includes(place(s.day)));
  return order[last ? (places.indexOf(place(last.day)) + 1) % order.length : 0];
}

/* Newest first: each past session's sets for one exercise. A swap has
   its own id, so it keeps its own history. */
function exerciseHistory(sessions, exId) {
  return [...sessions]
    .sort((a, b) => b.start - a.start)
    .map((s) => {
      const e = s.exercises.find((x) => x.exId === exId);
      return e && e.sets.length ? { date: s.date, sets: e.sets } : null;
    })
    .filter(Boolean);
}

/* Double progression: top of the range on every set → +5 lb; below the
   bottom in two sessions running → −10%; otherwise beat the reps. */
function suggestNext(row, history) {
  const { type, unit } = exInfo(row.exId);
  const [last, before] = history;
  if (type === TIMED) return last ? { kind: "hold", min: last.sets[0].min, text: "" } : { kind: "new", min: row.repMin, text: "" };
  const seconds = unit === "sec";
  const same = { kind: "hold", reps: null, text: seconds ? "Beat last time." : "Beat last time's reps." };
  if (!last) {
    return type === W
      ? { kind: "new", weight: null, reps: null, text: NEW_WEIGHTED_HINT }
      : { kind: "new", reps: null, text: `First time: aim for ${row.repMin === row.repMax ? row.repMin : `${row.repMin}–${row.repMax}`} ${seconds ? "seconds" : "clean reps"}.` };
  }
  const topHit = (s) => s.sets.length >= row.sets && s.sets.every((x) => x.reps >= row.repMax);
  const missed = (s) => s.sets.some((x) => x.reps < row.repMin);
  if (type === BW) {
    const best = Math.max(...last.sets.map((x) => x.reps));
    if (!topHit(last)) return same;
    return seconds
      ? { kind: "up", reps: best + 5, text: `↑ Every set hit. Aim for ${best + 5} seconds.` }
      : { kind: "up", reps: best + 1, text: `↑ All reps hit. Aim for ${best + 1}.` };
  }
  const w = Math.max(...last.sets.map((x) => x.w || 0));
  if (topHit(last)) {
    return { kind: "up", weight: w + LIFT_STEP_LB, reps: row.repMin, text: w ? `↑ Try ${w + LIFT_STEP_LB} lb` : `↑ Add a ${LIFT_STEP_LB} lb dumbbell` };
  }
  if (before && missed(last) && missed(before) && w > LIFT_STEP_LB) {
    const nearest = Math.round((w * 0.9) / LIFT_STEP_LB) * LIFT_STEP_LB;
    const down = Math.max(LIFT_STEP_LB, Math.min(w - LIFT_STEP_LB, nearest));
    return { kind: "down", weight: down, reps: row.repMin, text: `↓ Two tough sessions. Drop to ${down} lb.` };
  }
  return { kind: "hold", weight: w, reps: null, text: same.text };
}

function formatSets(type, sets, unit = "reps") {
  if (!sets || !sets.length) return "";
  if (type === TIMED) return `${sets[0].min} min`;
  const reps = sets.map((s) => s.reps).join(", ");
  if (type === BW) return `${reps} ${unit}`;
  const lb = (w) => (w ? `${w} lb` : "BW");
  const weights = new Set(sets.map((s) => s.w || 0));
  if (weights.size === 1) return `${lb(sets[0].w || 0)} × ${reps}`;
  return sets.map((s) => `${lb(s.w || 0)} × ${s.reps}`).join(", ");
}

/* One exercise of a workout, pre-filled from its suggestion: the new
   weight, else last time's reps set by set, else blank. Sessions of the
   same plan day come first, since Lower A and Lower B use different rep
   ranges for the same exercise; any day's history is the fallback. */
function workoutExercise(row, sessions, day) {
  const sameDay = exerciseHistory(sessions.filter((s) => s.day === day), row.exId);
  const history = sameDay.length ? sameDay : exerciseHistory(sessions, row.exId);
  const suggestion = suggestNext(row, history);
  const last = history[0] || null;
  const timed = exInfo(row.exId).type === TIMED;
  const log = Array.from({ length: timed ? 1 : row.sets }, (_, i) => {
    const prev = last ? last.sets[Math.min(i, last.sets.length - 1)] : null;
    return {
      w: suggestion.weight ?? null,
      reps: timed ? null : suggestion.reps ?? (prev ? prev.reps : null),
      min: timed ? suggestion.min : null,
      done: false,
    };
  });
  return { ...row, skipped: false, log, suggestion, last };
}

/* The day's exercises. Any injury drops the prep block, except what he
   put on an ankle-safe day himself. */
function workoutRows(plan, day, injury) {
  const rows = plan.days[day];
  return injury && !Object.values(SAFE_DAYS).includes(day) ? rows.filter((r) => !r.prep) : rows;
}

/* `short` is the 10-minute version: the day's first 2 exercises, 2 sets
   each, and prep only if there's nothing else. */
function newWorkout(plan, day, dateStr, sessions, now, { short, injury } = {}) {
  let rows = workoutRows(plan, day, injury);
  if (short) {
    const main = rows.filter((r) => !r.prep);
    rows = (main.length ? main : rows).slice(0, 2).map((r) => ({ ...r, sets: Math.min(2, r.sets) }));
  }
  return {
    id: `lift-${now}`, date: dateStr, day, start: now, restEndsAt: null, ...(short ? { short: true } : {}),
    exercises: rows.map((row) => workoutExercise(row, sessions, day)),
  };
}

/* Logged sets stay with their exercise, so a started one can't swap. */
function swapExercise(active, index, exId, sessions) {
  const cur = active.exercises[index];
  if (cur.log.some((s) => s.done)) return active;
  const exercises = active.exercises.slice();
  const { baseId, sets, repMin, repMax, rest, prep } = cur;
  exercises[index] = workoutExercise({ exId, baseId, sets, repMin, repMax, rest, ...(prep ? { prep } : {}) }, sessions, active.day);
  return { ...active, exercises };
}

function workoutCounts(active) {
  const live = active.exercises.filter((e) => !e.skipped);
  return {
    done: live.reduce((n, e) => n + e.log.filter((s) => s.done).length, 0),
    total: live.reduce((n, e) => n + e.log.length, 0),
  };
}

function finishWorkout(active, now) {
  const exercises = active.exercises
    .map((e) => ({ exId: e.exId, baseId: e.baseId, sets: e.log.filter((s) => s.done).map(({ w, reps, min }) => ({ w, reps, min })) }))
    .filter((e) => e.sets.length);
  return { id: active.id, date: active.date, day: active.day, start: active.start, end: now, ...(active.short ? { short: true } : {}), exercises };
}

/* Estimated 1-rep max (Epley); the tiny reps term breaks ties, so more
   reps at the same weight (and at bodyweight, where w is 0) count. */
function setScore(type, s) {
  return type === BW ? s.reps : (s.w || 0) * (1 + s.reps / 30) + s.reps / 1000;
}

function sessionBests(session, priorSessions) {
  return session.exercises
    .filter((e) => {
      const { type } = exInfo(e.exId);
      if (type === TIMED) return false;
      const before = exerciseHistory(priorSessions, e.exId).flatMap((h) => h.sets);
      if (!before.length) return false;
      const best = (sets) => Math.max(...sets.map((s) => setScore(type, s)));
      return best(e.sets) > best(before);
    })
    .map((e) => e.exId);
}

/* The rest timer is an end time, not a countdown, so it stays right
   while iOS has the app frozen. */
function restLeft(restEndsAt, now) {
  return restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0;
}

function adjustRest(restEndsAt, now, deltaSec) {
  const end = Math.max(now, restEndsAt || 0) + deltaSec * 1000;
  return end > now ? end : null;
}

if (typeof module !== "undefined") {
  module.exports = {
    LIFT_EXERCISES, LIFT_DAYS, LIFT_ORDERS, NEW_WEIGHTED_HINT,
    exInfo, exerciseName, liftDayName, restFor, cleanRow, newPlanRow, prepRow, liftPlan, pickLiftMode, resetLiftDays, swapOptions,
    liftOrder, liftDayFor, workoutRows,
    exerciseHistory, suggestNext, formatSets, workoutExercise, newWorkout, swapExercise, workoutCounts,
    finishWorkout, sessionBests, restLeft, adjustRest,
  };
}
