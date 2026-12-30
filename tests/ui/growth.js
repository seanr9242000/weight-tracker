// Growing the minimum (v39): after 14 days with 10+ shown up, Today offers
// one more item; one that isn't sticking can go back under More.
const up = (d) => ({ [`${d}|wake`]: { status: "done", at: 1 }, [`${d}|weigh`]: { status: "done", at: 1 } });
const days = (n) => Object.assign({}, ...Array.from({ length: n }, (_, i) => up(day(-1 - i))));
const seed = {
  "coach-injury": null, "coach-loop-start": day(-14), "coach-weeks": {}, "coach-reminders-on": "1",
  "coach-season": { start: "2020-01-07", weeks: 8, gameDays: [2], playoffsUntil: false },
  "coach-visits": { last: today, welcome: null }, "coach-checkins": days(11),
};
const ids = (sel) => $$(`${sel} li`).map((li) => li.dataset.itemId);
const offer = () => $("#growth-offer");
const buttons = () => $$("button", offer()).map((b) => b.textContent);
const lunchAdded = (n) => ({ items: [{ id: "lunch", added: day(-n) }], lastOffer: day(-n) });

// The offer.
await reload(seed);
check("the offer shows", !offer().hidden);
check("copy", offer().textContent.startsWith("You showed up 11 of the last 14 days. Want to add one thing?"), offer().textContent);
eq("choices", buttons(), ["Morning shake", "Log lunch", "First water check", "Close the food log", "Not yet"]);
check("lunch starts under More", ids("#checklist").includes("lunch") && !ids("#min-list").includes("lunch"));
app().renderToday();
check("it waits for an answer", !offer().hidden && ls("coach-growth") === null);

// Adding one.
clickText("Log lunch", offer());
eq("lunch joins the minimum", ids("#min-list"), ["wake", "weigh", "lunch"]);
check("and leaves More", !ids("#checklist").includes("lunch"));
check("the offer goes away", offer().hidden);
eq("stored", ls("coach-growth"), { items: [{ id: "lunch", added: today }], lastOffer: today });
check("it pings with Meals off", app().pingRows(today).some((r) => r.item_id === "lunch" && r.day === day(7)));
click(".check-box", item("I'm up"));
app().setCheckin(today, "weigh", { status: "done", at: 1 });
app().renderToday();
eq("the day counts with lunch open", $("#total-line").textContent, "12 days shown up");
check("lunch is still open", !ls("coach-checkins")[`${today}|lunch`]);
click("#more-toggle");
click("#edit-day-btn");
check("Edit day can remove it", Boolean($('#min-list li[data-item-id="lunch"] .delete-btn')));
click("#edit-day-btn");

// The first water check is a different item each day.
await reload(seed);
const firstWater = ids("#checklist").find((id) => id.startsWith("water-"));
clickText("First water check", offer());
eq("only the first water check moves up", ids("#min-list").filter((id) => id.startsWith("water-")), [firstWater]);
const growth = ls("coach-growth");
const laterWater = ids("#checklist").find((id) => id.startsWith("water-"));
await reload({ ...seed, "coach-growth": growth }, "today-panel", `item=${firstWater}`);
await wait(200);
check("its reminder leaves More closed", $("#more-body").hidden && Boolean($("#min-list .water-panel")));
await reload({ ...seed, "coach-growth": growth }, "today-panel", `item=${laterWater}`);
await wait(200);
check("a later check's reminder opens More", !$("#more-body").hidden);

// Not yet.
await reload(seed);
clickText("Not yet", offer());
check("Not yet hides it", offer().hidden);
eq("and stores today", ls("coach-growth"), { items: [], lastOffer: today });
eq("nothing added", ids("#min-list"), ["wake", "weigh"]);

// Taking one off.
await reload({ ...seed, "coach-growth": lunchAdded(14) });
check("asks to keep it lighter", offer().textContent.startsWith("Want to keep it lighter? Log lunch can go back under More."), offer().textContent);
eq("two answers", buttons(), ["Take it off", "Keep it"]);
clickText("Take it off", offer());
check("lunch is back under More", ids("#checklist").includes("lunch") && !ids("#min-list").includes("lunch"));
eq("stored after taking it off", ls("coach-growth"), { items: [], lastOffer: today });
check("offer gone", offer().hidden);
await reload({ ...seed, "coach-growth": lunchAdded(14) });
clickText("Keep it", offer());
check("kept", offer().hidden && ids("#min-list").includes("lunch"));
eq("asks again in two weeks", ls("coach-growth"), { items: [{ id: "lunch", added: day(-14) }], lastOffer: today });

// Holding: offers another, without the one he has.
const lunches = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`${day(-n)}|lunch`, { status: "done", at: 1 }]));
await reload({ ...seed, "coach-growth": lunchAdded(14), "coach-checkins": { ...days(11), ...lunches } });
eq("offers another", buttons(), ["Morning shake", "First water check", "Close the food log", "Not yet"]);

// Too soon, and a thin two weeks.
await reload({ ...seed, "coach-loop-start": day(-13) });
check("13 days in: no offer", offer().hidden);
await reload({ ...seed, "coach-checkins": days(9) });
check("9 of 14: no offer", offer().hidden);

// Final screenshot: the offer.
await reload(seed);

// Special days are passed over, so it says which 14 it counted.
await reload({ ...seed, "coach-loop-start": day(-16), "coach-special": [{ start: day(-3), end: day(-2), reason: "Trip", noScale: false }], "coach-checkins": days(16) });
check("14 regular days", offer().textContent.startsWith("You showed up 14 of the last 14 regular days."), offer().textContent);
