# Current state

The one page every new chat reads at startup. Keep it to one page:
replace what's out of date instead of adding to it. History lives in
[progress-log-summary.md](progress-log-summary.md) (the archive) and
[progress-log-detailed.md](progress-log-detailed.md).

*Last updated: 2026-12-20*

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

- Version **v38** (`CACHE_NAME` in `sw.js`).
- `main` and `origin/main` are at batch1-stepD (`914edbf`), pushed
  2026-12-20. Steps 0, 0.5, A, B, T, C and D of feedback batch 1 are
  all shipped.

## In progress

- **Batch 2 brainstorm**: a spec is being written in
  `docs/superpowers/specs/` (Sean chose to do this before step E).

## Next

- **Step E, restaurant database test** (batch 1 spec, section E1): on
  hold until Sean has FatSecret and Spoonacular keys. Plan: a
  temporary `food-probe` edge function, limited to Sean's account,
  runs E1's 8 queries against both services; ask before deploying it
  and delete it afterwards.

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
  `docs/superpowers/specs/2026-10-15-feedback-batch-1-design.md`.
- How chats are run: `docs/claude-workflow.md`.
