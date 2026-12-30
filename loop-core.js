/* Loop core: the rules that get Sean back into the app. Which days he
   showed up, the basketball season, and the weekly check's answers.
   Free of DOM access, like coach-core.js; needs coach-core.js and
   food-core.js loaded first.

   The `loop` object passed around is { start, season, pastSeasons,
   weeks, taper, mealsOut, special }, where taper is the Zyn steps
   (taper-core.js) and mealsOut is { from, steps, weeks, liveOn }
   (meals-core.js). A season is { start, weeks, gameDays, playoffsUntil } plus an
   optional `from`, the first date it applies; one in pastSeasons also
   has `until`, the last date it applied. playoffsUntil is null (not
   asked yet), false (no playoffs) or a date. */

const MINIMUM_IDS = ["wake", "weigh"];
const SEASON_SEED = { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null };
const DEFAULT_TIPOFF = "19:00";
const GOOD_WEEK_DAYS = 5;
const PLAYOFF_DAYS = 14; // how long after the last regular game we ask, and how long a yes runs

/* ---- Days shown up ---- */

/* Up, plus a weigh-in or any weight entry for that date. In the app
   `weightDates` is coveredDates(), so days without a scale count too. */
function isShownUp(checkins, weightDates, dateStr) {
  const done = (id) => (checkins[`${dateStr}|${id}`] || {}).status === "done";
  return done("wake") && (done("weigh") || weightDates.has(dateStr));
}

/* `best` covers the weeks before this one. `run` is the longest run of
   weeks with 5+ days; this week joins it only once it has 5. A special
   week with fewer is skipped: it neither ends a run nor adds to it. */
function shownUpStats(checkins, weightDates, todayStr, special = []) {
  const dates = new Set(Object.keys(checkins).map((k) => k.split("|")[0]));
  const byWeek = {};
  let total = 0;
  for (const d of dates) {
    if (d > todayStr || !isShownUp(checkins, weightDates, d)) continue;
    const monday = weekDates(d)[0];
    byWeek[monday] = (byWeek[monday] || 0) + 1;
    total++;
  }
  const thisMonday = weekDates(todayStr)[0];
  let best = 0;
  let run = 0;
  let current = 0;
  let previous = null;
  const weekBefore = (monday) => {
    let m = shiftDate(monday, -7);
    while (weekIsSpecial(special, m) && !(byWeek[m] >= GOOD_WEEK_DAYS)) m = shiftDate(m, -7);
    return m;
  };
  for (const monday of Object.keys(byWeek).sort()) {
    if (monday !== thisMonday) best = Math.max(best, byWeek[monday]);
    if (byWeek[monday] >= GOOD_WEEK_DAYS) {
      current = previous === weekBefore(monday) ? current + 1 : 1;
      previous = monday;
      run = Math.max(run, current);
    }
  }
  return { total, thisWeek: byWeek[thisMonday] || 0, best, run };
}

/* When he last opened the app, and whether today gets the welcome line
   (3+ days since then). `lastActive` is the latest date with anything
   logged, used the first time v39 runs. */
function visit(prev, todayStr, lastActive) {
  if (prev && prev.welcome === todayStr) return { last: todayStr, welcome: todayStr };
  const since = prev ? prev.last : lastActive;
  return { last: todayStr, welcome: since && daysBetween(since, todayStr) >= 3 ? todayStr : null };
}

/* ---- The season ---- */

/* The Sunday of the regular season's last week. */
function regularSeasonEnd(season) {
  return shiftDate(weekDates(season.start)[0], season.weeks * 7 - 1);
}

function lastRegularGame(season) {
  const end = regularSeasonEnd(season);
  for (let d = end; d >= season.start; d = shiftDate(d, -1)) {
    if (season.gameDays.includes(parseLocalDate(d).getDay())) return d;
  }
  return end;
}

function seasonState(season, todayStr) {
  const last = lastRegularGame(season);
  if (todayStr <= last) return "regular";
  if (season.playoffsUntil === null) return todayStr <= shiftDate(last, PLAYOFF_DAYS) ? "ask-playoffs" : "over";
  return season.playoffsUntil && todayStr <= season.playoffsUntil ? "playoffs" : "over";
}

