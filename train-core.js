/* Train core (v42): the rules behind the weekly sessions. What counts as
   a session, what to suggest next, the interval timer's phases and the
   ankle check. DOM-free like coach-core.js, which it needs loaded first.

   `data` is { checkins, workouts, runs, sessions }: the checklist, the
   finished lifts, the tracked runs and everything logged in the "Train
   today" sheet (coach-sessions: { id, date, at, kind, ... }). */

const TRAIN_KINDS = ["game", "lift", "play", "conditioning", "pt"];
const TRAIN_NAMES = { game: "game", lift: "lift", play: "play", conditioning: "conditioning", pt: "PT" };
const RUN_COUNTS_SEC = 600; // a tracked run this long is conditioning

/* What he trained that day, each kind once. */
function trainedKinds(dateStr, data) {
  const done = (id) => (data.checkins[`${dateStr}|${id}`] || {}).status === "done";
  const logged = (kind) => data.sessions.some((s) => s.date === dateStr && s.kind === kind);
  const did = {
    game: () => done("game"),
    lift: () => done("lift") || data.workouts.some((w) => w.date === dateStr),
    play: () => logged("play"),
    conditioning: () => logged("conditioning")
      || data.runs.some((r) => r.date === dateStr && r.type === "run" && r.durationSeconds >= RUN_COUNTS_SEC),
    pt: () => logged("pt"),
  };
  return TRAIN_KINDS.filter((kind) => did[kind]());
}

/* The goal is 3 a week and 2 is a good week; below that, just the count. */
function weekSessions(dateStr, data) {
  const days = weekDates(dateStr)
    .map((date) => ({ date, kinds: trainedKinds(date, data) }))
    .filter((d) => d.kinds.length);
  const count = days.reduce((n, d) => n + d.kinds.length, 0);
  return { count, word: count >= 3 ? "Full week" : count === 2 ? "Good week" : "", days };
}

/* Every kind he can do that day, the suggested one first. `gameDates`
   are the week's scheduled games. One game goes with a lift and
   conditioning or play, two games with a lift. */
function suggestKinds({ dateStr, data, gameDates, injured }) {
  const today = trainedKinds(dateStr, data);
  const { days } = weekSessions(dateStr, data);
  const times = (kind) => days.filter((d) => d.kinds.includes(kind)).length;
  const offered = injured ? ["lift", "pt", "conditioning"] : ["lift", "conditioning", "play", "game"];
  // What he already did stays listed, so it can still be removed.
  const base = [...offered, ...today.filter((kind) => !offered.includes(kind))];

  const games = new Set([...gameDates, ...days.filter((d) => d.kinds.includes("game")).map((d) => d.date)]).size;
  const hard = injured ? times("conditioning") : times("conditioning") + times("play");
  const wants = [["lift", times("lift") < 1]];
  if (injured) wants.push(["pt", times("pt") < 1]);
  if (injured || games < 2) wants.push(["conditioning", hard < 1]);
  const next = wants.find(([kind, open]) => open && !today.includes(kind));

  let first = next ? next[0] : base.find((kind) => !today.includes(kind));
  if (!injured && gameDates.includes(dateStr) && !today.includes("game")) first = "game";
  const rest = base.filter((kind) => kind !== first);
  return [...(first ? [first] : []), ...rest.filter((k) => !today.includes(k)), ...rest.filter((k) => today.includes(k))];
}

/* ---- Interval timer ---- */

const MIN_ROUNDS = 8;
const MAX_ROUNDS = 10;

/* One round more for each earlier week with a full conditioning session. */
function conditioningRounds(sessions, monday) {
  const weeks = new Set(sessions
    .filter((s) => s.kind === "conditioning" && !s.short && !s.easy && !s.partial && s.date < monday)
    .map((s) => weekDates(s.date)[0]));
  return Math.min(MAX_ROUNDS, MIN_ROUNDS + weeks.size);
}

