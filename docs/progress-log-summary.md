# Progress Log (Summary)

A readable rollup of [progress-log-detailed.md](progress-log-detailed.md).
This is the archive: chats don't read it at startup (they read
[current-state.md](current-state.md)). Open it only when a task needs
the history, and jump to the dated entry you need. Go to the detailed
log for exact timestamps and per-commit elapsed time.

## 2026-08-27 — Built the app
Weight Tracker PWA built from scratch: log a weight entry with a date,
see history, see a trend line. Plain HTML/CSS/JS, no framework, data
in `localStorage`, installable on iPhone via Safari "Add to Home
Screen." Most of the session went into an iOS-specific bug: the
native date input kept overflowing its card no matter what CSS was
tried, eventually fixed by hiding the real input and showing a styled
div on top of it. Also switched the service worker to network-first
fetching so future edits don't need two relaunches to show up.

## 2026-09-09 — Redesign + Runs tab
Restyled the whole app with a Liquid-Glass-inspired look, then flipped
it to a light theme with a black accent (Nike-style). Added a second
tab, Runs: a live start/stop timer, tagged Run or Walk, with GPS-based
distance tracking and a real OpenStreetMap-based route map.

## 2026-09-13 — Bottom nav, rebrand to "Weight & Save"
Fixed a real bug where the route-map popup was rendering permanently
instead of only when opened (a CSS display:flex rule was silently
overriding the hidden attribute). Moved the tab switcher to a fixed
bottom nav bar. Renamed the app to "Weight & Save," added a literal
scale icon, a running-figure icon, and a custom hourglass app icon.

## 2026-10-06 — Progress photos, a real date bug, icon iteration
Added a Progress Photos section to the Weight tab (dated photos,
resized/compressed client-side, stored in IndexedDB, viewed in a
full-screen gallery). While wiring up the date field, found and fixed
a genuine bug affecting every date field in the app: the "default to
today" logic used `valueAsDate`, which interprets its value in UTC —
for anyone west of UTC, that could silently show tomorrow's date
during evening hours. Spent the rest of the session iterating on the
Runs tab icon (three full redesigns) based on screenshots, converging
on a dynamic sprinting-figure silhouette.

## 2026-10-06 (cont.) — Progress log + workflow setup
Set up this logging system itself: a detailed log (timestamped,
per-commit, with elapsed time) and this summary log, plus a
`CLAUDE.md` describing the workflow so it survives a context
clear/compact — any fresh session working in this repo reads the logs
first instead of needing the old conversation. Also established: get
explicit approval before every commit and push to this repo, going
forward (no more autocommitting).

## 2026-10-11 — Turning it into a personal coach (Phase 1, local)
After a long one-question-at-a-time interview (goals, schedule,
nicotine, food, training, basketball role), planned a phased rebuild
of the app into an accountability coach: daily schedule + pings + Zyn
taper first, then food tracking, then a basketball-focused training
program with an AI coach (Claude, $5/month hard cap), then weekly
insights. Shipped the local part of Phase 1: a **Today** tab (daily
checklist from a real weekly template, skip/miss reasons, per-day
edits, weigh-in that writes to the weight log, streak and sleep) and a
**Habits** tab (6-week Zyn taper, pouch counter, craving log with
trigger tips, progress stats). Schedule/taper logic sits in a
DOM-free `coach-core.js` so a server-side ping job can reuse it.
Tested in headless Edge (49 logic checks + a full UI click-through).
Push reminders are next and need a Supabase project.

Same session: added a project skill, `.claude/skills/phone-preview/`,
that serves the app, loads every tab in headless Edge at true iPhone
width (via a 390px iframe — headless Edge won't size a window below
~500px), reports JS errors, and screenshots each tab in one command.
Its first run caught an empty Progress card on the Habits tab before
a taper is started; that card and the "Change start date" link are
now hidden until a start date exists.

