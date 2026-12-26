/* Coach core: the daily schedule template, per-day overrides, the Zyn
   taper plan, and the stats math behind the Today and Habits tabs.
   Deliberately free of DOM access so it can be tested on its own and
   reused later by the server-side ping function. */

/* Day templates, keyed by the item list each weekday shares. Times are
   local "HH:MM". Each item's `id` is stable across days so check-ins,
   overrides, and (later) pings can refer to it. Wake times follow the
   real schedule: 6:40 on office days (Tue-Thu), 7:40 on remote days
   (Mon/Fri). Lifts sit on non-game days after work. */

const TRIGGER_TIPS = {
  brushing: "Right after brushing: mint gum or a mint instead of a pouch.",
  meal: "After eating: water and a 5-minute walk before anything else.",
  alcohol: "Drinking: keep gum in your pocket and alternate drinks with water.",
  stress: "Stressed: 10 slow breaths, then decide. Urges peak and pass in ~10 minutes.",
  boredom: "Bored: stand up, refill water, change rooms. Break the loop.",
  other: "Delay 10 minutes. Most urges fade if you wait them out.",
};

const MISS_REASONS = ["Busy", "Forgot", "Low energy", "Craving", "Social", "Other"];

function morning(wake) {
  const [h, m] = wake.split(":").map(Number);
  const at = (mins) => {
    const total = h * 60 + m + mins;
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  };
  return [
    { id: "wake", time: wake, title: "Up — no snooze", kind: "sleep" },
    { id: "weigh", time: at(5), title: "Weigh in", kind: "weigh", note: "Bathroom first, before food or water." },
    { id: "brush-am", time: at(15), title: "Brush teeth → gum, not a pouch", kind: "habit", trigger: "brushing" },
    { id: "breakfast", time: at(25), title: "Protein shake", kind: "meal" },
  ];
}

/* Closing the food log marks the day complete, which is what lets it
   count toward the adaptive calorie estimate (see food-core.js). */
const CLOSE_FOOD_LOG = { id: "close-food-log", time: "21:30", title: "Close food log", kind: "food", note: "Anything not logged yet? Add it, then close the day." };

/* Between-meal snacks, so every time Sean is meant to eat there's an
   item (and a ping). Game days already have pre/post-game snacks in
   the evening; lift days get an evening snack after dinner instead. */
const SNACK_AM = { id: "snack-am", time: "10:00", title: "Mid-morning snack", kind: "meal" };
const SNACK_PM = { id: "snack-pm", time: "15:00", title: "Afternoon snack", kind: "meal" };
const SNACK_EVE = { id: "snack-eve", time: "21:00", title: "Evening snack", kind: "meal" };

const EVENING = [
  CLOSE_FOOD_LOG,
  { id: "wind-down", time: "22:15", title: "Wind down — screens away", kind: "sleep" },
  { id: "brush-pm", time: "22:25", title: "Brush teeth → gum, not a pouch", kind: "habit", trigger: "brushing" },
  { id: "lights-out", time: "22:45", title: "Lights out", kind: "sleep" },
];

const GAME_DAY = [
  { id: "lunch", time: "12:00", title: "Lunch — meal prep", kind: "meal" },
  { id: "post-lunch", time: "12:30", title: "After lunch: water + short walk", kind: "habit", trigger: "meal" },
  { id: "pregame-snack", time: "17:30", title: "Pre-game snack", kind: "meal", note: "Banana + yogurt, 1–2 hours before tip." },
  { id: "pregame-prep", time: "18:30", title: "Pre-game prep: shot routine + reset cue", kind: "train", note: "Visualize 5 makes. Same routine every shot." },
  { id: "game", time: "19:00", title: "League game", kind: "game", note: "Set today's tip-off time with Edit day." },
  { id: "postgame", time: "21:00", title: "Post-game snack + reflection", kind: "meal", note: "Protein first. Note shots, mindset, one thing to carry forward." },
];

