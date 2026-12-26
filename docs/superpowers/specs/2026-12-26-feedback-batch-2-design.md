# Feedback batch 2: design spec (approved 2026-12-26)

Back into the habit, back to basketball. Brainstormed with Sean
2026-12-20 to 2026-12-26. Lines marked **(call)** are choices Claude
made and Sean approved with the spec; he can still change any of them.

## Why

Sean stopped using the app. He wants to use it every day again and grow
from there. What he told us:

- Past habits stuck through wanting to impress people or fear of an
  outcome. He now wants to compete with himself, privately.
- Bad days are mostly Thursday to Sunday. They start with 30 minutes on
  the phone in bed, then brushing his teeth, a Zyn and an energy drink.
  He often eats nothing until 12–1, then takeout for lunch and dinner.
  Meal prep has usually run out by then.
- He eats out 7–8 times a week and has noticed fat around his stomach.
  He sees the current pattern as a step back from who he wants to be.
- The ankle is cleared with no restrictions. He finished PT and played
  90 minutes with no trouble after. He trains 2–3 times a week at no set
  time.
- The season starts Tuesday 2027-01-05: 8 weeks, then 1–2 weeks of
  playoffs if they make it. Tuesday games are certain, Thursdays vary,
  and there are no Monday games.
- His Zyn taper reached 3 a day. A trip put him back at 8–10 × 3 mg.
- He believes routines that run regardless of mood will help him. The
  app supports that; it isn't a mental-health tool.

What the code adds:

- A normal weekday has about 23 items to check.
- Pings are queued only 7 days ahead, and only when the app is open
  (`SYNC_DAYS` in `reminders.js`). After a week away they stop, exactly
  when a nudge would help most.
- Injury mode ended by date, but the default lift plan is still the
  ankle-safe one ("brace on", "good leg").
- A day with no pouches logged counts as zero pouches, which inflates
  Zyn savings and the nicotine-free streak.

## Goals

1. Opening the app and doing the minimum happens on bad days too.
2. Use grows one item at a time, only when the habit is holding.
3. The training habit survives an injury or the end of a season.
4. Zyn goes from about 8 a day to 0, without a slip meaning a restart.
5. Meals out come down from 7–8 a week to 5.

**Success:** 10 of the first 14 days shown up after step 1 ships.

**Non-goals:** sharing or accountability partners; points, levels and
badges (revisit after about a month of steady use); an AI coach; mood
tracking; an in-app pre-season ramp (Sean has that plan already);
cutting energy drinks beyond what batch 1 tracks; the restaurant
database test (batch 1 step E, which comes after this batch).

**This fails if** it feels like homework, a bad week reads as failure,
or missing data is shown as success.

**Wording, everywhere:** warm, short, factual. Never "failed", "slip",
"broke your streak" or "missed" in anything this batch adds or touches.
No lectures.

## Approaches considered

- **Minimum first (Sean picked this):** Today opens with two items plus
  any session or game, and the rest is folded away. Meals and water are
  one tap further away.
- **"Low-energy day" button:** least change, but he'd have to remember
  it on the days he's least likely to.
- **Cut the list for good:** simplest, but loses detail on good days.

## Shared rules

- **History is never rewritten.** New schedule rules apply from
  `coach-loop-start`, the date step 1 first runs. Earlier dates keep the
  old weekly template.
- Weeks run Monday to Sunday (`weekDates`).
- New localStorage keys use the `coach-` prefix, so backup covers them.
- Rules go in pure functions in the `*-core.js` files, with tests.
- **No data is not zero.** Untracked days are left out of every figure.

## Step 1. Minimum-first Today and the season (v39)

### 1.1 The minimum
- Two items, using the existing ids so old check-ins count: `wake`
  ("I'm up", one tap) and `weigh` ("Weigh in before you brush").
- Today's order: minimum card, any game or planned session, this week's
  count, then "More for today" (closed by default), then the other cards.
- "More for today" holds every other item, the rings and Edit day. It
  shows a count, such as "14 more", and stays open until the next day
  once opened. Items in it never show as Missed.
- When both are done, the card says "That's today's minimum. Anything
  else is extra." The existing celebration plays once.
- **A day shown up** = `wake` done, plus a weigh-in (a done `weigh`
  check-in or any weight entry for that date). Growth items (1.5), food,
  sessions and Zyn never change it.

### 1.2 You vs. you
Replaces the 80% streak chip, the day score and its progress bar:
- "This week: 5 of 7 · best 6". Best is over earlier full weeks.
- "23 days shown up": a lifetime total from all history. It only grows,
  unless Sean undoes a check-in himself.
