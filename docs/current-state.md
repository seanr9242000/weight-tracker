# Current state

The one page every new chat reads at startup. Keep it to one page:
replace what's out of date instead of adding to it. History lives in
[progress-log-summary.md](progress-log-summary.md) (the archive) and
[progress-log-detailed.md](progress-log-detailed.md).

*Last updated: 2026-12-26*

## What the app is now

Weight & Save, a PWA on Sean's iPhone that works as a personal coach.
Four tabs (Today, Food, Progress, Train) plus a + button that logs
anything. Today: a two-item minimum ("I'm up", weigh in), any game or
planned training, days shown up this week, and sessions toward 3 a week
(the "Train today" sheet, with an ankle question after hard days); rings, meals, water
checks and habits are folded under More. Pings (Supabase) cover the
minimum, games, training and the weekly check; the rest have switches.
Injury mode, cloud backup with a restore code.
Food: a meal tray, Breakfast/Lunch/Dinner/Snacks sections, USDA search,
Chick-fil-A and Chipotle items, processing tags. Progress: weight (typed or sent by
his VeSync scale through a Shortcut), body fat, a Zyn
taper he steps himself, savings in dollars from confirmed days. Train: an
editable basketball season, a weekly check that plans games, lifts and
the taper step, full-body or Upper/Lower lifting with a
workout mode and rest timer, an interval timer, runs and walks.
Details: `README.md`.

## Branch and version

- Shipped: **v41** (batch 2 step 3, weight from the scale), on `main` and `origin/main` since
  2026-12-26. All of feedback batch 1 except step E is shipped too.
  The `scale-weight` function and its migration are deployed too.

## In progress

- **Feedback batch 2**: spec approved 2026-12-26.
  `docs/superpowers/specs/2026-12-26-feedback-batch-2-design.md`. Five
  steps, Sean checks each on his phone before the next.

## Next

- **Batch 2 step 4**, weekly sessions and the ankle (v42), is built,
  reviewed and tested on branch `batch2-step4`. Left: push, merge to
  `main`, check the live files, then Sean's phone check. Plan:
  `docs/superpowers/plans/2026-12-26-feedback-batch-2-step-4.md`.
- Sean checked v41 on their phone on 2026-12-26: a real weigh-in arrived
  with body fat, and the finished Shortcut has since run by itself. Still
  to see for real: the first-pouch time from January 4, the taper row in the January 10 weekly check, and v39's morning ping.
- Dates that don't wait for the app: Zyn taper starts 2027-01-04 at 6 a
  day; first game is Tuesday 2027-01-05.
- **After batch 2: step E, restaurant database test** (batch 1 spec,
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

## Where to look when needed

- Why something was built a certain way: the dated entry in
  `progress-log-summary.md`.
- What a step was meant to do: its section in
  `docs/superpowers/specs/2026-10-15-feedback-batch-1-design.md` or
  `2026-12-26-feedback-batch-2-design.md` in the same folder.
- How chats are run: `docs/claude-workflow.md`.