function liftDay(liftTime, dinnerTime) {
  return [
    { id: "lunch", time: "12:00", title: "Lunch — meal prep", kind: "meal" },
    { id: "post-lunch", time: "12:30", title: "After lunch: water + short walk", kind: "habit", trigger: "meal" },
    { id: "lift", time: liftTime, title: "Lift — 45 min", kind: "train", note: "Community center. Full body + conditioning finisher." },
    { id: "post-lift", time: addMinutes(liftTime, 50), title: "Recovery snack (not chocolate milk)", kind: "meal", note: "Protein shake + banana." },
    { id: "dinner", time: dinnerTime, title: "Dinner — eggs, shake, yogurt", kind: "meal" },
    { id: "post-dinner", time: addMinutes(dinnerTime, 20), title: "After dinner: water + short walk", kind: "habit", trigger: "meal" },
    SNACK_EVE,
  ];
}

/* Index = Date#getDay() (0 = Sunday). */
const WEEK_TEMPLATE = [
  // Sunday: meal prep + weekly check-in
  [
    { id: "wake", time: "08:30", title: "Up", kind: "sleep" },
    { id: "weigh", time: "08:35", title: "Weigh in", kind: "weigh", note: "Bathroom first, before food or water." },
    { id: "brush-am", time: "08:45", title: "Brush teeth → gum, not a pouch", kind: "habit", trigger: "brushing" },
    { id: "breakfast", time: "09:00", title: "Protein shake", kind: "meal" },
    { id: "waist", time: "09:05", title: "Weekly waist measurement", kind: "weigh" },
    { id: "lunch", time: "12:30", title: "Lunch", kind: "meal" },
    { id: "meal-prep", time: "14:00", title: "Meal prep: chicken, strawberries, veg × 4", kind: "meal" },
    { ...SNACK_PM, time: "15:30" },
    { id: "dinner", time: "18:30", title: "Dinner", kind: "meal" },
    { id: "plan-week", time: "20:00", title: "Plan the week: game times + lift days", kind: "routine" },
    ...EVENING,
  ],
  // Monday: remote, league game
  [...morning("07:40"), ...GAME_DAY, SNACK_AM, SNACK_PM, ...EVENING],
  // Tuesday: office, league game
  [...morning("06:40"), ...GAME_DAY, SNACK_AM, SNACK_PM, ...EVENING],
  // Wednesday: office, lift
  [...morning("06:40"), ...liftDay("17:45", "19:15"), SNACK_AM, SNACK_PM, ...EVENING],
  // Thursday: office, league game
  [...morning("06:40"), ...GAME_DAY, SNACK_AM, SNACK_PM, ...EVENING],
  // Friday: remote, lift
  [...morning("07:40"), ...liftDay("17:15", "18:45"), SNACK_AM, SNACK_PM, ...EVENING],
  // Saturday: lift, treat meal, drinking pre-plan. No lights-out target.
  [
    { id: "wake", time: "09:00", title: "Up", kind: "sleep" },
    { id: "weigh", time: "09:05", title: "Weigh in", kind: "weigh", note: "Bathroom first, before food or water." },
    { id: "brush-am", time: "09:15", title: "Brush teeth → gum, not a pouch", kind: "habit", trigger: "brushing" },
    { id: "breakfast", time: "09:30", title: "Protein shake", kind: "meal" },
    { id: "lift", time: "10:30", title: "Lift — 45 min", kind: "train", note: "Full body + conditioning finisher." },
    { id: "post-lift", time: "11:20", title: "Recovery snack (not chocolate milk)", kind: "meal", note: "Protein shake + banana." },
    { id: "lunch", time: "13:00", title: "Lunch", kind: "meal" },
    { id: "treat-meal", time: "18:00", title: "Planned treat meal — enjoy it, log it", kind: "meal" },
    { id: "drink-plan", time: "18:00", title: "Tonight's plan: gum in pocket, water between drinks", kind: "habit", trigger: "alcohol" },
    CLOSE_FOOD_LOG,
  ],
];