- Personal bests on Progress → Habits: best week, longest run of weeks
  with 5+ days, most sessions in a week (step 4) and lowest Zyn week
  (step 2). The run ignores the current week until it reaches 5.

### 1.3 Pings and coming back
- On by default: `wake`, `weigh`, games, planned sessions, the weekly
  check and growth items. Meals, water, habits and sleep are off, each
  with its own switch on the Reminders card.
- Minimum pings go out 10 minutes after wake time (`wake`) and 35
  minutes after (`weigh`), each with one repeat 15 minutes later.
  **(call)**
- **Never miss twice:** if yesterday wasn't shown up and today isn't yet,
  one ping at 7 PM: "Two taps and today counts."
- **Long absences:** the app queues minimum pings 30 days ahead, assuming
  he won't open it, and rewrites the queue every time he does. Daily
  pings stop after 7 days away. Then one goes out on days 10, 14, 21 and
  28: "No catching up needed. Just today." **(call: the spacing)**
- After 3+ days away, Today opens with "Good to see you. Just today's
  two." It never lists what was missed.

### 1.4 Season and weekly check
- `coach-season` = `{ start, weeks, gameDays, playoffsUntil }`, seeded
  with 2027-01-05, 8 weeks (last regular game 2027-02-23) and Tuesday.
  It's editable on Train.
- From `coach-loop-start`, games show only on season game days or when
  added. The fixed Monday/Tuesday/Thursday games and fixed
  Wednesday/Friday/Saturday lifts go away. Without a game or session, a
  day uses that weekday's wake, meal and evening items. Monday, Tuesday
  and Thursday only have game snacks today, so on non-game days they get
  the normal dinner and evening snack instead.
- **Weekly check** replaces "Plan the week" (Sunday 8 PM, open through
  Monday). It's one sheet where every row has a default, so closing it
  is fine. Closing never counts as an answer: a row is confirmed only
  when he taps it.
  1. Game this Thursday? (default no) Tip-off times for the week's games
     (default: last one used, else 7 PM).
  2. Which days will you train? (optional day chips)
  3. Later steps add Zyn (step 2) and meals out (step 5).
- After the last regular game it asks "Made the playoffs?" (yes keeps
  Tuesday games until 2027-03-09, editable). After the season it asks
  "Is there a next session?" with a start date and number of weeks.
- Until step 4 ships, "train" days add the existing Lift item.

### 1.5 Growing the minimum
- After 14 days with at least 10 shown up, the app offers to add **one**
  item: the morning shake, logging lunch, the first water check or
  closing the food log. "Not yet" asks again in two weeks.
- An added item joins the minimum card and its pings, but isn't needed
  for a day to count.
- If the newest one is done on fewer than half of 14 days, or shown-up
  days fall under 8 of 14, the app offers to take it back off.
- At least 14 days pass between any two offers.

### 1.6 Injury cleanup
- If the 2026-10-21 ankle injury is still active (Sean may have tapped
  "Not yet"), end it as of 2026-12-19. Its history stays.
- Injury mode stays for any future injury. The ankle-specific lift and
  walk text shows only when the injured part is an ankle. Others get
  "Work around your {part}. Stick to what your doctor or PT has cleared."
- From `coach-loop-start`, Injury mode no longer adds a Monday lift.

## Step 2. Zyn taper and honest savings (v40)

### 2.1 The taper

| Week of | Jan 4 | Jan 11 | Jan 18 | Jan 25 | Feb 1 |
|---|---|---|---|---|---|
| Most per day (3 mg) | 6 | 4 | 3 | 2 | 0 |
| First pouch | 30 min after brushing | 60 min | after lunch | after lunch | none |

- `coach-taper-steps` is a list of `{ from, allowance, firstPouch }`. The
  latest one on or before a date applies. The old fixed plan still
  labels dates before 2027-01-04.
- **Stepping down is his choice.** The weekly check asks "Step down to 4
  or stay at 6?" It takes effect Monday. No answer means stay, and he can
  also go back up one step. Nothing ever returns him to the start.
- If this ships after January 4, the first open asks which number he's
  on now and starts there.
- The morning item reads "Brush teeth. First pouch after 8:10", from the
  time he checks off brushing. Gum stays as the suggestion. Checking it
  off means he brushed, whatever happens with the pouch.
- Over the number: "7 today. The plan is still 6 tomorrow." At 0:
  "1 today. Back to zero tomorrow."
