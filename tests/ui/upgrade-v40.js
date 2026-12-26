// Upgrading a phone that last ran v40, with gaps: nothing already logged
// changes, and the scale stays quiet until it's set up.
const done = { status: "done", at: 1 };
const v40 = {
  "coach-loop-start": day(-20), "coach-injury": null, "coach-taper-start": "2026-10-12", "coach-tracked-from": day(-5), "coach-zyn-note": "1",
  "coach-taper-steps": [{ from: "2027-01-04", allowance: 6, firstPouch: 30 }],
  "coach-pouch-totals": { [day(-2)]: 5 },
  "coach-checkins": { [`${day(-1)}|wake`]: done, [`${day(-1)}|weigh`]: { status: "skipped", reason: "Forgot", at: 1 }, [`${day(-4)}|wake`]: done },
  "weight-tracker-entries": [{ id: "w1", date: day(-4), weight: 203, unit: "lbs" }, { id: "w2", date: day(-9), weight: 204.4, unit: "lbs", at: Date.parse(`${day(-9)}T08:00`) }],
  "coach-season": { start: "2027-01-05", weeks: 8, gameDays: [2], playoffsUntil: null },
};
const raw = (key) => app().localStorage.getItem(key);
await reload(v40, "progress-panel");
for (const key of ["coach-checkins", "weight-tracker-entries", "coach-pouch-totals", "coach-taper-steps"]) eq(`${key} unchanged`, raw(key), JSON.stringify(v40[key]));
eq("days shown up", $("#total-line").textContent, "1 day shown up");
eq("old weights say typed", $$("#entry-list .entry-source").map((e) => e.textContent), ["typed", "typed"]);
check("no body-fat card", $("#bodyfat-card").hidden);
eq("no scale keys made up", Object.keys(app().localStorage).filter((k) => k.startsWith("coach-scale")), []);
check("the card offers setup", !$("#scale-toggle").hidden && $("#scale-token-row").hidden);
check("the weigh-in item is as before", !byText("Didn't come through? Type it"));
