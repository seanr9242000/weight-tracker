// Batch 2 step 4: "How's the ankle?" and Injury mode's safe sessions.
const plan = { [app().weekDates(today)[0]]: { games: {}, tipoffs: {}, train: [today], confirmed: {} } };
const both = { now: "fine", morning: "fine" };
const base = { "coach-started-at": "0", "coach-loop-start": day(-30), "coach-sessions-start": day(-30), "coach-injury": null, "coach-weeks": {},
  "coach-taper-steps": [{ from: "2027-01-04", allowance: 6, firstPouch: 30 }],
  "coach-season": { start: "2020-01-07", weeks: 8, gameDays: [2], playoffsUntil: false } };
const played = (d) => ({ id: `s${d}`, date: d, at: 1, kind: "play" });
const up = { [`${today}|wake`]: { status: "done", at: Date.now() } };
const box = () => $("#ankle-ask");
const asks = () => !box().hidden && box().textContent.includes("How's the ankle");
const row = (kind) => $(`#train-sheet [data-kind="${kind}"]`);
const kinds = () => $$("#train-sheet .train-row").map((r) => r.dataset.kind);
const advice = () => ($("#train-advice").hidden ? "" : $("#train-advice").textContent);

// Right after training.
await reload(base);
check("nothing to ask", box().hidden);
click("#train-btn");
eq("no advice", advice(), "");
clickText("I played", row("play"));
check("asks after play", asks());
check("below the minimum, in its card", Boolean($("#min-list").compareDocumentPosition(box()) & 4) && Boolean(box().closest("#min-card")));
eq("three answers", $$("button", box()).map((b) => b.textContent), ["Fine", "A bit sore", "Swollen or painful"]);
clickText("Fine", box());
check("Fine closes it", box().hidden);
eq("saved", ls("coach-ankle").days, { [today]: { now: "fine" } });
click("#toast-undo");
check("Undo asks again", asks());
clickText("A bit sore", box());
check("sore: take it easier", box().textContent.includes("Make the next one easier.") && !asks());
click("#train-btn");
check("and in the sheet", advice().includes("Make the next one easier."), advice());
check("nothing is locked", $$("#train-sheet button").every((b) => !b.disabled) && kinds().length === 4);
clickText("Already did it", row("conditioning"));
check("one question a day", !asks());
clickText("Close", $("#train-sheet"));

// The next morning, once he's up.
await reload({ ...base, "coach-sessions": [played(day(-1))], "coach-ankle": { from: null, days: { [day(-1)]: { now: "fine" } } } });
check("not before he's up", box().hidden);
await reload({ ...base, "coach-sessions": [played(day(-1))], "coach-checkins": up });
check("asks about yesterday", asks() && box().textContent.includes("yesterday"));
clickText("Swollen or painful", box());
eq("saved on yesterday", ls("coach-ankle").days, { [day(-1)]: { morning: "swollen" } });
check("rest and PT", box().textContent.includes("Rest it and check with your PT"));
click("#train-btn");
check("in the sheet too", advice().includes("Rest it and check with your PT"));
check("still nothing locked", $$("#train-sheet button").every((b) => !b.disabled) && kinds().length === 4);
click("#train-close");
clickText("Turn on Injury mode", box());
check("the form is open and can be seen", !$("#injury-form").hidden && $("#injury-form").getBoundingClientRect().height > 0);
eq("filled in", [$("#injury-part").value, $("#injury-start").value], ["ankle", today]);
fill("#injury-until", day(14));
$("#injury-form").requestSubmit();
check("then it stops asking and advising", box().hidden);

// A recent injury doesn't lend its old start date.
await reload({ ...base, "coach-sessions": [played(day(-1))], "coach-checkins": up, "coach-injury": { part: "wrist", start: day(-40), until: day(-5), note: "Splint", pt: [] } });
clickText("Swollen or painful", box());
clickText("Turn on Injury mode", box());
eq("a fresh one", [$("#injury-part").value, $("#injury-start").value, $("#injury-note").value], ["ankle", today, ""]);

// It stops after 6 fine days, and the Injury card can restart it.
const six = Object.fromEntries([3, 5, 7, 9, 11, 13].map((n) => [day(-n), both]));
await reload({ ...base, "coach-sessions": [played(today)], "coach-ankle": { from: null, days: six } });
check("stopped", box().hidden);
check("the card says so", !$("#ankle-stopped").hidden && $("#ankle-stopped").textContent.includes("6"));
click("#ankle-again");
check("Ask again", asks() && $("#ankle-stopped").hidden);
eq("its answers are kept", Object.keys(ls("coach-ankle").days).length, 6);

// A hurt ankle: only the safe kinds, and they all count.
const hurt = (part) => ({ ...base, "coach-weeks": plan, "lift-plan": { mode: "full", days: {} }, "coach-injury": { part, start: day(-2), until: day(20), note: "", pt: [] } });
await reload(hurt("ankle"));
check("the planned item says what's safe", $('#plan-list li[data-item-id="train"]').textContent.includes("ankle-safe legs"));
click("#train-btn");
eq("safe kinds", [...kinds()].sort(), ["conditioning", "lift", "pt"]);
eq("easy cardio", $(".weekly-label", row("conditioning")).textContent, "Easy cardio");
clickText("Did them", row("pt"));
check("no ankle question while it's hurt", box().hidden);
click("#train-btn");
clickText("Already did it", row("conditioning"));
eq("saved as easy", ls("coach-sessions").map((s) => [s.kind, Boolean(s.easy)]), [["pt", false], ["conditioning", true]]);
click("#train-btn");
clickText("Start · Upper A", row("lift"));
eq("days while it's hurt", $$("#workout-day option").map((o) => o.textContent), ["Upper A", "Safe legs A", "Upper B", "Safe legs B"]);
fill("#workout-day", "safeA");
check("ankle-safe, no prep", ls("lift-active").exercises[0].exId === "leg-extension" && !ls("lift-active").exercises.some((e) => e.prep));
fill($(".set-w", $(".workout-ex")), "50");
fill($(".set-reps", $(".workout-ex")), "10");
click(".set-check", $(".workout-ex"));
click("#workout-stop");
clickText("Finish", $("#workout-finish"));
eq("all three count", $("#session-line").textContent, "3 sessions · Full week");

// Any other part keeps his plan, without the prep.
await reload(hurt("wrist"));
click("#train-btn");
check("works around it", row("lift").textContent.includes("Work around your wrist"));
clickText("Start · Full A", row("lift"));
eq("his plan, no prep", [ls("lift-active").day, ls("lift-active").exercises.length], ["fullA", 5]);
check("the note is there", $("#workout-note").textContent.includes("Work around your wrist"));

// Turning Injury mode on or off updates Lifts on the spot.
await reload({ ...hurt("ankle"), "lift-sessions": [{ id: "a", date: day(-1), day: "upperA", start: 1, end: 2, exercises: [] }] });
check("Lifts has the safe day", $("#lift-next").textContent.includes("Safe legs A"), $("#lift-next").textContent);
app().confirm = () => true;
click("#injury-end-btn");
check("back to his plan", $("#lift-next").textContent.includes("Full A"), $("#lift-next").textContent);