## 2026-10-12 — Push reminders go live (Phase 1 complete)
Sean set up a free Supabase project, and the app now sends real iPhone
push notifications. Every checklist item pings at its time and
repeats every 15 minutes for up to an hour (the point it shows as
Missed) until it's checked off or skipped, with nothing after 10:45
PM. The app stays the source of truth: whenever the checklist
changes, it writes the next 7 days of items and their status to
Supabase, and a `send-pings` Edge Function, run by `pg_cron` every
minute, sends whatever is due. Several items due in the same minute
are combined into one notification. Sign-in is anonymous (one hidden
account per installed app), because magic links on iOS open in Safari
instead of the installed app. RLS keeps the rows private. The schema,
function, and cron job live in `supabase/`; secrets are held only in
Supabase (Vault and function secrets) and the Supabase CLI is
installed at `~/bin/supabase.exe` for redeploys. Also fixed a
recurring CSS bug for good: a global `[hidden] { display: none
!important }`, after finding that the previous session's "hide Change
start date" fix had been silently overridden by `.link-btn`'s
`display: block`.

Confirmed on Sean's iPhone the same day: turning reminders on and
sending a test ping delivered a real notification to the installed
app.

## 2026-10-13 — Food tab (Phase 2a)
Planned Phase 2 through a detailed Q&A (goal, logging effort, which
numbers matter, where Sean actually eats, exact shake/meal-prep
recipes, weekend drinking) and split it in two: 2a ships now, barcode
scanning and food search come in 2b. The Q&A surfaced the key fact
the tab is built to test: planned meals only add up to about 1,900
kcal on a lift day against roughly 3,050 maintenance, so either
off-plan eating fills a 1,000+ kcal gap or Sean under-eats on
weekdays. Meal items on Today now log their planned meal in one tap
(which also stops their pings), and a new 9:30 PM "Close food log"
item marks the day as fully logged. The new **Food** tab tracks
calories against a weekly budget that banks extra for Saturday and
Sunday, scores protein, fiber, added sugar, sodium and alcohol, and
offers quick add, S/M/L takeout estimates, chain items and one-tap
drinks. The first 14 days are "Discovery" (measure, don't judge).
After that, a weekly check-in estimates real maintenance from
fully-logged days plus the weight trend and proposes a capped change
for Sean to accept or keep. The math is in a DOM-free `food-core.js`.
The repo now has a `tests/` folder (`python tests/run.py`, 124 checks,
including the old schedule tests rescued from a scratchpad). The
approved design spec is in `docs/superpowers/specs/`.

Same session: extended the `phone-preview` skill with `--interact`
click-through scripts (committed in `tests/ui/`), then acted on Sean's
ask that every time he's supposed to eat he gets a reminder he can log
from. Added weekday mid-morning and afternoon snacks, a lift-day
evening snack, and a Sunday afternoon snack. Tapping a meal or snack
reminder now opens the app straight into that item's log panel. The
food picker opens on a search box that ranks foods Sean has logged
before ahead of saved meals, foods, chains, and takeout. Online search
(USDA FoodData Central, via a Supabase function so the API key stays
secret) is next, waiting on Sean's free api.data.gov key. Open Food
Facts was checked and ruled out for now: its search API doesn't allow
browser requests (no CORS) and many entries lack serving sizes.

Online search followed the same night: Sean got a free api.data.gov
key, which lives only as a Supabase secret behind a new `food-search`
Edge Function (the repo is public). "Search online" in the food picker
queries USDA FoodData Central: generic foods and branded products are
searched separately, because mixed together brand searches drowned in
generic results. Picked results log with label per-serving numbers and
are saved to My foods. The gateway's `verify_jwt` turned out to let the
public publishable key through, so the function checks for a real
session itself.

Then snack ideas: every snack item's panel lists 2–3 alternatives with
exact portions ("1 slice whole-wheat bread · 2 tbsp peanut butter · 1
banana · 377 kcal · 12 g P"), chosen by the kind of day the schedule
says it is (game, lift, rest) with a one-line fueling tip. The 15 new
foods behind them come from USDA entries looked up with Sean's key.
Portion text is generated from each idea's servings, so editing an
idea under Targets keeps it accurate. Then, at Sean's request, a
quick "how did it go?" check-in that opens when a game or lift is
checked off (energy, stomach, legs, shooting / weights moved, note).
Each one is saved with what he ate in the 4 hours before, and a "Fuel
vs feel" card on the Food tab lines foods up against how the sessions
went once there are 3+ check-ins: the data for adjusting snacks (and
later for the AI coach).

## 2026-10-14 — Mostly natural: ultra-processed tracking
After Sean said he wants food as natural as possible (processed food
reduced, not banned), every food is now tagged
Whole / Processed / Ultra (NOVA-style) and Health signals show the
ultra-processed share of the day's calories against a 20% target.
Online results are tagged from their USDA ingredient lists (additives
like isolates, corn syrup, sweeteners, gums, or a long list = ultra).
The whey shake counts as processed on the assumption of a cleaner
powder, with a one-tap option to count it as ultra. Snack ideas were
swapped to whole-food versions (dates + banana, almonds + raisins,
eggs + apple, milk + banana, natural PB on simple bread), and a test
keeps ultra-processed foods out of them.

Later the same night, a batch of quick fixes. Water tracking landed on
the Today tab: one-tap +8 / +20 / +40 oz buttons (sized for Sean's
40 oz tumbler) against a goal of half his bodyweight in ounces, plus 20
oz on lift days and 32 on game days, all editable under Targets. The
Habits tab got a "Today's pouches" card: when each pouch happened, the
gap since the one before it (the first of the day counts from last
night's), a live "last pouch X ago" line, and a remove button per
entry. Oikos Pro was corrected to the vanilla label Sean actually buys
(¾ cup, 160 kcal, 23 g protein), and because vanilla contains stevia
and flavors it now counts as ultra-processed. Sean chose to keep it in
his plans anyway. A new seed `rev` field lets a corrected label reach
installed copies, since stored values normally win. The food search
sheet now sits above the iPhone keyboard instead of behind it; that
fix couldn't be tested headless and needs an on-phone check. Also
deleted four leftover anonymous test users in Supabase Auth.

Then Sean's usual Chipotle order became a one-tap saved meal, "My
Chipotle order": a pollo asado bowl (white rice, fajitas, sour cream,
cheese, lettuce, green and corn salsa) plus chili lime chips and queso,
about 1,520 kcal and 65 g protein. The numbers come from Chipotle's
official US per-ingredient chart. Pollo asado and the chips are 2026
limited-time items without published macros, so they are estimates.
Chipotle bowls now count as processed (cooked in-store from simple
ingredients), while the burrito stays ultra for its commercial tortilla.

Last, the start of a full redesign. Sean wanted the app to look and
work like modern food, weight and habit trackers while keeping the
Liquid Glass look, and answered a one-at-a-time Q&A. The approach mixes
what research supports: logging often matters most, so logging is made
fast; progress toward goals is shown as rings; weight trends will be
smoothed. Step 1 shipped: a new design with white cards on a gray page
(black in dark mode, following the iPhone setting), one color per area,
and glass on the floating chrome. The five tabs became four in a
floating glass bar (Today, Food, Progress, Train), with Weight and
Habits under Progress and Runs under Train, plus a separate + button
that logs anything from any tab (one-tap water and pouches, food,
weigh-in, craving, start a run, progress photo) and suggests the most
likely log right now. Today opens on four rings (calories, protein,
water, pouches) that open detail drawers when tapped. Quick logs show
an Undo toast, and closing the protein or water ring plays a small
celebration once a day. Next: Food, then Progress (charts, badges,
streak freeze for the taper), then Train, each checked on Sean's phone
in turn. Sean also asked for full gamification (streaks, badges,
milestones), which comes with Progress.

## 2026-10-15 / 10-21 — Feedback batch 1 planned; data loss explained
After a day of using the redesign, Sean sent feedback: log several
foods at once, swipe sheets closed, split the food log into
Breakfast/Lunch/Dinner/Snacks, timestamps on everything, more
restaurant foods (Chick-fil-A large fries were missing), bring back
Zyn savings (widened to general savings: Zyn, alcohol, eating out,
energy drinks, with Sean's real baselines), and water reminders. He
also reported that all his data kept disappearing. The cause: updates
often didn't show up on reopen (GitHub Pages' 10-minute file cache,
no reload when a new version installs, and iOS resuming rather than
relaunching the app), so he deleted and re-added the home-screen icon,
and iOS deletes an installed web app's storage along with its icon.
The lost data isn't recoverable. The approved spec
(`docs/superpowers/specs/2026-10-15-feedback-batch-1-design.md`) puts
the fix first: updates that always arrive, plus automatic cloud backup
with a restore code and a file export. On 10-21 Sean's sprained ankle
turned out to be an avulsion fracture (brace 6 weeks, no basketball,
lifting allowed, recheck Dec 7), so an Injury mode was added as step
0.5: games and runs paused, an ankle-safe leg day, and an ankle pain
question after lifts. Restaurant data will come from testing two free
databases (FatSecret Basic, Spoonacular Free) once Sean has keys.
Nothing is built yet; the implementation plan is next.

## 2026-10-23 / 10-24 — Step 0 built: updates that arrive, and backup
Built step 0 of feedback batch 1 on a branch (batch1-step0), one task at a
time with a review after each and a full review at the end. Updates should
now show up without reinstalling: the service worker checks with the server
for every file instead of trusting GitHub Pages' 10-minute cache, the app
checks for a new version on launch and whenever it comes back to the
foreground, and it reloads itself once, never in the middle of a run. The
version number (v31) shows in a new "Backup & updates" card on Today. That
card turns on automatic cloud backup: the app makes a restore code (like
WS-7K3M-Q9TP-2XHD) for Sean to save in Notes, and uploads his data about 30
seconds after changes, at most once a minute, and when the app goes to the
background. A fresh install offers "Restore from backup" at the top of
Today. Progress photos are too big for the cloud copy, so "Export backup"
saves a file (with photos) to Files, and "Import backup" reads it back. The
final review caught one serious flow: after restoring by code, importing an
older file just for its photos would have overwritten newer logs and the
cloud copy. Import now offers "add the photos, keep this phone's logs"
first. It also stopped a stale copy (like a Safari test) from uploading
just by being opened, and the server now keeps the previous backup too.
The Supabase migration isn't applied and nothing is pushed yet; both wait
for Sean's OK, then his phone check.

## 2026-10-24 — Step 0.5 built: Injury mode for the ankle

Step 0 went out as v31 and passed Sean's phone check (backup code, export,
import cancel). Step 0.5 then turned the coach into an injury-aware one for
his ankle avulsion fracture (brace, no basketball, recheck Dec 7). While
Injury mode is on, the schedule drops the League game and pre-game prep,
keeps the two game-day snacks as "Late-afternoon snack" and "Evening
snack", swaps the lift note for an ankle-safe leg plan, and turns the
after-meal walks into optional "Easy walk in brace — skip if sore" items
that never count as missed and ping only once. The game-day water bonus
goes away with the games. Today shows a "🩹 Ankle · day N of 48 · recheck
Dec 7" chip that opens an Injury card (dates, note, daily PT exercises, end
now, start a new one), and Train shows "Runs paused" above a dimmed Start.
On Dec 7 the recheck item asks "Cleared?": Yes ends Injury mode, Not yet
picks a new date. Lift check-ins add "Ankle pain (0–10)" and warn to back
off at 4+ or when the week's average is rising. Every part of the app now
reads the day's plan through one helper, so Today, food, water and push
pings always agree. The final review's main catch: one stray tap or a
missed recheck day would end Injury mode and lose the PT list, so End now
asks first and a recently ended injury pre-fills when started again.
Shipped as v32 (main 50175e4) and passed Sean's phone check.

