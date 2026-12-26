// Upgrading a phone that last ran v39, with an old taper and gaps: the new
// taper waits for January 4 (or asks, if that has passed), and nothing
// logged before today changes.
const done = { status: "done", at: 1 };
const v39 = {
  "coach-loop-start": day(-20), "coach-injury": null, "coach-taper-start": "2026-10-12", "coach-doctor-note-dismissed": "1",
  "coach-checkins": { [`${day(-1)}|wake`]: done, [`${day(-1)}|weigh`]: done, [`${day(-4)}|wake`]: done, [`${day(-1)}|brush-am`]: done },
  "coach-habit-log": [-1, -1, -3, -30, -30, -30].map((n, i) => ({ id: `h${i}`, type: "pouch", date: day(n), at: Date.parse(`${day(n)}T09:00`) + i })),
  "weight-tracker-entries": [{ id: "w1", date: day(-4), weight: 203, unit: "lbs" }],
  "coach-season": { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null },
};
const raw = (key) => app().localStorage.getItem(key);
const again = () => new Promise((r) => { f.onload = () => setTimeout(r, 400); f.src = "/__preview/app?r=" + Math.random(); });
const beforeStart = today <= "2027-01-04";
const SEEDED = [{ from: "2027-01-04", allowance: 6, firstPouch: 30 }];
const asks = () => $("#zyn-ask").textContent.includes("Which number are you on now?");
function upgraded(label) {
  for (const key of ["coach-checkins", "coach-habit-log", "weight-tracker-entries"]) eq(`${label}: ${key} unchanged`, raw(key), JSON.stringify(v39[key]));
  eq(`${label}: savings still count from the old start`, raw("coach-taper-start"), "2026-10-12");
  eq(`${label}: confirming starts today`, raw("coach-tracked-from"), today);
  eq(`${label}: steps`, ls("coach-taper-steps"), beforeStart ? SEEDED : null);
  eq(`${label}: asks only after January 4`, asks(), !beforeStart);
  eq(`${label}: days shown up`, $("#total-line").textContent, "2 days shown up");
  eq(`${label}: only logged days are tracked`, app().trackedNow(), { [day(-30)]: 3, [day(-3)]: 1, [day(-1)]: 2 });
  eq(`${label}: the note is there`, $$("#habit-progress .zyn-note").length, 1);
}

await reload(v39);
upgraded("upgrade");
eq("no totals made up", raw("coach-pouch-totals"), null);

// A second open is not a second upgrade.
app().localStorage.setItem("coach-tracked-from", day(-2));
await again();
eq("the tracked date is set once", raw("coach-tracked-from"), day(-2));
eq("yesterday now needs confirming", app().trackedNow()[day(-1)], undefined);

// Restoring a v39 backup onto a phone already on v40.
await reload({ "coach-tracked-from": day(-9), "coach-taper-steps": [{ from: day(-9), allowance: 2, firstPouch: "lunch" }], "coach-pouch-totals": { [day(-3)]: 9 }, "coach-zyn-note": "1" });
const keys = Object.fromEntries(Object.entries(v39).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
const made = app().collectBackup(app().localStorage, 1);
app().applyBackup(app().localStorage, { ...made, keys });
await again();
upgraded("restored");

// A v40 backup brings the steps and totals back as they were.
const v40 = { ...v39, "coach-tracked-from": day(-5), "coach-taper-steps": SEEDED, "coach-pouch-totals": { [day(-1)]: 0 } };
await reload(v40);
const full = app().collectBackup(app().localStorage, 1);
await reload({});
app().applyBackup(app().localStorage, full);
await again();
eq("v40 backup: steps, totals and date", [ls("coach-taper-steps"), ls("coach-pouch-totals"), raw("coach-tracked-from")], [SEEDED, { [day(-1)]: 0 }, day(-5)]);
