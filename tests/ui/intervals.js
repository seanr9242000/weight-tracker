// The interval timer: phases, Pause, Skip, Stop, reopening and saving.
const base = { "coach-loop-start": day(-20), "coach-sessions-start": day(-20), "coach-injury": null, "coach-weeks": {},
  "coach-season": { start: "2020-01-07", weeks: 8, gameDays: [2], playoffsUntil: false } };
const row = (kind) => $(`#train-sheet [data-kind="${kind}"]`);
const start = (kind, label) => { click("#train-btn"); clickText(label, row(kind)); };
const active = () => ls("coach-interval-active");
const shown = () => [$("#interval-name").textContent, $("#interval-time").textContent, $("#interval-round").textContent];
// Pretends `sec` seconds have gone by since the start.
const jump = (sec) => { const a = active(); a.start = Date.now() - sec * 1000; app().localStorage.setItem("coach-interval-active", JSON.stringify(a)); app().tickIntervals(); };
const again = () => reload({ ...app().localStorage });

await reload(base);
start("conditioning", "Start · 8 rounds, 20 min");
check("full screen", !$("#intervals").hidden && $("#train-sheet").hidden);
check("starts with the warm-up", ["5:00", "4:59"].includes(shown()[1]) && shown()[0] === "Warm-up");
jump(300 + 2 * 90 + 5);
eq("round 3", shown(), ["Hard", "0:25", "Round 3 of 8"]);
eq("what's next", $("#interval-next").textContent, "Next: Easy, 1:00");
clickText("Pause", $("#intervals"));
const paused = shown();
await again();
check("reopens after a reload", !$("#intervals").hidden);
eq("still paused at the same second", [shown(), $("#interval-pause").textContent], [paused, "Resume"]);
click("#interval-pause");
eq("runs on from there", [shown()[0], shown()[2], active().pausedAt], ["Hard", "Round 3 of 8", null]);
click("#interval-skip");
eq("Skip goes to the next part", [shown()[0], shown()[2]], ["Easy", "Round 3 of 8"]);

// Minimized.
click("#interval-min");
check("the bar shows", $("#intervals").hidden && !$("#interval-bar").hidden && $("#interval-bar").textContent.startsWith("Conditioning in progress"));
click("#train-btn");
eq("the sheet offers to go back to it", $$("button", row("conditioning")).map((b) => b.textContent), ["Resume timer"]);
click("#train-close");
click("#interval-bar");
check("and reopens it", !$("#intervals").hidden);

// Stopping early.
click("#interval-stop");
eq("asks", $$("#interval-finish button").map((b) => b.textContent), ["Keep going", "Discard", "Count it"]);
clickText("Keep going");
check("keeps going", $("#interval-finish").hidden && Boolean(active()));
click("#interval-stop");
clickText("Count it");
const rec = ls("coach-sessions")[0];
eq("counted, as partial", [rec.kind, rec.partial, rec.rounds, rec.date], ["conditioning", true, 3, today]);
check("closed", $("#intervals").hidden && active() === null && $("#interval-bar").hidden);
eq("one session", $("#session-line").textContent, "1 session this week");

// The end, and a timer left overnight.
await reload(base);
start("conditioning", "Start · 8 rounds, 20 min");
jump(1201);
eq("done", $("#interval-name").textContent, "Done");
check("not saved until he says so", ls("coach-sessions") === null);
clickText("Save", $("#interval-finish"));
eq("saved in full", ls("coach-sessions").map((s) => [s.kind, s.partial, s.rounds]), [["conditioning", undefined, 8]]);
start("play", "10-minute version");
eq("ball handling first", [$("#interval-name").textContent, $("#interval-next").textContent], ["Ball handling", "Next: Form shooting, 5:00"]);
const a = { ...active(), date: day(-1), start: Date.now() - 5 * 3600000 };
app().localStorage.setItem("coach-interval-active", JSON.stringify(a));
await again();
eq("left overnight: done, nothing logged", [$("#interval-name").textContent, ls("coach-sessions").length], ["Done", 1]);
clickText("Save", $("#interval-finish"));
eq("saved on the day it started", ls("coach-sessions").at(-1).date, day(-1));
eq("as a short one", ls("coach-sessions").at(-1).short, true);

// Discard.
await reload(base);
start("conditioning", "10 min brisk walk");
eq("a plain 10 minutes", [shown()[0], shown()[2]], ["Brisk walk", ""]);
click("#interval-stop");
clickText("Discard");
check("nothing logged", ls("coach-sessions") === null && active() === null && $("#intervals").hidden);

// Next week has a round more. Final screenshot: mid-round.
await reload({ ...base, "coach-sessions": [{ id: "c", date: day(-7), at: 1, kind: "conditioning" }] });
start("conditioning", "Start · 9 rounds, 22 min");
jump(300 + 4 * 90 + 8);
eq("round 5 of 9", shown(), ["Hard", "0:22", "Round 5 of 9"]);
