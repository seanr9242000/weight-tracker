# Current state

The one page every new chat reads at startup. Keep it to one page:
replace what's out of date instead of adding to it. History lives in
[progress-log-summary.md](progress-log-summary.md) (the archive) and
[progress-log-detailed.md](progress-log-detailed.md).

*Last updated: 2026-12-26*

## What the app is now

Weight & Save, a PWA on Sean's iPhone that works as a personal coach.
Four tabs (Today, Food, Progress, Train) plus a + button that logs
anything. Today: a daily checklist from a weekly schedule with push
pings (Supabase), rings for calories, protein, water and pouches, water
checks, Injury mode for the ankle, cloud backup with a restore code.
Food: a meal tray, Breakfast/Lunch/Dinner/Snacks sections, USDA search,
Chick-fil-A and Chipotle items, processing tags. Progress: weight, Zyn
taper, savings in dollars. Train: 4-day Upper/Lower lifting with a
workout mode and rest timer (runs are paused while Injury mode is on).
Details: `README.md`.

## Branch and version

- Shipped: **v38**. Branch `batch2-step1` is at **v39**, local only.
- `main` and `origin/main` are at batch1-stepD (`914edbf`), pushed
  2026-12-20. Steps 0, 0.5, A, B, T, C and D of feedback batch 1 are
  all shipped.

## In progress

- **Feedback batch 2**: spec approved 2026-12-26.
  `docs/superpowers/specs/2026-12-26-feedback-batch-2-design.md`. Five
  steps, Sean checks each on his phone before the next.

## Next

- **Batch 2 step 1** (v39): Tasks 1-6 of
  `docs/superpowers/plans/2026-12-26-feedback-batch-2-step-1.md` are
  built and committed (rules, schedule, new Today, weekly check, pings,
  growing the minimum). The v38 upgrade test and
  the full sweep pass. Left in Task 7: branch review, README, deploy
  and phone check. Rulings and tips so far:
  `.superpowers/sdd/2026-12-26-feedback-batch-2-step-1/progress.md`.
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
- UI test `water-pouches` fails 2 clock-dependent checks, on clean
  `main` too (noted 2026-11-01).

## Where to look when needed

- Why something was built a certain way: the dated entry in
  `progress-log-summary.md`.
- What a step was meant to do: its section in
  `docs/superpowers/specs/2026-10-15-feedback-batch-1-design.md` or
  `2026-12-26-feedback-batch-2-design.md` in the same folder.
- How chats are run: `docs/claude-workflow.md`.