## 2026-10-24 — Step A built: swipe to close, timestamps, Chick-fil-A

All three sheets (the + sheet, the food picker and the skip-reason sheet)
now close with a downward swipe: from the handle or header any time, or
from the list once it's scrolled to the top. The sheet follows the finger,
the + sheet's backdrop fades with it, and it closes past a third of its
height or on a flick, otherwise it springs back. A drag that starts on a
button never presses it, and sliders and text fields keep their own drags.
Every log now shows when it happened ("8:42 AM"): food entries (and the
time can be edited without ever moving the entry to another day), a new
list of today's water in the water drawer, pouches, a new list of today's
cravings on Habits, weigh-ins and runs. New weigh-ins and runs store their
time; older ones show just the date. The food library gained 29
Chick-fil-A items copied from the official nutrition page (fries, the
sandwiches, Cool Wrap, mac & cheese, fruit cup, hash browns, Chick-n-Minis,
the six sauces, lemonade and sweet tea), so they count as exact. The five
older ones were corrected the same way, and a processing tag Sean picks
himself now survives corrections like this. A search for "chick" no longer
pushes the takeout presets out of the results. The final review led to
three fixes in the swipe code; one iPhone-only question (an upward swipe
at the top of a list) is on the phone check. Shipped as v33 (main 87125a9).

