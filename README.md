# Weight & Save

An installable PWA that's growing into a personal accountability
coach. Four tabs in a floating glass tab bar, plus a **+** button that
logs anything from any tab (one-tap water and pouches, food, a weigh-in,
a craving, starting a run, a progress photo), with a suggestion row for
the most likely log right now. Every quick log shows an Undo toast.
Follows the iPhone's light/dark setting; each area has its own color
(food green, protein pink, water blue, habits teal, weight purple,
training orange).

- **Today** — opens with the day's minimum: "I'm up" and "Weigh in
  before you brush". Doing both counts the day as shown up. Below it
  are today's plan (a game, "Train today", an injury recheck or the weekly
  check, when there is one) and your week: days shown up this week, your
  best week, the total, and training sessions toward 3 a week (2 is a
  good week). **Train today** opens a sheet with a suggestion first: lift,
  conditioning with an interval timer, play or a game. Each has a version
  of about 10 minutes that counts the same, and all but the game can be
  logged by hand. After a game, play or conditioning it asks "How's the
  ankle?", and once more the next morning; six good training days in a
  row and it stops asking. Coming back after three or more days gets a
  short hello, never a tally of what was left out. After "I'm up" it asks
  "Yesterday: 4 pouches. Right?", and that answer never affects whether
  the day counts. Everything else is
  folded under **More for today**: four rings (calories, protein, water,
  pouches vs. the taper limit), chips, and the rest of the checklist
  (meals, snacks, water checks, habits, sleep). Edit day moves or
  removes items for one day, and adds a game or training. Meal items log
  their planned meal in one tap ("As planned") or open food search, and
  tapping a reminder opens straight to its item. Snack items list ideas
  with exact portions for the kind of day. Checking off a game or lift
  opens a quick "how did it go?" check-in (energy, stomach, legs,
  shooting / weights), saved with what you ate in the 4 hours before;
  the Food tab's "Fuel vs feel" card lines the two up once there are 3+
  check-ins.
  - *Growing the minimum*: after two weeks, if you showed up on 10 or
    more of the last 14 days, Today offers to add one thing (morning
    shake, log lunch, first water check, or close the food log). If an
    added one isn't getting done, it offers to take it back off. It
    asks at most once every 14 days, and added items never decide
    whether a day counts.
  - *Meals out*: "Ate out" in the + sheet counts a restaurant meal in one
    tap, without calories. "Add what you ate" fills it in later, on the
    day it happened, and a restaurant meal logged the normal way fills
    the tap instead of counting twice. The week's count sits under More
    against a target of 6 that you can change.
  - *Special weeks*: "Holiday or trip?" under More (or the weekly check)
    marks some dates. That week meals out and sessions aren't measured,
    the Zyn number holds, food pings stop, and a personal-best run skips
    it instead of ending. "No scale with me" makes "I'm up" enough for a
    day to count.
- **Food** — search (past entries first, then saved meals, foods,
  chains, takeout, plus "Search online" against the USDA food
  database; picked results are saved to My foods), calories and protein against a weekly budget with a
  weekend bank, health signals (fiber, added sugar, sodium, alcohol,
  and ultra-processed share of calories: every food is tagged Whole /
  Processed / Ultra, NOVA-style; online results are tagged from their
  ingredient lists),
  quick add, S/M/L takeout estimates, chain items, one-tap drinks, up to
  three go-to orders (first in line for lunch and dinner; star a saved
  meal or use "Save as go-to" in the tray), and
  a weekly check-in that proposes a new maintenance estimate from
  logged intake + weight trend (you approve it). The first 14 days are
  "Discovery": numbers show but nothing is judged.
- **Progress** — two views. *Weight*: weight entries (each says
  "from scale" or "typed"), a trend line, a body-fat trend once the
  scale has sent a reading, and progress photos. *Habits*: a Zyn taper from 2027-01-04 (6 a day, then
  4, 3, 2 and 0) that only moves when you say so, on a Monday, one step
  down or back up; a pouch counter against the day's number; the last 7
  days, each tappable to confirm or fix its count; personal bests;
  a craving log with triggers and replacement tips (opens in the +
  sheet), and progress stats.