- The card reads "Taper: 6 a day · best so far 3 a day". Best is seeded
  at 3 and becomes the lowest full tracked week's average if that's
  lower.
- "Restart taper" is replaced by "Change step". `coach-taper-start` stays
  as it is, because savings count from it.
- One line on the card: a doctor or pharmacist can go over other
  options, and 1-800-QUIT-NOW is free.

### 2.2 Honest numbers
- From this step on, a day is **tracked** only once its total is
  confirmed, since a half-logged day would look better than it was.
  Earlier days with at least one pouch logged count as logged; earlier
  days with none are left out.
- After "I'm up", an optional line asks "Yesterday: 4 pouches. Right?"
  with Yes and a number to fix it. This is how a zero gets confirmed.
  Totals live in `coach-pouch-totals` and win over the logged count.
  Tapping a day in the weekly bars confirms or fixes any of the last 7.
- Zyn savings, pouches avoided and the weekly bars use tracked days only.
- Nicotine-free days: a confirmed zero adds one, a pouch ends the run,
  and an unconfirmed day does neither. Counting starts at the step to 0.
- Sean's Zyn savings will drop when this ships. A one-time note says why:
  "Days you didn't track no longer count as zero."

## Step 3. Weight from the scale (v41)

**Path:** VeSync → Apple Health → iPhone Shortcut → Supabase → app.

- **Test first, before building the rest.** On Sean's phone, confirm that
  (a) VeSync writes weight to Health, and which other metrics, and (b) a
  "When VeSync is closed" automation set to Run Immediately can read the
  newest sample and send it. If either fails, stop and tell Sean; typing
  the weight stays as it is.
- **Shortcut:** wait a few seconds, get the latest weight (plus body fat
  and lean mass if present) and POST them as JSON with the time measured.
  The spec for the build includes step-by-step setup for Sean.
- **`scale-weight` edge function:** checks a secret token header against
  a stored hash, rejects weights outside 50–700 lb or samples over 48
  hours old, and saves to a `weight_inbox` table (row-level security,
  owner only, one row per user and time measured). It also marks that
  day's `weigh` ping done so it doesn't repeat.
- **Token:** the app creates it, keeps it in `coach-scale-token` and shows
  a Copy button. Reinstalling re-links the same token to the new
  anonymous user, as push subscriptions already do. "Reset link" makes a
  new one. The token is never put in a URL.
- **In the app:** on open, new rows become weight entries with
  `source: "scale"`, tick `weigh` for their own date, and are then
  deleted from the inbox. If that date already has an entry, it stays and
  only body fat and lean mass are added. **(call: first of the day wins)**
- Weights show "from scale" or "typed". Progress gets a small body-fat
  trend when there's data.
- "Didn't come through? Type it" is always there.
- Deploying the function and migration needs Sean's OK.

## Step 4. Weekly sessions and the ankle (v42)

### 4.1 Sessions
- **Goal: 3 a week. 2 is a good week.** 3 reads "Full week", 2 reads
  "Good week". Below that it only shows the count.
- Kinds: **game**, **play** (pickup or scrimmage), **conditioning** and
  **lift**. At most one of each kind counts per day.
- One game a week: the game, a lift, and conditioning or play. Two games:
  both and a lift. This is a suggestion; any mix counts.
- Today always has "Train today", which offers all kinds with the
  suggested one first. Days picked in the weekly check show the session
  in the top part and ping at 5:45 PM on weekdays or 10:30 AM on
  weekends, movable with Edit day. An unused planned day just goes away.
- **Each has a 10-minute version that counts the same:** lift: 2
  exercises, 2 sets. Conditioning: easy intervals or a brisk walk. Play:
  ball handling and form shooting.
- **Conditioning:** 5-minute warm-up, then 8 rounds of 30 seconds hard
  and 60 easy, then a cool-down. One round is added each week it's done,
  up to 10. The existing rest-timer code runs it. **(call)**
- Play, conditioning and short sessions go in `coach-sessions`. Games
  come from check-ins, lifts from finished workouts or a checked-off Lift
  item. A run of 10+ minutes on Train counts as conditioning.
- Water and snack advice treat play and conditioning like a lift day.

