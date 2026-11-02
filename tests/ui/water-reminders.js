// Step D: generated "Water check" items, their panel, auto check-off, the
// pings, Edit day, and the schedule score ignoring them. The real clock
// decides which checks are due, so expectations come from the schedule.
const seed = { "coach-started-at": "0", "coach-injury": null, "weight-tracker-entries": [{ id: "w", date: today, weight: 200 }] };
const water = () => app().scheduleFor(today).filter((i) => i.kind === "water");
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const rowFor = (id) => $$("#checklist li").find((li) => li.dataset.itemId === id);
const boxOf = (id) => $(".check-box", rowFor(id));
const waterSum = () => (ls("water-log") || []).reduce((a, e) => a + e.oz, 0); // waterLog is a const, not a window property
const doneWater = () => Object.entries(ls("coach-checkins") || {}).filter(([k, v]) => k.startsWith(`${today}|water-`) && v.status === "done").map(([k]) => k.split("|")[1]);

await reload(seed);
const ids = water().map((i) => i.id);
const wake = app().scheduleFor(today).find((i) => i.id === "wake");
check("water checks are generated", ids.length >= 3, ids.join());
eq("first check is an hour after wake", mins(water()[0].time), mins(wake.time) + 60);
eq("then every two hours", water().slice(1).map((w, i) => mins(w.time) - mins(water()[i].time)), water().slice(1).map(() => 120));
check("none after 8 PM", water().every((w) => w.time <= "20:00"), water().map((w) => w.time).join());
check("title and pace note", water().every((w) => w.title === "Water check" && /^Aim for ~\d+ oz by now$/.test(w.note)));
eq("all rendered, droplet kind", $$('#checklist li[data-kind="water"]').length, ids.length);
eq("never tagged Missed", $$('#checklist li[data-kind="water"] .missed-tag').length, 0);

// Score and total ignore the checks.
const plain = app().scheduleFor(today).filter((i) => i.kind !== "water");
const subText = $("#today-sub").textContent;
check("header total excludes water", subText.endsWith(`${plain.length} total`) || subText === `${plain.length} items today`, subText);

// Pings: one per check, no repeats.
const rows = app().pingRows(today).filter((r) => r.day === today && r.item_id.startsWith("water-"));
eq("a ping row per check", rows.length, ids.length);
check("each pings once (stop_at = due_at + 1 min)", rows.every((r) => Date.parse(r.stop_at) - Date.parse(r.due_at) === 60000));
check("push title and body", rows.every((r) => r.title === "Water check" && /^Aim for ~\d+ oz by now$/.test(r.body)));

// The panel opens from the check box and closes again.
click(boxOf(ids[0]));
check("panel opens", !!$(".water-panel", rowFor(ids[0])));
eq("panel states the target for that time", $(".water-panel-line", rowFor(ids[0])).textContent, `Should be at ~${water()[0].oz} oz by now`);
check("panel shows logged so far", /^Logged so far: 0 of \d+ oz$/.test($(".water-panel-sub", rowFor(ids[0])).textContent), $(".water-panel-sub", rowFor(ids[0])).textContent);
eq("input starts at today's total", $(".water-panel input", rowFor(ids[0])).value, "0");
check("no tumbler buttons in the panel", !$(".water-panel .chip"));
click(boxOf(ids[0]));
check("panel closes on a second tap", !$(".water-panel"));

// Auto check-off: the latest due check, then the next-latest.
const dueNow = () => water().filter((w) => mins(w.time) <= app().minutesNow()).map((w) => w.id);
const due0 = dueNow();
const logTotal = (id, oz) => {
  if (!$(".water-panel", rowFor(id))) click(boxOf(id)); // a panel left open stays open
  fill($(".water-panel input", rowFor(id)), String(oz));
  $(".water-panel-form", rowFor(id)).requestSubmit();
};
logTotal(ids[0], 8);
eq("water log gets the difference", ls("water-log").map((e) => e.oz), [8]);
eq("one entry ticks only the latest due check", doneWater(), due0.length ? [due0.at(-1)] : []);
logTotal(ids.find((id) => !doneWater().includes(id)), 16); // not one already ticked, or the tap would undo it
eq("running total, not a second 16", ls("water-log").map((e) => e.oz), [8, 8]);
eq("a second entry ticks the next-latest", doneWater().sort(), due0.slice(-2).sort());
const before = JSON.stringify(ls("coach-checkins"));
app().undoWater(today);
eq("undo keeps the ticks", JSON.stringify(ls("coach-checkins")), before);
app().setWaterTotal(today, 30);
const afterRaise = JSON.stringify(ls("coach-checkins"));
app().setWaterTotal(today, 12);
eq("a lower total corrects the log", waterSum(), 12);
eq("a lower total ticks nothing", JSON.stringify(ls("coach-checkins")), afterRaise);
app().setWaterTotal(today, NaN);
app().setWaterTotal(today, 9999);
eq("junk and huge totals are ignored", waterSum(), 12);