On Sean's iPhone every swipe sprang back. Synthetic tests and desktop
browsers couldn't show why, so a small on-device event log (a private test
page) captured what Safari actually sends: it captures a touch to the
element under the finger, and moving that capture to the sheet fires a
"capture lost" event that one of the review fixes treated as a cancel. Only
the sheet itself losing capture ends a drag now, pinned by a test that
replays Safari's sequence. Sean confirmed the fix on the test page; it
shipped as v34 and passed his full step A phone check.

## 2026-10-25 — Step B built: log a whole meal at once, meal sections

Picking a food in the food sheet no longer logs it straight away. It goes
into a tray docked at the bottom of the sheet, which shows the count,
calories and protein. Each row has − and + in half servings (never below
½) and a remove button, plus meal chips and an "Ate at" time that follows
the clock until Sean changes it. One "Log N items" writes everything as one
meal group, the toast reads "Logged 3 items · 950 kcal", and Undo removes
the whole group and puts a checklist item back exactly as it was (a skipped
lunch stays skipped). Picking the same food twice, from any tab, raises its
servings instead of adding a row. Closing or swiping the sheet keeps the
tray, and each Today meal item has its own. The Food tab's log is now four
sections, Breakfast, Lunch, Dinner and Snacks, each with subtotals and its
own + Add, and tapping an entry lets Sean move it to another meal. Older
entries are placed by their checklist item or the time they were eaten,
and food eaten between midnight and 4 AM counts as a snack (Sean's call).
The step also cleaned up leftovers from earlier steps. Sheets now move with
a property that leaves their slide-up animation alone, so the animation no
longer goes missing after a spring-back. A restore that fails badly keeps
backup paused even after the app is reopened, so half-written data can't
overwrite the cloud copy. The final review led to three fixes around "Ate
at": it catches up when Sean comes back to the app, it stays visible while
the iPhone's time wheel is open, and it saves edits that iOS reports only
as a "change". Built on branch batch1-stepB as v35, not pushed yet.

## 2026-10-25 / 10-27 — Step T built: training basics (4-day Upper/Lower, workout mode, rest timer)

Lifting is Sean's only training until the ankle recheck, so the app now
runs it. Monday gets an Upper A lift at 6:30 PM while Injury mode is on,
next to Lower A on Wednesday, Upper B on Friday and Lower B on Saturday,
all with ankle-safe lower days. "Start workout" on the Today lift item (or
the new Lifts card on Train) opens a full-screen workout. Each exercise
shows last time's numbers and a suggestion (+5 lb when every set hit the
top of the range, −10% after two tough sessions, otherwise beat the reps),
with weight and reps pre-filled. Tapping ✓ logs a set and starts a rest
timer with −15 s, +15 s and Skip, which beeps when it ends. Exercises can
be swapped or skipped, the workout can be minimized to a bar on Today, and
it saves after every keystroke, so a reload or update brings it back
intact. Stop → Finish saves the session, checks off the lift on the day
it started and opens "How did it go?". The Lifts card shows the next lift
and the last 5 workouts, and Edit plan changes sets, reps, rest, order and
default swaps. Injury mode also got its leftovers fixed: past injuries keep
their own days, an upcoming injury can be cancelled, ending one on its
start day removes it, and the pain trend no longer mixes body parts. The
final review led to three fixes: Skip is gone once a set is logged (it
used to hide them), each lift day judges suggestions by its own sessions
first (Lower A and B use different rep ranges), and the beep recovers
after iOS interrupts audio. A make-up workout (say Monday's done on
Tuesday from the Train tab) now adds a Lift item to that day, checks it
off and asks "How did it go?", so the ankle check-in isn't skipped.
Built on branch batch1-stepT as v36, not pushed yet.

