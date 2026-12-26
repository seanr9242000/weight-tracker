// Minimum-first Today (v39): two items on top, today's plan, this week
// vs. the best week, and everything else under "More for today".
const mondayOf = (d) => app().weekDates(d)[0];
const wd = new Date(`${today}T12:00`).getDay();
const seed = {
  "coach-started-at": "0", "coach-injury": null, "coach-loop-start": today,
  "coach-season": { start: today, weeks: 8, gameDays: [wd], playoffsUntil: null }, "coach-weeks": {},
  "coach-visits": { last: today, welcome: null },
};
const noGame = { ...seed, "coach-season": { ...seed["coach-season"], gameDays: [(wd + 1) % 7] } };
const up = (d) => ({ [`${d}|wake`]: { status: "done", at: 1 }, [`${d}|weigh`]: { status: "done", at: 1 } });
const titles = (sel) => $$(`${sel} .check-title`).map((e) => e.textContent);
const total = () => $("#total-line").textContent;
const greeting = "Good to see you. Just today's two.";
const doneCopy = "That's today's minimum. Anything else is extra.";
// Reloads the app without touching storage.
const again = () => new Promise((r) => { f.onload = () => setTimeout(r, 400); f.src = "/__preview/app?r=" + Math.random(); });
const water = (li) => li.dataset.kind === "water";
const openCount = () => $$("#checklist li").filter((li) => !water(li) && !li.classList.contains("done") && !li.classList.contains("skipped")).length;

// The top of Today.
await reload(seed);
eq("the minimum is two items", titles("#min-list"), ["I'm up", "Weigh in before you brush"]);
eq("the plan holds the game", titles("#plan-list").includes("League game"), true);
check("More is closed", $("#more-body").hidden && $("#more-toggle").getAttribute("aria-expanded") === "false");
check("More counts the open items", $("#more-toggle").textContent.includes(`${openCount()} more`) && openCount() > 5, $("#more-toggle").textContent);
check("no Missed tags", !$(".missed, .missed-tag"));
check("no streak or Missed wording", !/streak|missed/i.test($("#today-panel").textContent));
eq("day one copy", total(), "Today can be day one.");
eq("no best yet", $("#week-line").textContent, "This week: 0 of 7");
eq("quiet line at first", $("#min-line").textContent, "");
check("no Skip on I'm up, Skip on the weigh-in", !byText("Skip", item("I'm up")) && Boolean(byText("Skip", item("Weigh in before you brush"))));

// Finishing it.
click(".check-box", item("I'm up"));
check("I'm up takes one tap", item("I'm up").classList.contains("done"));
click(".check-box", item("Weigh in before you brush"));
fill($(".weigh-inline input"), "200");
$(".weigh-inline").requestSubmit();
eq("done copy", $("#min-line").textContent, doneCopy);
eq("total", total(), "1 day shown up");
eq("this week", $("#week-line").textContent, "This week: 1 of 7");
eq("celebrated", ls("ui-celebrated")[today], ["minimum"]);
await wait(2200); // the confetti clears itself
click(".check-box", item("I'm up"));
eq("undo lowers the total", total(), "Today can be day one.");
eq("undo clears the line", $("#min-line").textContent, "");
const canvases = $$("canvas").length;
click(".check-box", item("I'm up"));
eq("total is back", total(), "1 day shown up");
eq("no second confetti", $$("canvas").length, canvases);

// Best week, from history.
const lastMon = app().shiftDate(mondayOf(today), -7);
const sixDays = Object.assign({}, ...[0, 1, 2, 3, 4, 5].map((n) => up(app().shiftDate(lastMon, n))));
await reload({ ...seed, "coach-checkins": sixDays });
eq("vs. best week", $("#week-line").textContent, "This week: 0 of 7 · best 6");
eq("lifetime total", total(), "6 days shown up");
tab("progress-panel");
clickText("Habits", $("#progress-seg"));
const bests = () => $$("#bests-stats .stat-tile").map((t) => [$(".stat-label", t).textContent, $(".stat-value", t).textContent]);
eq("personal bests", bests(), [["Best week", "6 days"], ["Longest run", "1 week"], ["Days shown up", "6"], ["Lowest Zyn week", "3 a day"]]);
await reload({ ...seed, "coach-taper-start": today });
eq("bests with a taper, no history", bests(), [["Best week", "–"], ["Longest run", "–"], ["Days shown up", "0"], ["Lowest Zyn week", "3 a day"]]);

// More stays open for the day.
await reload(seed);
click("#more-toggle");
check("More opens", !$("#more-body").hidden);
await again();
check("still open after a reload", !$("#more-body").hidden);
app().localStorage.setItem("ui-more-open", day(-1));
await again();
check("closed the next day", $("#more-body").hidden);

// Coming back, and the app left open past midnight.
await reload({ ...seed, "coach-visits": { last: day(-4), welcome: null } });
eq("greeting after 4 days", $("#min-line").textContent, greeting);
click("#more-toggle");
app().localStorage.setItem("coach-visits", JSON.stringify({ last: day(-1), welcome: day(-1) }));
app().localStorage.setItem("ui-more-open", day(-1));
app().renderToday();
eq("greeting ends at midnight", $("#min-line").textContent, "");
check("More closes at midnight", $("#more-body").hidden);
await reload({ ...seed, "coach-visits": { last: day(-4), welcome: null }, "coach-checkins": up(today) });
eq("done beats the greeting", $("#min-line").textContent, doneCopy);

// A reminder opens the right place.
await reload(seed, "today-panel", "item=lunch");
await wait(200);
check("?item=lunch opens More and its panel", !$("#more-body").hidden && Boolean($('li[data-item-id="lunch"] .meal-panel')));
await reload(seed, "today-panel", "item=wake");
await wait(200);
check("?item=wake leaves More closed", $("#more-body").hidden);

// Edit day.
await reload(noGame);
click("#more-toggle");
click("#edit-day-btn");
clickText("+ Training");
check("+ Training", titles("#plan-list").includes("Train today"));
clickText("+ Game");
check("+ Game", titles("#plan-list").includes("League game"));
check("game brings its prep", Boolean(item("Pre-game prep: shot routine + reset cue")));
check("time fields in all three lists", ["#min-list", "#plan-list", "#checklist"].every((s) => $(`${s} .check-time-input`)));
check("no Remove on the minimum", !$("#min-list .delete-btn") && Boolean($("#plan-list .delete-btn")));
clickText("Remove", item("League game"));
check("removed again", !item("League game"));
clickText("+ Game");
check("+ Game undoes a removal", Boolean(item("League game")));
check("+ Game hides once there is one", $("#add-game-btn").hidden && $("#add-train-btn").hidden);
click("#edit-day-btn");

// Final screenshot: a normal morning with history behind it.
await reload({ ...seed, "coach-checkins": { ...sixDays, [`${today}|wake`]: { status: "done", at: 1 } } });
