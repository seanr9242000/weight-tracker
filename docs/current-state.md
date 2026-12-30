# Current state

The one page every new chat reads at startup. Keep it to one page:
replace what's out of date instead of adding to it. History lives in
[progress-log-summary.md](progress-log-summary.md) (the archive) and
[progress-log-detailed.md](progress-log-detailed.md).

*Last updated: 2026-12-29*

## What the app is now

Weight & Save, a PWA on Sean's iPhone that works as a personal coach.
Four tabs (Today, Food, Progress, Train) plus a + button that logs
anything. Today: a two-item minimum ("I'm up", weigh in), any game or
planned training, days shown up this week, and sessions toward 3 a week
(the "Train today" sheet, with an ankle question after hard days); rings, meals, water
checks, habits and the week's meals out are folded under More. A holiday or
trip can be marked as a special week, when meals out and sessions aren't measured. Pings (Supabase) cover the
minimum, games, training and the weekly check; the rest have switches.
Injury mode, cloud backup with a restore code.
Food: a meal tray, Breakfast/Lunch/Dinner/Snacks sections, USDA search,
Chick-fil-A and Chipotle items, processing tags, one-tap "Ate out" and up
to three go-to orders. Progress: weight (typed or sent by
his VeSync scale through a Shortcut), body fat, a Zyn
taper he steps himself, savings in dollars from confirmed days. Train: an
editable basketball season, a weekly check that plans games, lifts and
the taper step and confirms meals out, full-body or Upper/Lower lifting with a
workout mode and rest timer, an interval timer, runs and walks.
Details: `README.md`.

## Branch and version

- Shipped: **v43** (batch 2 step 5, meals out and special weeks), on
  `main` and `origin/main` since 2026-12-29. No server changes in v43.
  All of batch 2 and all of batch 1 except step E are shipped.

## In progress

- Nothing being built.

## Next

- **NEXT chat:** `NEXT · E · Restaurant database test` (pinned). It is at
  about 143k tokens, so the build itself goes to a fresh chat, which then
  becomes the NEXT chat.
- **Sean checks v43 on their phone**: "Ate out" and filling it in, the
  Chipotle bowl from lunch, the shake's new name, the Wednesday item, a
  special week on and off, and the meals-out question in Sunday's weekly
  check.
- **v42's phone check was never reported**: the Train today button and
  week count, a 10-minute session, the timer with the phone locked, the
  full-body card, the ankle question that evening and the next morning,
  and a 5:45 PM ping on a planned day.
- Still to see for real from v39 to v41: the first-pouch time from January
  4, the taper row in the January 10 weekly check, and the morning ping.
- Dates that don't wait for the app: Zyn taper starts 2027-01-04 at 6 a
  day; first game is Tuesday 2027-01-05.
- **Next build: batch 1's step E, restaurant database test** (batch 1 spec,
  section E1). Needs Sean's FatSecret and Spoonacular keys. A temporary
  `food-probe` edge function, limited to Sean's account, runs E1's 8
  queries against both; ask before deploying it, delete it afterwards.

## Open questions

- FatSecret limits API calls to registered IP addresses, but Supabase
  Edge Functions have no fixed IP. Does FatSecret allow all addresses?
- Step D left two things for later: a moved water check keeps its old
  oz figure, and lowering the water total has no Undo of its own.
- The logs never record an on-phone check that the food sheet sits
  above the iPhone keyboard (2026-10-14 fix).
- Step 1's review left six small things for later; they're listed in the
  2026-12-26 step 1 entry of `progress-log-summary.md`.
- Today re-reads every stored run several times per redraw; it could lag
  with many long GPS routes (step 4's review).

## Where to look when needed

- Why something was built a certain way: the dated entry in
  `progress-log-summary.md`.
- What a step was meant to do: its section in
  `docs/superpowers/specs/2026-10-15-feedback-batch-1-design.md` or
  `2026-12-26-feedback-batch-2-design.md` in the same folder.
- How chats are run: `docs/claude-workflow.md`.