## 2026-11-01 — Step C built: savings in dollars, energy drinks → coffee (v37)

The app now shows what quitting Zyn and cutting back is worth against Sean's
old habits, and it tells the truth: going over a baseline shows as a loss
(−$X), never hidden. Zyn counts every day since the taper started (8 pouches
a day, $5.50 a can). Drinks, meals out and energy drinks count only days Sean
closed the food log, so a forgotten day isn't counted as spending nothing.
Today has a "💵 $X saved this month" chip that opens a drawer with this week,
this month and all time, four lines and the figures behind each. Progress has
a new Savings view with 8 weeks of bars per line and a settings card for the
baselines and prices. Habits now leads with its stats card, and its Saved tile
reads the same Zyn math. A meal out is a chain item, a takeout preset or a
saved meal with a chain item in it. The tray and the entry panel have a "Paid
$" field for the real price (blank uses $13.50), kept per meal group and
removed again by Undo. Energy drinks → coffee: C4 (5 kcal, from the can label),
a homemade caramel iced latte ($1) and a Dunkin' medium caramel iced latte
($5, 340 kcal from their nutrition guide) are new foods, the + sheet has
Energy drink and Coffee one-tap tiles, and Habits has a card with this week's
counts, an energy-free streak and 7 days. A habit drink's nutrition can be
fixed from its entry. The step also fixed "Ate at" typed before midnight and
logged after it, which now lands on yesterday. The final review led to three
fixes: the energy line and streak start on the first v37 day, since energy
drinks couldn't be logged before; a typed receipt total no longer charges a
Dunkin' latte twice; and a blank coffee price restores its default. One bug
caught along the way: a new function name in savings.js silently replaced a
food.js one and emptied the food sheet's tabs; the UI test caught it. Built on
branch batch1-stepC as v37, not pushed yet.

