// The Zyn taper (v40): steps Sean picks, the first pouch time, the "which
// number" question, and confirming a day's pouches. The app's date is moved
// to fixed days in January 2027, so this passes whatever the real date is.
const S6 = { from: "2027-01-04", allowance: 6, firstPouch: 30 };
const S4 = { from: "2027-01-11", allowance: 4, firstPouch: 60 };
const ZERO = { from: "2027-01-11", allowance: 0, firstPouch: null };
const seed = {
  "coach-injury": null, "coach-loop-start": "2026-12-21", "coach-weeks": {}, "coach-taper-start": "2026-10-12",
  "coach-tracked-from": "2026-12-27", "coach-zyn-note": "1", "coach-taper-steps": [S6],
  "coach-season": { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null },
};
const pouches = (date, n) => Array.from({ length: n }, (_, i) => ({ id: `${date}-${i}`, type: "pouch", date, at: Date.parse(`${date}T09:00`) + i * 3600000 }));
const text = (sel) => ($(sel) || { textContent: "(missing)" }).textContent;
const shown = (sel) => Boolean($(sel)) && !$(sel).hidden;
const chips = (sel) => $$(`${sel} .chip`).map((b) => b.textContent);
const ring = () => text('.ring-tile[data-ring="pouch"] .ring-sub');
const steps = () => ls("coach-taper-steps");
async function open(date, over, panel) {
  await reload({ ...seed, ...over }, panel);
  app().todayLocalDateString = () => date;
  app().renderToday();
  app().renderHabits();
}
const THU = "2027-01-07"; // a Thursday in the first week

// ---- The card ----
await open(THU, { "coach-habit-log": pouches(THU, 4) }, "habits-panel");
eq("headline", text("#taper-week"), "Taper: 6 a day · best so far 3 a day");
eq("count and line", [text("#pouch-count"), text("#pouch-sub")], ["4 / 6", "2 left today"]);
eq("ring", ring(), "of 6");
check("no restart, no old doctor card", !$("#taper-restart-btn") && !$("#doctor-note"));
check("quit line on the card", text("#taper-today").includes("A doctor or pharmacist can go over other options, and 1-800-QUIT-NOW is free."));
eq("it can be tapped", $("#taper-today a").getAttribute("href"), "tel:18007848669");
eq("plan rows", $$("#taper-plan li").map((li) => li.querySelector(".plan-week").textContent), ["6 a day", "4 a day", "3 a day", "2 a day", "0 a day"]);
eq("the current one is marked", text("#taper-plan .current .plan-date"), "First pouch 30 min after brushing");