/* The season (current first, then past ones) whose dates include this one. */
function seasonOn(loop, dateStr) {
  return [loop.season, ...(loop.pastSeasons || [])].find((s) => {
    if (!s || dateStr < s.start || (s.from && dateStr < s.from) || (s.until && dateStr > s.until)) return false;
    return dateStr <= regularSeasonEnd(s) || Boolean(s.playoffsUntil && dateStr <= s.playoffsUntil);
  }) || null;
}

function isSeasonDate(loop, dateStr) {
  return seasonOn(loop, dateStr) !== null;
}

function weekAnswers(weeks, monday) {
  return { games: {}, tipoffs: {}, train: [], confirmed: {}, ...((weeks || {})[monday] || {}) };
}

function addedGame(override) {
  return ((override && override.added) || []).find((i) => i.id === "game");
}

function isGameDay(loop, dateStr, override) {
  if (((override && override.removed) || []).includes("game")) return false;
  if (addedGame(override)) return true;
  const answer = weekAnswers(loop.weeks, weekDates(dateStr)[0]).games[dateStr];
  if (answer !== undefined) return answer;
  const season = seasonOn(loop, dateStr);
  return Boolean(season && season.gameDays.includes(parseLocalDate(dateStr).getDay()));
}

/* That date's own tip-off, else the last one set before it, else 7 PM. */
function tipoffFor(loop, dateStr, override) {
  const moved = override && override.moved && override.moved.game;
  if (moved) return moved;
  const added = addedGame(override);
  if (added) return added.time;
  const set = {};
  for (const week of Object.values(loop.weeks || {})) Object.assign(set, week.tipoffs);
  // A time set with Edit day was the one used, so it carries on too.
  for (const [date, o] of Object.entries(loop.overrides || {})) {
    if (date < loop.start || (o.removed || []).includes("game")) continue;
    const time = (o.moved && o.moved.game) || (addedGame(o) || {}).time;
    if (time) set[date] = time;
  }
  const latest = Object.keys(set).filter((d) => d <= dateStr).sort().pop();
  return latest ? set[latest] : DEFAULT_TIPOFF;
}

/* A season change applies from today; the old one is kept for the days
   it already covered. */
function replaceSeason(season, pastSeasons, next, todayStr) {
  const past = pastSeasons || [];
  const started = Boolean(season) && (season.from || season.start) < todayStr;
  return {
    season: started || next.start < todayStr ? { ...next, from: todayStr } : { ...next },
    pastSeasons: started ? [{ ...season, until: shiftDate(todayStr, -1) }, ...past] : past,
  };
}

/* ---- Special weeks ---- */

/* `list` is [{ start, end, reason, noScale }]: a holiday or a trip. Any
   week with a special day in it is skipped when weeks are compared. */
function specialOn(list, dateStr) {
  return (list || []).find((s) => s.start <= dateStr && dateStr <= s.end) || null;
}

function weekIsSpecial(list, monday) {
  return (list || []).some((s) => s.start <= shiftDate(monday, 6) && s.end >= monday);
}

const SPECIAL_MAX_DAYS = 60;

/* Adds one, or changes `replacing`. They never overlap, so each start
   date is its own. */
function saveSpecial(list, next, replacing) {
  const others = list.filter((s) => !replacing || s.start !== replacing.start);
  if (!next.start || !next.end) return { error: "Pick a first and a last day." };
  if (next.end < next.start) return { error: "The last day comes before the first." };
  if (daysBetween(next.start, next.end) >= SPECIAL_MAX_DAYS) return { error: `${SPECIAL_MAX_DAYS} days at most.` };
  if (others.some((s) => s.start <= next.end && next.start <= s.end)) return { error: "Those dates overlap one you already have." };
  return { list: [...others, next].sort((a, b) => a.start.localeCompare(b.start)) };
}

/* Yesterday becomes its last day; one that hasn't had a full day yet goes. */
function endSpecial(list, special, todayStr) {
  if (special.start >= todayStr) return list.filter((s) => s.start !== special.start);
  return list.map((s) => (s.start === special.start ? { ...s, end: [s.end, shiftDate(todayStr, -1)].sort()[0] } : s));
}

/* ---- The weekly check ---- */

/* The sheet's rows, each with a default. A row he answered stays while
   it still applies, so answering "Made the playoffs?" doesn't make the
   row vanish under his thumb. */