- **Train** — the basketball season (game days, dates, playoffs) in an
  editable Season card, lifting with a workout mode and rest timer (two
  full-body days with a short jump, balance and calf block, or 4-day
  Upper/Lower; days go in order, and you can edit them or add your own
  exercises), and runs and walks with a live timer, GPS distance and
  route map. The **weekly check**, on Sunday or Monday, asks about a
  Thursday game, tip-off times and which days you'll train; those
  answers put games and training on Today. It also asks whether to step the
  taper down or stay (no answer means stay), whether the week's count of
  meals out is right, and whether anything special is coming. After two
  confirmed weeks in a row at 6 or under it offers 5. Changing the season never
  changes past days.
- **Injury mode** (a card on Today) takes games and play off, and offers
  a lift, PT exercises or easy cardio, which count toward the same week.
  For an ankle the leg days are the ankle-safe ones; for anything else
  your plan stays, without the jump and balance block.

Zyn savings, pouches avoided and the best week use **tracked** days only:
from the day v40 first runs, a day counts once its total is confirmed;
before that, days with at least one pouch logged. A day with nothing
recorded is left out, never counted as zero.

Schedule rules live in `coach-core.js`, the shown-up, season, ping and
growth rules in `loop-core.js`, taper and tracked-day rules in
`taper-core.js`, meals-out rules in `meals-core.js`, and food math in
`food-core.js` (no DOM, testable on their own); seed foods and meals
are in `food-data.js`; the UI is `coach.js` (Today checklist, Habits),
`food.js` (Food, Today rings), `meals.js` (Ate out, go-tos, the meals-out
target), `season.js` (Season card, weekly check), `special.js` (special weeks),
`reminders.js` (pings), `scale.js` (weight from the scale, with its
rules in `scale-core.js`), `quickadd.js` (the + sheet) and `ui.js`
(toast, haptics, celebrations). App data is stored on your device
(`localStorage`/IndexedDB). A few things use a server (Supabase, see
`supabase/`): the next 30 days of pings sync so `send-pings`
can notify you, cloud backup keeps a copy if you turn it on, weights from
the scale wait there until the app opens, and "Search online" goes through the `food-search`
function, which holds the USDA FoodData Central API key as a secret
(`supabase secrets set USDA_API_KEY=...`).

## Weight from a VeSync scale

VeSync writes each weigh-in to Apple Health. An iPhone Shortcut, run by a
"When VeSync is closed" automation, posts the newest weight, body fat and
lean mass to the `scale-weight` Edge Function. The next time the app
opens it turns them into weight entries, ticks that day's weigh-in and
deletes them from the server. The first weight of a day wins; a later or
typed one is never replaced.

To set it up, open **Today > More for today > Scale**, tap **Set up** and
follow the steps there. The token shown is the Shortcut's key: the server
keeps only its hash, cloud backup carries it across a reinstall, and
**Reset link** replaces it. Weights over 48 hours old or outside 50 to
700 lb are turned away, and body fat or lean mass counts only if measured
within 10 minutes of the weight.

## Installing on iPhone

1. Open the app's URL in **Safari** (must be Safari, not Chrome, for
   iOS install support).
2. Tap the **Share** icon (square with an arrow) in the toolbar.
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. A "Weight & Save" icon appears on your home screen and
   opens full-screen like a normal app.

## Local development

Serve the folder with any static file server, e.g.:

```
python -m http.server 8000
```

Then open `http://localhost:8000` in a browser.

### Tests

```
python tests/run.py
```

Runs every `tests/*.test.html` page (schedule, taper, and food math)
in headless Edge and prints `N/M passed` per page. Needs only Python
and Microsoft Edge.

Click-through UI tests (real app at iPhone width, with a screenshot of
where each script ends):

```
python .claude/skills/phone-preview/preview.py --interact tests/ui/food-flow.js --interact tests/ui/food-checkin.js --interact tests/ui/snacks-search.js --interact tests/ui/online-search.js --interact tests/ui/snack-ideas.js --interact tests/ui/feel-checkin.js --interact tests/ui/processing.js --interact tests/ui/water-pouches.js --interact tests/ui/redesign.js
```

Add `--dark` to render in dark mode.

## Notes

- Weight is stored in lbs only for now.
- Data lives in the browser's local storage for this specific
  installed app — clearing Safari/site data will erase it. Turn on
  cloud backup on Today and keep the restore code.
- Push reminders cover the minimum, games, planned training and the weekly
  check; meals, water, habits and sleep each have a switch, off by
  default. A ping repeats at most once, 15 minutes later, and stops when
  the item is checked off or skipped. If yesterday didn't count and
  today hasn't yet, one more comes at 7 PM.
- Without opening the app, daily pings run for a week, then one gentle
  ping comes on days 10, 14, 21 and 28, then nothing.