## 2026-11-01 — Step D built: water reminders (v38)

Today now has a "Water check" item an hour after Sean wakes and every two
hours after that, the last by 8 PM (a 6:40 wake gives 7:40, 9:40 … 19:40).
Each shows what he should be at by then ("Aim for ~56 oz by now", the day's
goal spread from wake to the end time, rounded to 4 oz). Tapping one opens a
small panel with that target and a field for what he is actually at; typing
his running total logs the difference, a lower number corrects a mistake.
Logging water ticks the latest due check, reaching the goal ticks the rest of
the day's, and undoing water never un-ticks anything. Each check pings once
and doesn't repeat. Water checks never show Missed and are left out of the
day's score and streak. The interval and the last-check time are two new fields
under Targets. The final review found that a due check couldn't be ticked once
Sean was already on pace (Save did nothing), so Save at an unchanged total now
answers the check, and the panel got a proper full-width row. Deferred: a moved
check keeps its old oz figure, and a lower total has no Undo of its own. Built
on branch batch1-stepD as v38, not pushed yet.

## 2026-12-20 — How Claude chats are run (setup, not app code)

Sean wanted to see how much of each chat and of his Pro plan was used,
and to keep chats short and focused. A small mod in the Claude app now
draws three colored bars above the message box in Weight & Save chats:
this chat's tokens out of a 200k budget (yellow at 120k, red at 150k),
the 5-hour window and the week. Past 150k Claude asks before handing
off to a new chat, asking to commit first. Each chat has one task, and
chats are filed into sidebar sections: "Weight & Save · Batch 1" for
steps (titled like "E · Restaurant database test") and "Weight & Save ·
Setup & questions". The rules are in `docs/claude-workflow.md`. Step D
was pushed at the end of this session; step E is next.