function intervalPhases(type, rounds) {
  const phase = (name, sec, kind) => ({ name, sec, kind });
  const repeat = (n, hard) => Array.from({ length: n }, () => [phase(hard, 30, "hard"), phase("Easy", 60, "easy")]).flat();
  return {
    full: () => [phase("Warm-up", 300, "warm"), ...repeat(rounds, "Hard"), phase("Cool-down", 180, "cool")],
    easy: () => [phase("Warm-up", 120, "warm"), ...repeat(5, "A bit quicker"), phase("Cool-down", 30, "cool")],
    walk: () => [phase("Brisk walk", 600, "easy")],
    cardio: () => [phase("Easy cardio", 600, "easy")],
    ball: () => [phase("Ball handling", 300, "easy"), phase("Form shooting", 300, "easy")],
  }[type]();
}

/* Where the timer is after that many seconds. It's worked out from the
   start time, so it stays right while iOS has the app frozen. `round`
   counts the hard parts started so far. */
function intervalAt(phases, elapsedSec) {
  let from = 0;
  let round = 0;
  const elapsed = Math.max(0, elapsedSec);
  for (const [index, p] of phases.entries()) {
    if (p.kind === "hard") round++;
    if (elapsed < from + p.sec) return { index, left: Math.ceil(from + p.sec - elapsed), into: elapsed - from, round, done: false };
    from += p.sec;
  }
  return { index: phases.length - 1, left: 0, into: elapsed - from, round, done: true };
}

/* ---- Ankle check ----
   coach-ankle is { from, days: { [date]: { now, morning } } }: how the
   ankle was right after that day's training and the next morning, as
   "fine", "sore" or "swollen". `from` is the day he turned the question
   back on, or null. */

const ANKLE_HARD = ["game", "play", "conditioning"];
const ANKLE_FINE_DAYS = 6;

const ankleHurtOn = (injuries, dateStr) => injuries.some((i) => isAnkle(i.part) && injuryActive(i, dateStr));

/* Six training days in a row, fine both times, and it stops asking for
   good. It starts over after an ankle injury, or when he turns it back
   on. A day with only one answer, and that one fine, is left out. */
function ankleStopped(ankle, injuries) {
  const healed = injuries.filter((i) => isAnkle(i.part)).map((i) => i.until).sort().pop() || "";
  let fine = 0;
  for (const date of Object.keys(ankle.days).sort()) {
    if (date <= healed || (ankle.from && date < ankle.from)) continue;
    const { now, morning } = ankle.days[date];
    if ([now, morning].some((a) => a && a !== "fine")) fine = 0;
    else if (now && morning) fine++;
    if (fine >= ANKLE_FINE_DAYS) return true;
  }
  return false;
}

/* The question to show now, or null. `kindsOn(date)` is what he trained
   that day, `up` whether "I'm up" is checked today. */
function ankleAsk({ todayStr, ankle, kindsOn, injuries, sessionsFrom, up }) {
  if (ankleHurtOn(injuries, todayStr) || ankleStopped(ankle, injuries)) return null;
  const hard = (date) => (!sessionsFrom || date >= sessionsFrom) && (!ankle.from || date >= ankle.from)
    && !ankleHurtOn(injuries, date) && kindsOn(date).some((kind) => ANKLE_HARD.includes(kind));
  const open = (date, when) => ((ankle.days[date] || {})[when] ? null : { date, when });
  if (hard(todayStr)) return open(todayStr, "now");
  const yesterday = shiftDate(todayStr, -1);
  return up && hard(yesterday) ? open(yesterday, "morning") : null;
}

/* What the newest answer says about the next session, for a week. */
function ankleAdvice(ankle, todayStr) {
  const last = Object.keys(ankle.days).filter((d) => d <= todayStr && (ankle.days[d].now || ankle.days[d].morning)).sort().pop();
  if (!last || last <= shiftDate(todayStr, -7)) return null;
  const answer = ankle.days[last].morning || ankle.days[last].now;
  return answer === "fine" ? null : answer;
}