// Reaching the goal ticks every remaining check, due or not.
const goal = app().waterGoalFor(today);
await reload({ ...seed, "water-log": [{ id: "a", at: Date.now(), date: today, oz: goal - 8 }] });
app().setWaterTotal(today, goal);
eq("goal ticks all of today's checks", doneWater().sort(), ids.slice().sort());

// A skipped check is never overwritten.
await reload({ ...seed, "coach-checkins": { [`${today}|${ids[0]}`]: { status: "skipped", reason: "Busy", at: 1 } } });
app().addWater(today, goal);
eq("skipped check untouched", ls("coach-checkins")[`${today}|${ids[0]}`].status, "skipped");

// Edit day: remove one, move one.
await reload({ ...seed, "coach-overrides": { [today]: { removed: [ids[0]], moved: { [ids[1]]: "13:05" }, added: [] } } });
check("removed check is gone", !water().some((w) => w.id === ids[0]));
eq("moved check keeps its id at the new time", water().find((w) => w.id === ids[1]).time, "13:05");

// A wake moved to late evening leaves no checks (nothing-due logging is covered in coach-core).
await reload({ ...seed, "coach-overrides": { [today]: { removed: [], moved: { wake: "23:00" }, added: [] } } });
eq("a late wake means no checks", water().length, 0);

// Targets: interval and end time.
await reload(seed);
tab("food-panel");
click("#food-settings-btn");
eq("fields default to 120 min and 20:00", [$("#fs-water-every").value, $("#fs-water-until").value], ["120", "20:00"]);
fill("#fs-water-every", "180");
fill("#fs-water-until", "18:00");
$("#food-settings-form").requestSubmit();
eq("saved with the water settings", [ls("food-settings").water.every, ls("food-settings").water.until], [180, "18:00"]);
tab("today-panel");
eq("checks follow the interval", water().slice(1).map((w, i) => mins(w.time) - mins(water()[i].time)), water().slice(1).map(() => 180));
check("checks stop by the new end time", water().every((w) => w.time <= "18:00"), water().map((w) => w.time).join());
eq("rendered list matches", $$('#checklist li[data-kind="water"]').length, water().length);
const synced = app().pingRows(today).filter((r) => r.day === today && r.item_id.startsWith("water-")).length;
eq("pings follow the new list", synced, water().length);

// A blank interval falls back to 120 and nothing hangs. (A typed 0 is stopped by the field's min="30" before it can save; coach-core covers 0 and junk.)
tab("food-panel");
click("#food-settings-btn");
fill("#fs-water-every", "");
fill("#fs-water-until", "");
$("#food-settings-form").requestSubmit();
tab("today-panel");
eq("blank interval falls back to 120", water().slice(1).map((w, i) => mins(w.time) - mins(water()[i].time)), water().slice(1).map(() => 120));
check("blank end time falls back to 20:00", water().at(-1).time <= "20:00" && mins(water().at(-1).time) > 20 * 60 - 120);

// Already on pace: Save with the same total still answers the check.
await reload({ ...seed, "coach-overrides": { [today]: { removed: [], moved: { wake: "00:10" }, added: [] } }, "water-log": [{ id: "p", at: Date.now(), date: today, oz: 40 }] });
const early = water()[0].id;
click(boxOf(early));
$(".water-panel-form", rowFor(early)).requestSubmit();
eq("Save at the same total ticks that check", doneWater(), [early]);
eq("and logs nothing", waterSum(), 40);

// End state for the screenshot: panel open on the first check.
await reload(seed);
click(boxOf(ids[0]));
