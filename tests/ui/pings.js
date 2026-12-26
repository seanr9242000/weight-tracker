// Batch 2 step 1: which pings are queued, how often they repeat, and the
// four switches on the Reminders card.
const seed = { "coach-loop-start": "2026-01-01", "coach-injury": null, "coach-reminders-on": "1" };
const rows = () => app().pingRows(today);
const mins = (r) => (Date.parse(r.stop_at) - Date.parse(r.due_at)) / 60000;
const names = ["meals", "water", "habits", "sleep"];
const boxes = () => names.map((n) => $(`#ping-groups input[data-group="${n}"]`));

await reload(seed);
const days = rows().map((r) => r.day).sort();
check("the queue spans at most 30 days", days[0] === today && days.at(-1) <= day(29), `${days[0]} to ${days.at(-1)}`);
eq("the last nudge is on day 28", days.at(-1), day(28));
const wake = rows().find((r) => r.item_id === "wake" && r.day === day(1));
eq("I'm up repeats once: a 20 minute window", mins(wake), 20);
const wakeItem = app().scheduleFor(day(1)).find((i) => i.id === "wake");
eq("I'm up pings 10 minutes after wake time", Date.parse(wake.due_at), new Date(`${day(1)}T${wakeItem.time}`).getTime() + 600000);
eq("each row is unique per day", new Set(rows().map((r) => `${r.day}|${r.item_id}`)).size, rows().length);
check("nothing repeats past 10:45 PM", rows().every((r) => mins(r) <= 5 || Date.parse(r.stop_at) <= new Date(`${r.day}T22:45`).getTime()));

check("switches show while reminders are on", !$("#ping-groups").hidden);
eq("all four are off", boxes().map((b) => b.checked), [false, false, false, false]);
eq("labels", $$("#ping-groups label").map((l) => l.textContent.trim()), ["Meals", "Water checks", "Habits", "Sleep"]);
check("no lunch ping yet", !rows().some((r) => r.item_id === "lunch"));
click(boxes()[0]);
check("Meals adds lunch", rows().some((r) => r.item_id === "lunch"));
check("and only meals", !rows().some((r) => r.item_id.startsWith("water-") || r.item_id === "lights-out"));
const kept = ls("coach-ping-groups");
eq("saved", kept, { meals: true, water: false, habits: false, sleep: false });
await reload({ ...seed, "coach-ping-groups": kept });
eq("still on after a reload", boxes().map((b) => b.checked), [true, false, false, false]);
click(boxes()[0]);
check("off again", !rows().some((r) => r.item_id === "lunch"));

await reload({ ...seed, "coach-reminders-on": "0" });
check("switches hide while reminders are off", $("#ping-groups").hidden);

// Reminders are on here, so make sure the harness stops server calls.
eq("no call reaches the real Supabase project", await app().fetch(`${app().eval("SUPABASE_URL")}/auth/v1/signup`).catch((e) => e.message), "blocked in tests");

// Tapping the evening nudge just opens Today.
await reload(seed, "today-panel", "item=comeback");
eq("comeback opens Today with the minimum", $$("#min-list li").length, 2);
await reload(seed);
$("#reminders-card").scrollIntoView();
