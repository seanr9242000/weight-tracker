// Batch 2 step 3: weights from the scale. The server is stubbed before
// the app's deferred scripts run, so nothing here reaches Supabase. Run with --budget 120000.
const TOKEN = "ab".repeat(24);
const base = { "coach-loop-start": "2026-01-01", "coach-injury": null };
const linked = { ...base, "coach-scale-token": TOKEN };
let calls, inbox, linkFails, rowsFail, removeFails;
const reset = () => { calls = []; inbox = []; linkFails = rowsFail = removeFails = false; };
const stub = {
  async link(token) { calls.push(["link", token]); if (linkFails) throw new Error("offline"); },
  async rows() { calls.push(["rows"]); if (rowsFail) throw new Error("offline"); return JSON.parse(JSON.stringify(inbox)); },
  async remove(times) {
    calls.push(["remove", times, (ls("weight-tracker-entries") || []).length]);
    if (removeFails) throw new Error("offline");
    inbox = inbox.filter((r) => !times.includes(r.measured_at));
  },
};
// Loads a copy of the page whose first script installs the stub, so even
// the launch import can't reach the real server.
window.scaleStub = stub;
const page = (await (await fetch("/__preview/app")).text()).replace(/<head>/, "<head><script>window.scaleRemote = parent.scaleStub;<\/script>");
const open = async (seed, tabId) => {
  applySeed(seed, tabId || p.get("tab"));
  await new Promise((resolve) => {
    f.onload = () => setTimeout(resolve, 400);
    f.srcdoc = page + `<!-- ${Math.random()} -->`;
  });
  if (app().scaleRemote !== stub) throw new Error("server stub not in place");
  await wait(100);
};
const again = async () => { const s = { ...app().localStorage }; await open(s, s["weight-tracker-active-tab"]); };
const at = (d, hhmm) => new Date(`${d}T${hhmm}:00`).toISOString();
const row = (d, hhmm, extra) => ({ measured_at: at(d, hhmm), day: d, weight_lb: 205.9, body_fat_pct: null, lean_mass_lb: null, ...extra });
const entries = () => ls("weight-tracker-entries") || [];
const names = () => calls.map((c) => c[0]);
const minWeigh = () => $$("#min-list li").find((li) => li.textContent.includes("Weigh in"));
const typeIt = () => byText("Didn't come through? Type it", $("#min-list"));

// Not set up: no server calls.
reset();
inbox = [row(today, "00:01")];
await open(base);
eq("no token, no calls", [names(), entries().length], [[], 0]);
check("no type-it line before setup", !typeIt());

// Yesterday's weight, imported on launch.
reset();
inbox = [row(day(-1), "08:05")];
await open({ ...linked, "coach-checkins": { [`${day(-1)}|wake`]: { status: "done", at: 1 }, [`${day(-1)}|weigh`]: { status: "skipped", reason: "Forgot", at: 1 } } });
eq("launch links the same token, reads, then deletes", names(), ["link", "rows", "remove"]);
eq("linked with the kept token", calls[0][1], TOKEN);
eq("saved before it was deleted", calls[2][2], 1);
eq("entry", entries().map(({ id, ...e }) => e), [{ date: day(-1), weight: 205.9, unit: "lbs", at: Date.parse(at(day(-1), "08:05")), source: "scale" }]);
eq("ticks its own date, over a skip", ls("coach-checkins")[`${day(-1)}|weigh`], { status: "done", at: Date.parse(at(day(-1), "08:05")) });
eq("not today's", ls("coach-checkins")[`${today}|weigh`], undefined);
eq("yesterday counts", $("#total-line").textContent, "1 day shown up");
check("today can still be typed", Boolean(typeIt()));
click(typeIt());
check("it opens the typing form", Boolean($("#min-list form.weigh-inline")));

// Today's, while the app is open.
inbox = [row(today, "00:01", { body_fat_pct: 22.3, lean_mass_lb: 160.1 })];
await app().importScaleWeights();
eq("today ticked", ls("coach-checkins")[`${today}|weigh`].status, "done");
check("the item shows done and the line goes away", !typeIt() && !$("#min-list form.weigh-inline"));
eq("toast", $("#toast-text").textContent, "205.9 lb from the scale");

// Deleting the entry, then the Shortcut sends it again.
app().localStorage.setItem("weight-tracker-entries", "[]");
inbox = [row(today, "00:01")];
await app().importScaleWeights();
eq("deleted stays deleted, inbox cleared", [entries(), inbox], [[], []]);

// The network drops between saving and deleting the row.
reset();
removeFails = true;
inbox = [row(today, "00:01")];
await open(linked);
eq("saved even so", entries().length, 1);
removeFails = false;
await again();
eq("the next open adds nothing", [entries().length, inbox.length], [1, 0]);

// Two at once share one import; offline changes nothing.
reset();
await open(linked);
calls = [];
await Promise.all([app().importScaleWeights(), app().importScaleWeights()]);
eq("one import at a time, linked once per launch", names(), ["rows"]);
rowsFail = true;
inbox = [row(today, "00:01")];
await app().importScaleWeights();
eq("offline: nothing changes", [entries(), app().localStorage.getItem("coach-scale-token")], [[], TOKEN]);