### 4.2 Lift plan **(call)**
- With 1–2 lifts a week, four Upper/Lower days leave muscles untrained
  for weeks. The app recommends two full-body days, alternating:
  - **Full A:** leg press, bench press, seated cable row, dumbbell
    Romanian deadlift, plank
  - **Full B:** goblet squat, lat pulldown, dumbbell shoulder press, leg
    curl, dead bug
  - **Both end with 5 minutes of prep:** small jumps, single-leg balance
    and calf raises (or his PT's exercises, which he can edit in)
- One card offers "Switch to full body" (recommended) or "Keep
  Upper/Lower". His current plan stays active until he picks. If he
  keeps Upper/Lower, the lower days swap to normal leg work wherever he
  hasn't edited them. Edits and history are kept either way.
- The current ankle-safe lower days are kept as a separate set for 4.4.

### 4.3 Ankle check
- After a game, play or conditioning: "How's the ankle?" Fine / A bit
  sore / Swollen or painful. The next morning asks once more, below the
  minimum.
- Fine: nothing changes. A bit sore: "Make the next one easier." Swollen
  or painful: "Rest it and check with your PT", plus a link to turn on
  Injury mode. Nothing is ever locked.
- It stops asking after 6 sessions in a row that were fine both times.
  It can be turned back on from the Injury card. **(call)**

### 4.4 If he gets hurt
- Injury mode removes games and play, and offers safe sessions: a lift,
  PT exercises, or easy cardio his doctor or PT has cleared. For an
  ankle, lifts use the ankle-safe lower days plus the upper days, with
  no jumps or prep block. For any other injury, his plan stays, without
  the prep block and with the "Work around your {part}" note. They count toward the same weekly goal, so the habit
  carries on.

## Step 5. Meals out and special weeks (v43)

### 5.1 Meals out
- **Target: 6 a week, then 5.** The app offers 5 after two confirmed
  weeks in a row at or under 6. Sean can change it any time.
- Today shows "Meals out: 3 of 6" inside "More for today". Over is shown
  plainly ("7 of 6"), never in red.
- **One-tap "Ate out"** in the + sheet for days he isn't logging food. It
  goes in `coach-ate-out`, not the food log, so calories stay honest.
  "Add what you ate" replaces it with the real entry.
- The count is logged restaurant meals (`isMealOutEntry` groups) plus
  those taps. The weekly check asks "Meals out this week: 4. Right?" Only
  confirmed weeks count toward stepping down.
- Savings keeps its closed-days-only rule. An "Ate out" tap on a closed
  day counts at the default price; on an open day it counts toward the
  weekly target only. A closed day with a tap he never filled in is left
  out of the calorie estimate, because its calories are incomplete.
- The 4.5 baseline stays, so that line shows a loss until he's under it.

### 5.2 Easier choices
- **Go-to orders:** up to 3 saved meals marked as go-tos, shown first
  with calories and protein when he logs lunch or dinner. "My Chipotle
  bowl" is the first one. They count as meals out.
- **Morning shake:** the breakfast item becomes "Shake before the energy
  drink", every day.
- **Wednesday, 6 PM:** "Grab 2 no-cook meals for Thursday and Friday"
  (rotisserie chicken, Greek yogurt, a deli wrap). It shows under the
  minimum on Wednesdays and doesn't ping by default.

### 5.3 Special week
- For holidays and trips: `coach-special` = a list of `{ start, end,
  reason, noScale }`, set from Today or the weekly check.
- While it's on: the meals-out target and food-log pings pause, the taper
  stays at its step, and the session goal isn't judged. Everything he
  logs still shows, and Savings works as usual.
- The minimum stays. "No scale with me" makes "I'm up" enough for a day
  to count. **(call)**
- A week with any special day is skipped: it doesn't end a personal-best
  run, and the two on-target weeks for meals out can sit either side of
  it. If the coming week has a special day, the Zyn question isn't asked
  and the number holds.
- A week 3+ over the target shows "Busy week? Mark it special."

## Order and verification

Build in order: 1, 2, 3, 4, 5, then batch 1 step E. Sean checks each on
his phone before the next one starts. The taper and first game don't wait
for the app: he can start both on January 4 and 5.

For every step:
- **Logic tests** (`python tests/run.py`), including: shown-up days and
  weeks; old dates keeping the old schedule; the ping queue after 1, 2, 7
  and 30 days away; season dates and playoffs; growth offers; taper steps
  and no-answer; tracked and untracked days; one weight per day; session
  counting; ankle rules; unconfirmed and special weeks.
- **UI tests:** update the existing ones that expect the full checklist,
  the streak or the fixed games, and add one per new flow (light and
  dark, iPhone width).
- **Upgrade test:** start from a copy of v38 data with weeks of gaps.
- Bump `CACHE_NAME`. Ask before every commit, push or deploy. Update the
  logs after approved commits.

## Left to the builder

Layout and visuals within the current style, exact wording within the
rules above, storage shapes not named here, function names, and how the
work inside a step is split up.