function weeklyCheckRows(loop, monday, todayStr) {
  const week = weekAnswers(loop.weeks, monday);
  const row = (key, type, value, date) => ({ key, type, ...(date ? { date } : {}), value, confirmed: Boolean(week.confirmed[key]) });
  const rows = [];
  if (loop.special) rows.push(row("special", "special", loop.special.find((s) => weekIsSpecial([s], monday)) || null));
  const thursday = shiftDate(monday, 3);
  const season = seasonOn(loop, thursday);
  if (season && !season.gameDays.includes(4)) rows.push(row("thursday", "thursday", isGameDay(loop, thursday), thursday));
  for (const d of weekDates(monday)) {
    if (isGameDay(loop, d)) rows.push(row(`tipoff:${d}`, "tipoff", tipoffFor(loop, d), d));
  }
  rows.push(row("train", "train", week.train));
  // The number holds through a special week, so there's nothing to ask.
  const zyn = weekIsSpecial(loop.special, monday) ? null : taperChoice(loop.taper, monday);
  if (zyn) rows.push({ ...row("zyn", "zyn", zyn.value, monday), options: zyn.options, current: zyn.current });
  if (loop.mealsOut) rows.push(...mealsRows(loop, monday, week, row));
  const state = seasonState(loop.season, todayStr);
  if (state === "ask-playoffs" || (state !== "regular" && week.confirmed.playoffs)) {
    rows.push(row("playoffs", "playoffs", Boolean(loop.season.playoffsUntil)));
  }
  if (state === "over") rows.push(row("next-season", "next-season", null));
  return rows;
}

/* Meals out: is last week's count right, and after two good weeks, a
   lower target. The count is kept with the week it's about, not here. */
function mealsRows(loop, monday, week, row) {
  const { from, steps, weeks, liveOn } = loop.mealsOut;
  const rows = [];
  const last = shiftDate(monday, -7);
  if (shiftDate(monday, -1) >= from && !weekIsSpecial(loop.special, last)) {
    const live = liveOn(last);
    rows.push({ ...row("meals-out", "meals-out", mealsWeekCount(weeks[last], live)), confirmed: Boolean(weeks[last]), week: last, live });
  }
  if (week.confirmed["meals-target"] || mealsOffer({ steps, weeks, liveOn, special: loop.special, monday })) {
    const picked = steps.find((s) => s.from === monday);
    rows.push({ ...row("meals-target", "meals-target", picked ? picked.target : null), current: mealsTargetOn(steps, shiftDate(monday, -1)) });
  }
  return rows;
}

/* Saves one row's answer: patch is any of { games, tipoffs, train }. */
function setWeekAnswer(weeks, monday, patch, key, at) {
  const week = weekAnswers(weeks, monday);
  return {
    ...weeks,
    [monday]: {
      games: { ...week.games, ...patch.games },
      tipoffs: { ...week.tipoffs, ...patch.tipoffs },
      train: patch.train || week.train,
      confirmed: { ...week.confirmed, [key]: at },
    },
  };
}

/* ---- Growing the minimum ---- */

const GROWTH_CHOICES = [["breakfast", "Morning shake"], ["lunch", "Log lunch"], ["water-first", "First water check"], ["close-food-log", "Close the food log"]];
const GROWTH_WINDOW = 14; // full days looked at, and the least time between two offers

/* The checklist item a choice means that day. Water checks get their ids
   from the clock, so the first one is found by time. */
function growthItemId(id, items) {
  const found = id === "water-first"
    ? items.filter((i) => i.kind === "water").sort((a, b) => a.time.localeCompare(b.time))[0]
    : items.find((i) => i.id === id);
  return found ? found.id : null;
}

/* What Today asks, if anything: take the newest one off when it isn't
   sticking, else add one when showing up is. Special days are left out:
   it looks at the last 14 that weren't, all since the last time it asked,
   and never asks on one. */