const twos = Object.fromEntries(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"].map((d) => [d, 2]));
await open(THU, { "coach-pouch-totals": twos }, "habits-panel");
eq("a better full week is the new best", text("#taper-week"), "Taper: 6 a day · best so far 2 a day");

await open(THU, { "coach-habit-log": pouches(THU, 7) }, "habits-panel");
eq("over the number", text("#pouch-sub"), "7 today. The plan is still 6 tomorrow.");
await open("2027-01-13", { "coach-taper-steps": [S6, ZERO], "coach-habit-log": [] }, "habits-panel");
eq("at zero", [text("#pouch-count"), text("#pouch-sub")], ["0", "None today."]);
app().logPouch();
eq("one at zero", text("#pouch-sub"), "1 today. Back to zero tomorrow.");
check("toast doesn't count against zero", /Pouch logged · 1 today/.test(app().document.body.textContent));

// Before January 4 there's no limit yet.
await open("2026-12-30", { "coach-habit-log": pouches("2026-12-30", 5) }, "habits-panel");
eq("starts soon", text("#taper-week"), "Taper starts Mon, Jan 4 at 6 a day · best so far 3 a day");
eq("just a count", [text("#pouch-count"), ring()], ["5", "no limit yet"]);
check("nothing to change yet", !shown("#taper-change-btn"));

// ---- Change step ----
await open(THU, {}, "habits-panel");
check("choices are folded", !shown("#taper-change"));
click("#taper-change-btn");
eq("down one, or stay", chips("#taper-change"), ["Step down to 4", "Stay at 6"]);
eq("stay is selected", text("#taper-change .chip.active"), "Stay at 6");
clickText("Step down to 4", $("#taper-change"));
eq("from the next Monday", steps(), [S6, S4]);
eq("the card says when", text("#taper-next"), "4 a day from Mon, Jan 11");
eq("this week stays at 6", text("#pouch-count"), "0 / 6");
click("#taper-change-btn");
clickText("Stay at 6", $("#taper-change"));
eq("change of mind", steps(), [S6]);
check("no pending line", !shown("#taper-next"));
await open("2027-01-13", { "coach-taper-steps": [S6, S4] }, "habits-panel");
click("#taper-change-btn");
eq("back up one is there", chips("#taper-change"), ["Step down to 3", "Stay at 4", "Go back up to 6"]);
eq("the start date never moves", app().localStorage.getItem("coach-taper-start"), "2026-10-12");

// Drawn on Monday, tapped on Wednesday: days already lived keep their number.
await open("2027-01-11", {}, "habits-panel");
click("#taper-change-btn");
app().todayLocalDateString = () => "2027-01-13";
clickText("Step down to 4", $("#taper-change"));
eq("a late tap changes nothing", steps(), [S6]);
clickText("Step down to 4", $("#taper-change"));
eq("the chips now mean next Monday", steps(), [S6, { ...S4, from: "2027-01-18" }]);

// A damaged list asks again instead of stopping the app.
await reload({ ...seed, "coach-taper-steps": [] }, "habits-panel");
check("empty steps: the app still loads", $$("#min-list li").length === 2 && $$("#taper-plan li").length === 5);

// ---- First open after January 4 ----
await open("2027-01-06", {});
app().localStorage.removeItem("coach-taper-steps");
app().renderToday();
app().renderHabits();
check("Today asks", text("#zyn-ask").includes("Which number are you on now?"));
eq("five answers", chips("#zyn-ask"), ["6", "4", "3", "2", "0"]);
check("Habits asks too", shown("#taper-setup") && !shown("#taper-today"));
eq("no limit until he says", ring(), "no limit yet");
clickText("0", $("#zyn-ask"));
clickText("Undo", app().document.body);
check("a wrong tap can be undone", text("#zyn-ask").includes("Which number") && steps() === null);
clickText("4", $("#zyn-ask"));
eq("starts there, today", steps(), [{ ...S4, from: "2027-01-06" }]);
check("the question is gone", !text("#zyn-ask").includes("Which number") && !shown("#taper-setup") && shown("#taper-today"));

// ---- The morning item ----
const brush = () => $('#checklist li[data-item-id="brush-am"] .check-title').textContent;
await open(THU, {});
app().setMoreOpen(true);
app().renderToday();
eq("before brushing", brush(), "Brush teeth. First pouch 30 min later");
check("gum is still the suggestion", $('#checklist li[data-item-id="brush-am"]').textContent.includes("mint gum"));
click('#checklist li[data-item-id="brush-am"] .check-box');
const at = ls("coach-checkins")[`${THU}|brush-am`].at;
eq("after brushing", brush(), `Brush teeth. First pouch after ${app().clockTime(at + 30 * 60000)}`);
const look = () => app().getComputedStyle($('#checklist li[data-item-id="brush-am"] .check-title')).textDecorationLine;
eq("the time isn't crossed out", look(), "none");
click('#checklist li[data-item-id="brush-am"] .check-box');
eq("undo", brush(), "Brush teeth. First pouch 30 min later");
eq("days before the plan keep the old title", app().scheduleFor("2026-12-30").find((i) => i.id === "brush-am").title, "Brush teeth → gum, not a pouch");

// ---- "Yesterday: 4 pouches. Right?" ----
const WED = "2027-01-06";
const wokeUp = { "coach-checkins": { [`${THU}|wake`]: { status: "done", at: 1 } } };
const totals = () => ls("coach-pouch-totals") || {};
const totalLine = () => text("#total-line");
const fix = (root, value) => {
  const input = $(`${root} input`);
  input.value = value;
  input.form.noValidate = true; // the app's own check, not the browser's
  input.form.requestSubmit();
};
await open(THU, { "coach-habit-log": pouches(WED, 4) });
check("not before I'm up", !shown("#zyn-ask"));
click('#min-list li[data-item-id="wake"] .check-box');
eq("asks after I'm up", text("#zyn-ask .growth-text"), "Yesterday: 4 pouches. Right?");
eq("two answers", chips("#zyn-ask"), ["Yes", "Fix it"]);
const before = totalLine();
clickText("Yes", $("#zyn-ask"));
eq("Yes confirms it", totals(), { [WED]: 4 });
check("the line goes", !shown("#zyn-ask"));
eq("the day counts the same either way", totalLine(), before);
clickText("Undo", app().document.body);
eq("Undo", totals(), {});
check("and it asks again", shown("#zyn-ask"));
clickText("Fix it", $("#zyn-ask"));
eq("starts from the logged number", $("#zyn-ask input").value, "4");
for (const bad of ["", "-1", "2.5", "100"]) fix("#zyn-ask", bad);
eq("junk isn't saved", totals(), {});
$("#zyn-ask input").focus();
$("#zyn-ask input").value = "7";
app().minuteTick();
eq("the minute refresh leaves typing alone", ($("#zyn-ask input") || {}).value, "7");
fill("#zyn-ask input", "7");
$("#zyn-ask input").blur(); // the keyboard's Done button
app().minuteTick();
eq("typed text survives a refresh", $("#zyn-ask input").value, "7");
fix("#zyn-ask", "6");
eq("fixed", totals(), { [WED]: 6 });
await open(THU, { ...wokeUp, "coach-habit-log": pouches(WED, 1) });
eq("one", text("#zyn-ask .growth-text"), "Yesterday: 1 pouch. Right?");
await open(THU, wokeUp);
eq("none", text("#zyn-ask .growth-text"), "Yesterday: 0 pouches. Right?");
clickText("Yes", $("#zyn-ask"));
eq("a zero gets confirmed", totals(), { [WED]: 0 });

// ---- The bars ----
await open(THU, {
  "coach-pouch-totals": { "2027-01-05": 4, "2027-01-04": 7 },
  "coach-habit-log": [...pouches("2027-01-01", 2), ...pouches(WED, 5), ...pouches(THU, 3)],
}, "habits-panel");
const bars = () => $$("#pouch-week > li");
const bar = (date) => bars().find((li) => li.dataset.date === date);
const num = (date) => bar(date).querySelector(".pouch-num").textContent;
const width = (date) => bar(date).querySelector(".pouch-bar-fill").style.width;
eq("today and the 7 days before", [bars().length, bars()[0].dataset.date, bars()[7].dataset.date], [8, "2026-12-31", THU]);
check("today can't be confirmed yet", !bar(THU).querySelector("button") && bar(THU).textContent.includes("Today"));
eq("numbers", [num("2027-01-05"), num("2027-01-04"), num(WED), num("2027-01-03"), num(THU)], ["4/6", "7/6", "Confirm 5", "Add", "3/6"]);
eq("no bar for a day that isn't tracked", [width("2027-01-05"), width(WED), width("2027-01-03")], ["50%", "0%", "0%"]);
const tile = (label) => $$("#habit-stats .stat-tile").find((t) => t.querySelector(".stat-label").textContent === label).querySelector(".stat-value").textContent;
const avoided = Number(tile("Pouches avoided"));
click("button", bar("2027-01-03"));
fix("#pouch-week", "0");
eq("a blank day set to zero", [totals()["2027-01-03"], num("2027-01-03")], [0, "0/0"]);
eq("it adds to pouches avoided", Number(tile("Pouches avoided")), avoided + 8);
click("button", bar(WED));
eq("a logged day starts from its count", $("#pouch-week input").value, "5");
fix("#pouch-week", "5");
eq("confirmed", num(WED), "5/6");
click("button", bar(WED));
fix("#pouch-week", "6");
eq("and can be changed again", totals()[WED], 6);
clickText("Undo", app().document.body);
eq("Undo goes back to the last confirmed number", totals()[WED], 5);
check("rows are easy to tap", bar(WED).querySelector("button").offsetHeight >= 40, bar(WED).querySelector("button").offsetHeight);
clickText("Savings", $("#progress-seg"));
clickText("All time", $("#savings-view-range"));
const zynLine = () => $('#savings-view .savings-row[data-cat="zyn"] .savings-row-line').textContent;
const was = parseInt(zynLine(), 10);
app().savePouchTotal(WED, 0);
eq("the open Savings view follows", parseInt(zynLine(), 10), was + 5);
clickText("Habits", $("#progress-seg"));

// ---- Nicotine-free days and the best week ----
eq("not at zero: no number", tile("Nicotine-free days"), "–");
eq("lowest week starts at his best", $$("#bests-stats .stat-tile").map((t) => t.textContent).at(-1), "3 a dayLowest Zyn week");
await open("2027-01-14", { "coach-taper-steps": [S6, ZERO], "coach-pouch-totals": { "2027-01-11": 0, "2027-01-12": 0 } }, "habits-panel");
eq("a blank day adds nothing", tile("Nicotine-free days"), "2");
click("button", bar("2027-01-13"));
fix("#pouch-week", "0");
eq("confirming a zero adds one", tile("Nicotine-free days"), "3");

// Final screenshot: the bars with a day open.
await open(THU, { "coach-pouch-totals": { "2027-01-05": 4, "2027-01-04": 7 }, "coach-habit-log": [...pouches(WED, 5), ...pouches(THU, 3)] }, "habits-panel");
click("button", bar(WED));