rowsFail = false;

// Opened before the Shortcut finished: it shows up without leaving the app.
reset();
await open(linked);
inbox = [row(today, "00:01")];
await wait(21000);
eq("checks again while today has no weight", entries().length, 1);
calls = [];
await wait(21000);
eq("then stops checking", names(), []);

// A ping sync brings the weight in first, so it can't send "pending" over
// the server's "done".
reset();
await open(linked);
inbox = [row(today, "00:01")];
app().ensureSession = async () => { throw new Error("stubbed"); };
app().localStorage.setItem("coach-reminders-on", "1");
await app().syncPings();
eq("weigh-in done before the pings go up", app().pingRows(today).find((r) => r.item_id === "weigh" && r.day === today).status, "done");

// Another day's weight leaves a half-typed one alone.
reset();
await open(linked);
click(typeIt());
fill("#min-list form.weigh-inline input", "204");
$("#min-list form.weigh-inline input").focus();
inbox = [row(day(-1), "08:05")];
await app().importScaleWeights();
eq("half-typed weight is still there", $("#min-list form.weigh-inline input")?.value, "204");
inbox = [row(today, "00:01")];
await app().importScaleWeights();
check("today's own weight closes the form", !$("#min-list form.weigh-inline"));

// Paused after a restore that didn't finish.
reset();
inbox = [row(today, "00:01")];
await open({ ...linked, "backup-restore-incomplete": "1" });
eq("waits for the restore", [names(), entries().length], [[], 0]);

// Setting up.
reset();
linkFails = true;
await open(base);
check("setup steps hidden before setup", $("#scale-setup").hidden && $("#scale-token-row").hidden);
click("#scale-toggle");
await wait(20);
eq("offline setup stores nothing", [$("#scale-status").textContent, app().localStorage.getItem("coach-scale-token")], ["Couldn't reach the server. Try again when you're online.", null]);
linkFails = false;
click("#scale-toggle");
await wait(20);
const token = app().localStorage.getItem("coach-scale-token");
check("a new token, linked", /^[0-9a-f]{48}$/.test(token) && calls.at(-1)[1] === token);
check("the card shows only the end of it", $("#scale-token").textContent.endsWith(token.slice(-4)) && !$("#scale-card").textContent.includes(token));
eq("nothing in yet", $("#scale-status").textContent, "Linked. No weight has come in yet.");
let copied = null;
Object.defineProperty(app().navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { copied = t; } } });
click("#scale-copy");
await wait(10);
eq("copies the whole token", copied, token);
click("#scale-copy-url");
await wait(10);
check("copies the address, without the token", copied.endsWith("/functions/v1/scale-weight"));

// Reset asks, and keeps the old token if it can't connect.
app().confirm = () => false;
click("#scale-reset");
await wait(20);
eq("no: same token", app().localStorage.getItem("coach-scale-token"), token);
app().confirm = () => true;
linkFails = true;
click("#scale-reset");
await wait(20);
eq("offline: same token", app().localStorage.getItem("coach-scale-token"), token);
linkFails = false;
click("#scale-reset");
await wait(20);
const second = app().localStorage.getItem("coach-scale-token");
check("yes: a new one", second !== token && calls.at(-1)[1] === second);

// Progress: labels and the body-fat trend.
reset();
const e = (n, extra) => ({ id: `e${n}`, date: day(-n), weight: 206 - n / 10, unit: "lbs", ...extra });
await open({ ...base, "weight-tracker-entries": [e(3), e(2, { source: "scale" })] }, "progress-panel");
eq("labels, newest first", $$("#entry-list .entry-source").map((x) => x.textContent), ["from scale", "typed"]);
check("no body-fat card without readings", $("#bodyfat-card").hidden);
await open({ ...base, "weight-tracker-entries": [e(3), e(2, { source: "scale", bodyFat: 22.3, leanMass: 160.1 })] }, "progress-panel");
eq("readings in the row", $("#entry-list .entry-source").textContent, "from scale · 22.3% body fat · 160.1 lb lean");
eq("one reading: a figure, no line", [$("#bodyfat-card").hidden, $("#bodyfat-now").textContent, $("#bodyfat-chart").hidden], [false, "22.3%", true]);
click($("#entry-list .delete-btn"));
check("deleting the last reading hides the card", $("#bodyfat-card").hidden);
await open({ ...base, "weight-tracker-entries": [e(9, { bodyFat: 23.4 }), e(6, { bodyFat: 23 }), e(3), e(2, { source: "scale", bodyFat: 22.3, leanMass: 160.1 })] }, "progress-panel");
eq("trend", [$("#bodyfat-now").textContent, $("#bodyfat-chart").hidden, $("#bodyfat-note").textContent], ["22.3%", false, `Down 1.1 points since ${app().formatDate(day(-9))}.`]);