To cut what each new chat reads before any work starts, startup reading
is now one page, `docs/current-state.md` (about 600 tokens instead of
about 7k for this log). This log is the archive, opened by section only
when a task needs the history, and handoff briefs name exact sections
rather than whole files.

## 2026-12-26 — Batch 2 designed: back into the habit, back to basketball

Sean had stopped using the app, so batch 2 is built around a daily
minimum small enough for a bad day: tap "I'm up", then weigh in.
Everything else on Today is folded away, streaks give way to this week
vs. his best week, and the minimum grows one item at a time. The ankle
is cleared and the season starts 2027-01-05 (Tuesdays, some Thursdays).
Five steps, in order: Today and the season schedule, the Zyn taper with
honest savings, weight from his VeSync scale, weekly sessions with an
ankle check, then meals out and Special week. Reading the code turned up
three causes for concern: pings stop after 7 days without opening the
app, the default lift plan is still ankle-safe, and days with no pouches
logged count as zero in Savings. Points and badges wait until he's used
the app steadily for about a month. The batch 1 restaurant test (step E)
comes after batch 2.

## 2026-12-26 — Batch 2 step 1 built: a two-tap day (v39)

Today now opens with just "I'm up" and a weigh-in. Doing both counts the
day, and the card under it shows this week against the best week plus a
total of days shown up, instead of an 80% streak. Everything else is
folded under More, and after two steady weeks the app offers to add one
thing to the minimum. Games come from an editable season (Tuesdays from
2027-01-05) and lifts from a weekly check on Sunday or Monday, not a
fixed weekly template; days before the update keep their old schedule.
Pings cover only the minimum, games, lifts and the weekly check unless a
switch is turned on, repeat once at most, and are queued 30 days ahead so
a long absence gets a few gentle ones instead of silence after a week.
The rules are in `loop-core.js`, the season and weekly check in
`season.js`. Shipped as v39 on 2026-12-26.

One Opus review of the whole branch found four things worth fixing, all
fixed: the playoffs answer could change past days, a new season kept the
old playoffs date, the evening snack had no ideas on nights without a
lift, and a tip-off moved with Edit day wasn't the next default. Left for
later: the first water check stays open if the first drink comes after a
later check is due; one-time pings have only a one-minute delivery window;
a half-filled "next session" row clears when another row is tapped; the
first greeting ignores runs and lifts; the weekly check's buttons are all
read aloud as "OK"; and the Reminders card says nothing goes out after
10:45 PM, though an item due later pings once. The old
clock-dependent `water-pouches` failures no longer happen: the test now
plans its own lift and passes on every weekday and at five hours of the
day. What caused them was never pinned down.

## 2026-12-26 — Batch 2 step 2 built: a taper he steers, and honest savings (v40)

The Zyn taper starts over on 2027-01-04 at 6 a day and no longer moves by
the calendar. The weekly check, or "Change step" on Progress > Habits,
offers one step down or one back up, always from a Monday; no answer
means stay. The morning brushing item says when the first pouch is, from
the time he checks it off. Rules are in the new `taper-core.js`; the old
fixed plan only labels days before January 4.

Zyn figures now use tracked days only. From the day v40 first runs, a day
counts once its total is confirmed: Today asks about yesterday after "I'm
up", and any of the last 7 days can be tapped in the bars. Today itself
can't be confirmed until tomorrow, so a morning zero can't hide a later
pouch. His savings drop because blank days used to count as zero pouches;
a one-time note says so.

One Opus review of the whole branch, all of it fixed: a weekly check or
"Change step" left open past its Monday could relabel days already lived,
a number typed for yesterday could revert before it was saved, the Food
check-in still said the taper was wrapping up, and the "Which number are
you on now?" answer had no Undo. Left for later: VoiceOver may lose its
place after a day in the bars is saved.

## 2026-12-26 — Batch 2 step 3 built: weight from the scale (v41)

Sean steps on the VeSync scale and closes VeSync, and the weight is in the
app when it opens. VeSync writes to Apple Health, a "When VeSync is
closed" Shortcut posts the newest weight, body fat and lean mass to the
`scale-weight` Edge Function, and `weight_inbox` holds it until the app
imports it. A phone test before any building proved both risky parts: the
automation runs by itself and reads the new weight.