function addMinutes(time, mins) {
  const [h, m] = time.split(":").map(Number);
  const total = (h * 60 + m + mins + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toDateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftDate(dateStr, days) {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return toDateString(d);
}

function daysBetween(fromStr, toStr) {
  return Math.round((parseLocalDate(toStr) - parseLocalDate(fromStr)) / 86400000);
}

/* ---- Injury mode ----
   While an injury is on (start <= date <= until), the schedule swaps
   basketball for recovery: games and game prep go, the game-day snacks
   stay under new names, lifts get an ankle-safe plan, walks become
   optional, PT exercises are added daily, and a recheck sits on the
   until date. An injury is { part, start, until, note, pt: [{ id, time, title }] }. */

const INJURY_LIFT_AVOID = "Ask PT first: leg press (feet high), RDLs. Avoid until cleared: squats, lunges, step-ups, calf raises, jumps, sled, rower, running.";
const INJURY_LIFT_NOTE = `Ankle-safe legs: leg extension, seated or lying leg curl, glute bridge (brace on), hip abduction/adduction. Single-leg work on the good leg. Upper body as normal. Finish with the arm bike or an upper-body circuit. ${INJURY_LIFT_AVOID}`;
const INJURY_WALK_TITLE = "Easy walk in brace — skip if sore";
const INJURY_REMOVED = ["game", "pregame-prep"];
const INJURY_TITLES = {
  "pregame-snack": "Late-afternoon snack",
  postgame: "Evening snack",
  "post-lunch": INJURY_WALK_TITLE,
  "post-dinner": INJURY_WALK_TITLE,
};
const INJURY_OPTIONAL = ["post-lunch", "post-dinner"];
const PAIN_WARNING = "Back off leg work and mention it to your PT.";

/* The ankle has its own lift, walk and pain text. Any other part gets
   general wording. */
function isAnkle(part) {
  return /ankle/i.test(part || "");
}

function injuryLiftNote(part, short) {
  if (isAnkle(part)) return short ? INJURY_LIFT_AVOID : INJURY_LIFT_NOTE;
  return `Work around your ${part || "injury"}. Stick to what your doctor or PT has cleared.`;
}

function painWarning(part) {
  return isAnkle(part) ? PAIN_WARNING : "Ease off and mention it to your doctor or PT.";
}

/* v39, once: the 2026-10-21 ankle injury ended by 2026-12-19, whatever
   its recheck date was moved to. */
function settleAnkle(injury) {
  if (!injury || injury.start !== "2026-10-21" || !(injury.until > "2026-12-19")) return injury;
  return { ...injury, until: "2026-12-19" };
}

function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function injuryActive(injury, dateStr) {
  return Boolean(injury && injury.start && injury.until && injury.start <= dateStr && dateStr <= injury.until);
}

/* `inLoop`: a day on or after coach-loop-start. Those have no fixed
   Monday lift, and the ankle text is only for an ankle. */
function injuryItems(items, injury, dateStr, inLoop) {
  const ankleText = !inLoop || isAnkle(injury.part);
  const out = items
    .filter((item) => !INJURY_REMOVED.includes(item.id))
    .map((item) => {
      if (item.id === "lift") return { ...item, note: ankleText ? INJURY_LIFT_NOTE : injuryLiftNote(injury.part) };
      if (!INJURY_TITLES[item.id] || !ankleText) return item;
      const changed = { ...item, title: INJURY_TITLES[item.id] };
      delete changed.note; // "before tip", "note shots" no longer fit
      delete changed.trigger; // else "After eating: ..." shows under the retitled walk
      if (INJURY_OPTIONAL.includes(item.id)) changed.optional = true;
      return changed;
    });
  /* Step T: lifting takes Monday's league-game slot (Upper A). */
  if (!inLoop && parseLocalDate(dateStr).getDay() === 1 && !out.some((i) => i.id === "lift")) {
    out.push(
      { id: "lift", time: "18:30", title: "Lift — 45 min", kind: "train", note: INJURY_LIFT_NOTE },
      { id: "post-lift", time: "19:20", title: "Recovery snack (not chocolate milk)", kind: "meal", note: "Protein shake + banana." },
    );
  }
  for (const pt of injury.pt || []) out.push({ id: pt.id, time: pt.time, title: pt.title, kind: "pt" });
  if (dateStr === injury.until) {
    out.push({ id: "injury-recheck", time: "09:00", title: `${capitalize(injury.part)} recheck`, kind: "appointment" });
  }
  return out;
}

/* Day N of M, counting both the start day and the recheck day. */
function injuryDays(injury, dateStr) {
  if (!injury || !injury.start || !injury.until) return null;
  return { day: daysBetween(injury.start, dateStr) + 1, total: daysBetween(injury.start, injury.until) + 1 };
}

/* Ending keeps the injury (and its start) so past days still read as
   injured. One that hasn't run a full day yet (it starts today or
   later) has no history to keep, so it's removed instead (null). */
function endInjury(injury, todayStr) {
  if (injury.start >= todayStr) return null;
  return { ...injury, until: shiftDate(todayStr, -1) };
}

/* After a lift: flag pain of 4+, or a 7-day average above the 7 days
   before. `feelLog` already includes the check-in just saved. With
   `part`, only that body part's records count. */
function injuryPainFlag(feelLog, todayStr, pain, part) {
  if (pain >= 4) return true;
  const avg = (from, to) => {
    const xs = feelLog
      .filter((r) => typeof r.injuryPain === "number" && (!part || r.injuryPart === part) && r.date >= from && r.date <= to)
      .map((r) => r.injuryPain);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const thisWeek = avg(shiftDate(todayStr, -6), todayStr);
  const lastWeek = avg(shiftDate(todayStr, -13), shiftDate(todayStr, -7));
  return thisWeek !== null && lastWeek !== null && thisWeek > lastWeek;
}

/* The injury that was on that date, from one injury or a list (the
   current one first, then past ones). */
function injuryOn(injuries, dateStr) {
  const list = Array.isArray(injuries) ? injuries : [injuries];
  return list.find((i) => injuryActive(i, dateStr)) || null;
}

/* ---- The schedule from coach-loop-start (v39) ----
   Each weekday keeps its wake, meal and evening items, but games come
   from the season and lifts from the weekly check. `loop` is described
   in loop-core.js, which also has isGameDay and tipoffFor. */

const LOOP_REMOVED = ["game", "pregame-prep", "pregame-snack", "postgame", "lift", "post-lift"];
const LOOP_EVENING = ["dinner", "post-dinner", "snack-eve"];
const LOOP_CHANGES = {
  wake: { title: "I'm up" },
  weigh: { title: "Weigh in before you brush" },
  "plan-week": { title: "Weekly check", kind: "check" },
};
const LOOP_LIFT_TIMES = ["10:30", "17:15", "17:45", "17:45", "17:45", "17:15", "10:30"]; // by getDay()
const GAME_OFFSETS = { "pregame-snack": -90, "pregame-prep": -30, game: 0, postgame: 120 };

/* Like addMinutes, but stays on the same day: a post-game snack after
   midnight would sort to the top of the morning. */
function addMinutesClamped(time, mins) {
  const [h, m] = time.split(":").map(Number);
  const total = Math.min(24 * 60 - 1, Math.max(0, h * 60 + m + mins));
  return addMinutes("00:00", total);
}

function loopItems(dateStr, loop, override, injury) {
  const weekday = parseLocalDate(dateStr).getDay();
  let items = WEEK_TEMPLATE[weekday]
    .filter((item) => !LOOP_REMOVED.includes(item.id))
    .map((item) => ({ ...item, ...LOOP_CHANGES[item.id] }));
  const lifts = liftDay(LOOP_LIFT_TIMES[weekday], weekday === 1 ? "18:45" : "19:15");
  // Mon, Tue and Thu are game days in the template, so they have no dinner.
  if ([1, 2, 4].includes(weekday)) items.push(...lifts.filter((item) => LOOP_EVENING.includes(item.id)));
  if (!injury && isGameDay(loop, dateStr, override)) {
    const tip = tipoffFor(loop, dateStr, override);
    if (tip >= "17:00") items = items.filter((item) => !LOOP_EVENING.includes(item.id));
    for (const item of GAME_DAY.filter((i) => i.id in GAME_OFFSETS)) {
      items.push({
        ...item,
        time: addMinutesClamped(tip, GAME_OFFSETS[item.id]),
        ...(item.id === "game" ? { note: "Tip-off changed? Move it with Edit day." } : {}),
      });
    }
  }
  const week = (loop.weeks || {})[weekDates(dateStr)[0]];
  if (week && (week.train || []).includes(dateStr)) {
    items.push(...lifts.filter((item) => item.id === "lift" || item.id === "post-lift"));
  }
  return items;
}

/* Applies Injury mode (whichever injury was on that date) and then one day's override
   ({ removed: [id], moved: {id: time}, added: [item] }) on top of that
   weekday's template, and returns the day's items sorted by time.
   Overrides apply last, so Edit day can still move or remove a PT item
   or the recheck. With `loop`, dates from loop.start on use loopItems;
   earlier ones keep the old weekly template, so history never changes. */
function itemsForDate(dateStr, overrides, injuries, loop) {
  const o = (overrides && overrides[dateStr]) || {};
  const inLoop = Boolean(loop && loop.start && dateStr >= loop.start);
  const injury = injuryOn(injuries, dateStr);
  let base = inLoop ? loopItems(dateStr, loop, o, injury) : WEEK_TEMPLATE[parseLocalDate(dateStr).getDay()];
  if (injury) base = injuryItems(base, injury, dateStr, inLoop);
  const removed = new Set(o.removed || []);
  // The day's minimum can be moved but not removed.
  if (inLoop) for (const id of MINIMUM_IDS) removed.delete(id);
  const moved = o.moved || {};
  const items = base
    .filter((item) => !removed.has(item.id))
    .map((item) => (moved[item.id] ? { ...item, time: moved[item.id] } : { ...item }));
  for (const extra of o.added || []) {
    if (removed.has(extra.id)) continue;
    // From loop start a day has each id once, and no games while injured.
    if (inLoop && (items.some((i) => i.id === extra.id) || (injury && extra.id === "game"))) continue;
    items.push({ ...extra, time: moved[extra.id] || extra.time });
  }
  return items.sort((a, b) => a.time.localeCompare(b.time));
}

/* ---- Water checks (step D) ----
   "Water check" items are generated from the day's Wake item, not stored
   in WEEK_TEMPLATE, so the interval and end time can be edited. The
   checklist (scheduleFor) and the ping sync both read the merged list. */

const WATER_CHECK_DEFAULTS = { first: 60, every: 120, until: "20:00" };

/* Blank or junk falls back to the defaults. The interval floor also
   guarantees withWaterChecks terminates (an interval of 0 would loop). */
function waterCheckSettings(water) {
  const w = water || {};
  const every = Number(w.every);
  const m = /^(\d{2}):(\d{2})$/.exec(w.until || "");
  const untilOk = m && Number(m[1]) <= 23 && Number(m[2]) <= 59;
  return {
    first: WATER_CHECK_DEFAULTS.first,
    every: Number.isFinite(every) && every >= 30 && every <= 480 ? Math.round(every) : WATER_CHECK_DEFAULTS.every,
    until: untilOk ? w.until : WATER_CHECK_DEFAULTS.until,
  };
}

/* `items` already has the day's overrides applied (so a moved Wake moves
   the checks); `dayOverride` is that day's { removed, moved } so a
   removed or moved check stays that way. */
function withWaterChecks(items, water, goalOz, dayOverride) {
  const wake = items.find((i) => i.id === "wake");
  if (!wake) return items;
  const cfg = waterCheckSettings(water);
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  const start = toMin(wake.time);
  const end = toMin(cfg.until);
  const removed = new Set((dayOverride && dayOverride.removed) || []);
  const moved = (dayOverride && dayOverride.moved) || {};
  const out = [];
  for (let t = start + cfg.first; t <= end && t < 24 * 60; t += cfg.every) {
    const id = `water-${hhmm(t).replace(":", "")}`;
    if (removed.has(id)) continue;
    const oz = Math.max(4, Math.round((goalOz * ((t - start) / (end - start))) / 4) * 4);
    out.push({ id, time: moved[id] || hhmm(t), title: "Water check", kind: "water", note: `Aim for ~${oz} oz by now`, oz });
  }
  return [...items, ...out].sort((a, b) => a.time.localeCompare(b.time));
}

/* Which water checks logging water ticks off. Any water ticks the latest
   due, still-open check; reaching the goal ticks every open one. A
   skipped check has a check-in, so it is never overwritten. */
function waterAutoCheckIds(items, checkins, dateStr, nowMinutes, drankOz, goalOz) {
  if (!(drankOz > 0)) return [];
  const open = items.filter((i) => i.kind === "water" && !checkins[`${dateStr}|${i.id}`]);
  if (drankOz >= goalOz) return open.map((i) => i.id);
  const due = open.filter((i) => Number(i.time.slice(0, 2)) * 60 + Number(i.time.slice(3, 5)) <= nowMinutes);
  return due.length ? [due[due.length - 1].id] : [];
}

/* ---- Zyn taper ---- */

const TAPER_WEEKS = [
  { week: 1, allowance: 6, mg: 6 },
  { week: 2, allowance: 4, mg: 6 },
  { week: 3, allowance: 6, mg: 3 },
  { week: 4, allowance: 4, mg: 3 },
  { week: 5, allowance: 2, mg: 3 },
  { week: 6, allowance: 0, mg: 0 },
];

/* Next Monday on or after the given date (the taper starts on a Monday
   so each week lines up with a calendar week). */
function nextMonday(dateStr) {
  const d = parseLocalDate(dateStr);
  const offset = (8 - d.getDay()) % 7;
  d.setDate(d.getDate() + offset);
  return toDateString(d);
}

/* Returns the taper step for a date, or null before the start date.
   Everything from week 6 on is the quit phase: allowance 0. */
function taperStepFor(startStr, dateStr) {
  if (!startStr) return null;
  const day = daysBetween(startStr, dateStr);
  if (day < 0) return null;
  const index = Math.min(Math.floor(day / 7), TAPER_WEEKS.length - 1);
  return { ...TAPER_WEEKS[index], dayOfTaper: day + 1 };
}

function quitDate(startStr) {
  return shiftDate(startStr, (TAPER_WEEKS.length - 1) * 7);
}

/* Consecutive pouch-free days counted back from `todayStr`, starting
   no earlier than the quit date. Today counts if nothing's logged yet,
   since the day isn't a slip until a pouch is logged. */
function nicotineFreeStreak(startStr, pouchesByDate, todayStr) {
  if (!startStr) return 0;
  const quit = quitDate(startStr);
  let streak = 0;
  let d = todayStr;
  while (d >= quit && !(pouchesByDate[d] > 0)) {
    streak++;
    d = shiftDate(d, -1);
  }
  return streak;
}

/* One day's pouches in time order, each with the minutes since the
   pouch before it (any day, so the first one of the morning shows the
   overnight stretch; null for the first pouch ever logged). */
function pouchTimeline(logs, dateStr) {
  const pouches = logs.filter((l) => l.type === "pouch").sort((a, b) => a.at - b.at);
  const day = [];
  pouches.forEach((p, i) => {
    if (p.date !== dateStr) return;
    day.push({ id: p.id, at: p.at, gapMin: i ? Math.round((p.at - pouches[i - 1].at) / 60000) : null });
  });
  return day;
}

function lastPouchAt(logs) {
  const times = logs.filter((l) => l.type === "pouch").map((l) => l.at);
  return times.length ? Math.max(...times) : null;
}

/* 45 -> "45m", 100 -> "1h 40m", 1500 -> "1d 1h". */
function formatGap(minutes) {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return minutes % 60 ? `${h}h ${minutes % 60}m` : `${h}h`;
}

/* ---- Clock times ---- */

/* A timestamp as "8:42 AM" in local time. Built by hand because newer
   toLocaleTimeString output puts a narrow no-break space before AM. */
function clockTime(at) {
  const d = new Date(at);
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/* The clock time of `at`, but only when it falls on `dateStr`. An entry
   logged later for an earlier day, or one with no `at`, shows just its
   date rather than a misleading time. */
function timeOnDate(at, dateStr) {
  if (typeof at !== "number" || !Number.isFinite(at)) return "";
  return toDateString(new Date(at)) === dateStr ? clockTime(at) : "";
}

/* A timestamp as an <input type="time"> value, "08:42". */
function timeInputValue(at) {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/* "08:42" on `dateStr` -> a timestamp on that same local day, so editing
   a time never moves an entry to another date. null for a blank or
   invalid time; callers keep the old timestamp. */
function atOnDate(dateStr, hhmm) {
  const m = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(hhmm || "");
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const d = parseLocalDate(dateStr);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d.getTime();
}

/* ---- Check-in stats ---- */

/* An item is "due" once its time has passed. A day's score is the share
   of due items checked off as done; skips with a reason still count
   against the score, so the number stays honest. Optional items (Injury
   mode walks) never count either way, and neither do water checks. */
function dayCompletion(items, checkins, dateStr, nowMinutes) {
  const due = items.filter((item) => {
    if (item.optional || item.kind === "water") return false;
    if (nowMinutes === undefined) return true;
    const [h, m] = item.time.split(":").map(Number);
    return h * 60 + m <= nowMinutes;
  });
  const done = due.filter((item) => {
    const c = checkins[`${dateStr}|${item.id}`];
    return c && c.status === "done";
  }).length;
  return { due: due.length, done, pct: due.length ? Math.round((done / due.length) * 100) : 0 };
}

/* Consecutive past days (ending yesterday) where at least 80% of the
   day's items were done, plus today if today has already reached 80%.
   Days before the first-ever check-in don't break or extend it. */
function completionStreak(checkins, overrides, todayStr, nowMinutes, injury) {
  const STREAK_PCT = 80;
  const dates = Object.keys(checkins).map((k) => k.split("|")[0]).sort();
  if (dates.length === 0) return 0;
  const first = dates[0];
  let streak = 0;
  let d = shiftDate(todayStr, -1);
  while (d >= first) {
    if (dayCompletion(itemsForDate(d, overrides, injury), checkins, d).pct < STREAK_PCT) break;
    streak++;
    d = shiftDate(d, -1);
  }
  const today = dayCompletion(itemsForDate(todayStr, overrides, injury), checkins, todayStr, nowMinutes);
  if (today.due > 0 && today.pct >= STREAK_PCT) streak++;
  return streak;
}

/* Hours between last night's lights-out check-in and this morning's
   wake check-in, or null if either is missing. */
function sleepHours(checkins, todayStr) {
  const out = checkins[`${shiftDate(todayStr, -1)}|lights-out`];
  const up = checkins[`${todayStr}|wake`];
  if (!out || !up || out.status !== "done" || up.status !== "done") return null;
  const hours = (up.at - out.at) / 3600000;
  return hours > 0 && hours < 16 ? hours : null;
}

if (typeof module !== "undefined") {
  module.exports = {
    WEEK_TEMPLATE, TAPER_WEEKS, TRIGGER_TIPS, MISS_REASONS,
    addMinutes, shiftDate, daysBetween, itemsForDate, nextMonday, taperStepFor,
    quitDate, nicotineFreeStreak, pouchTimeline, lastPouchAt, formatGap, clockTime, timeOnDate, timeInputValue, atOnDate, dayCompletion, completionStreak, sleepHours,
    WATER_CHECK_DEFAULTS, waterCheckSettings, withWaterChecks, waterAutoCheckIds,
    INJURY_LIFT_NOTE, INJURY_LIFT_AVOID, INJURY_WALK_TITLE, PAIN_WARNING, capitalize, injuryActive, injuryDays, endInjury, injuryPainFlag, injuryOn,
  };
}