function growthOffer({ growth, loopStart, todayStr, shown, done, special = () => false }) {
  if (special(todayStr)) return null;
  const days = [];
  for (let d = shiftDate(todayStr, -1); days.length < GROWTH_WINDOW; d = shiftDate(d, -1)) {
    if (d < loopStart) return null;
    if (!special(d)) days.push(d);
  }
  if (growth.lastOffer && days.at(-1) < growth.lastOffer) return null;
  const shownUp = days.filter(shown).length;
  const newest = growth.items[growth.items.length - 1];
  if (newest && (shownUp < 8 || days.filter((d) => done(d, newest.id)).length < GROWTH_WINDOW / 2)) {
    return { type: "remove", id: newest.id };
  }
  const choices = GROWTH_CHOICES.map(([id]) => id).filter((id) => !growth.items.some((i) => i.id === id));
  return shownUp >= 10 && choices.length ? { type: "add", shownUp, choices } : null;
}

/* ---- Pings ---- */

const PING_GROUPS = [["meals", "Meals"], ["water", "Water checks"], ["habits", "Habits"], ["sleep", "Sleep"]];
const ONE_PING = 1; // minutes the server keeps a ping open; repeats go out every 15
const ONE_REPEAT = 20;
const ONE_PING_IDS = ["game", "pregame-prep"];
const DAILY_PING_DAYS = 7;
const AWAY_PING_DAYS = [10, 14, 21, 28];
const COMEBACK_TIME = "19:00";

/* "core" always pings; the other groups each have a switch. `growthIds`
   here are that day's item ids. */
function pingGroup(item, growthIds) {
  if (item.id === "wake" || growthIds.includes(item.id)) return "core";
  if (item.kind === "meal" || item.kind === "food") return "meals";
  if (item.kind === "water") return "water";
  if (item.kind === "habit" || item.id === "waist") return "habits";
  if (item.kind === "sleep") return "sleep";
  return "core";
}

/* What to queue, as if he doesn't open the app again after `from`: a
   week of daily pings, then one gentle one on a few later days, then
   nothing. Opening the app rebuilds the queue from that day. `growthIds`
   are choice ids ("water-first"), matched to items day by day. Special
   days have no food pings, and none for the scale when he's without it. */
function pingPlan({ from, itemsFor, checkins, weightDates, groups, growthIds, special = [] }) {
  const plan = [];
  const wakeOf = (items) => (items.find((i) => i.id === "wake") || { time: "08:00" }).time;
  const comeback = (day, time, title, body) =>
    plan.push({ day, item_id: "comeback", title, body, time, windowMin: ONE_PING, status: "pending" });

  for (let n = 0; n <= DAILY_PING_DAYS; n++) {
    const day = shiftDate(from, n);
    const items = itemsFor(day);
    const wake = wakeOf(items);
    const away = specialOn(special, day);
    const grown = growthIds.map((id) => growthItemId(id, items));
    for (const item of items) {
      const group = pingGroup(item, grown);
      if (group !== "core" && !groups[group]) continue;
      if (away && (item.kind === "meal" || item.kind === "food" || (away.noScale && item.id === "weigh"))) continue;
      let time = item.time;
      if (item.id === "wake") time = addMinutesClamped(wake, 10);
      // Moved later with Edit day, the weigh-in pings at its own time.
      if (item.id === "weigh") time = [addMinutesClamped(wake, 35), item.time].sort().pop();
      const once = item.kind === "water" || item.optional || ONE_PING_IDS.includes(item.id);
      const checkin = checkins[`${day}|${item.id}`];
      plan.push({
        day,
        item_id: item.id,
        title: item.title,
        body: (item.trigger ? TRIGGER_TIPS[item.trigger] : item.note) || null,
        time,
        windowMin: once ? ONE_PING : ONE_REPEAT,
        status: checkin ? checkin.status : "pending",
      });
    }
    // Skipping the weigh-in (no scale) also stops the evening nudge.
    const skipped = (checkins[`${day}|weigh`] || {}).status === "skipped";
    const shown = (d) => isShownUp(checkins, weightDates, d);
    if (!skipped && !shown(day) && !shown(shiftDate(day, -1))) {
      if (away && away.noScale) comeback(day, COMEBACK_TIME, "One tap and today counts.", "“I'm up”. That's all.");
      else comeback(day, COMEBACK_TIME, "Two taps and today counts.", "“I'm up” and a weigh-in. That's all.");
    }
  }
  for (const n of AWAY_PING_DAYS) {
    const day = shiftDate(from, n);
    comeback(day, addMinutesClamped(wakeOf(itemsFor(day)), 10), "No catching up needed. Just today.", null);
  }
  return plan;
}