The token is the Shortcut's only key, so the server keeps just its hash.
It lives in `coach-scale-token`, which cloud backup covers, and opening a
restored app moves the link and any waiting weights to the new anonymous
user. The Shortcut resends the newest weight every time VeSync closes, so
the app remembers what it has handled (`coach-scale-seen`); otherwise a
deleted entry would come back. Body fat and lean mass count only within 10
minutes of the weight, because Health would otherwise hand over an old
reading. The rules are in `scale-core.js` and the function's `parse.js`.

One Opus review of the whole branch, all six findings fixed. The two that
mattered: the app now keeps checking until today has a weight, since it is
often open before the Shortcut finishes, and a reminder sync brings the
weight in first, so it can't put the weigh-in ping back to pending.
Shipped as v41 on 2026-12-26. The database functions were checked on the
live project inside a transaction that rolled back.

## 2026-12-26 — Batch 2 step 4 built: weekly sessions and the ankle (v42)

Any training now counts toward 3 a week, and 2 is a good week. "Train
today" suggests a kind and lists the rest, each with a version of about
10 minutes that counts the same. Planned days became a "Train today" item
from the day v42 first runs (`coach-sessions-start`), so earlier days keep
their Lift. Conditioning has an interval timer that works from its start
time, so a locked phone doesn't throw it off. The rules are in
`train-core.js`.

Lifting offers two full-body days with a jump, balance and calf block.
Nothing changes until he picks. Days go in order now, not by weekday,
because lifting twice a week by weekday would never reach Upper B. Before
v42 one edit stored all four days, so picking a plan drops lower days that
still equal the old ankle-safe default; that is how they become normal leg
days. The ankle-safe days live on as "Safe legs" for an ankle injury.

"How's the ankle?" comes after a game, play or conditioning and once more
the next morning, until six training days in a row were fine both times.

The test harness now blocks every call to the real Supabase project,
because three scripts had been signing in and writing rows there.

One Opus review of the whole branch. The three that mattered, all fixed:
a saved run didn't reach Today or stop its ping, a Train sheet left open
overnight logged to the wrong day, and starting a second timer opened the
first one. Left for later: every Today render re-reads all stored runs,
GPS paths included, about six times; it could lag with many long routes.

## 2026-12-29 — Batch 2 step 5 built: meals out and special weeks (v43)

"Ate out" in the + sheet counts a restaurant meal in one tap. A tap is
stored apart from the food log (`coach-ate-out`), so it never adds a
0 kcal entry, and food added later points back at it. A restaurant meal
logged the normal way fills the tap from the same meal, or one within two
hours. The week is counted against 6; the weekly check asks whether the
count is right and offers 5 after two confirmed weeks at 6 or under. A new
target starts this week, so finished weeks keep theirs. Rules:
`meals-core.js`; storage and UI: `meals.js`.

Easier choices: up to three go-to orders, "My Chipotle bowl" without the
chips and queso, a new name for the shake, and "Grab 2 no-cook meals" on
Wednesdays.

A special week (`special.js`, rules in `loop-core.js`) marks a holiday or
trip. Meals out and sessions aren't measured, the Zyn number holds, food
pings stop, and a run of good weeks skips it. "No scale with me" makes
"I'm up" enough for a day.

One Opus review of the whole branch, all eight findings fixed test-first.
The three that mattered: a lunch logged late counted twice, the offer to
drop a minimum item came too soon after a trip, and a drink saved inside a
go-to stopped counting as a drink. Left as is: a meal logged first and then
tapped counts twice (the tap has a Remove), and saved meals can't be
deleted from My foods.

## 2027-01-01 — Restaurant database test dropped, orders designed instead

Step E was going to compare FatSecret and Spoonacular. Both limit how
long nutrition numbers can be kept, which a food log can't work with,
and FatSecret Basic refused the open IP setting Supabase would need. So
the test was dropped before any call. Sean listed his usual orders at
seven chains instead and picked a "quick check first" button for them.
The design is approved and not built.
