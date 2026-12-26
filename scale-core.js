/* Scale core: how weights waiting in the inbox (sent by the iPhone
   Shortcut through the scale-weight Edge Function) become weight
   entries. DOM-free; scale.js is the card and the Supabase calls. */

const SCALE_SEEN_MAX = 50;

/* The first weight of a day wins: a later one, or a scale weight on a day
   he typed one, only fills in body fat and lean mass. `seen` holds the
   measured times already handled. The Shortcut resends the newest weight
   every time VeSync closes, so without it a deleted entry would return. A
   resend can still add body fat VeSync was slow to write to its own entry. */
function mergeScaleRows(entries, rows, seen, makeId) {
  const out = entries.map((e) => ({ ...e }));
  const handled = [...seen];
  const added = [];
  const days = [];
  let changed = false;
  const addReadings = (entry, r) => {
    if (r.body_fat_pct !== null && entry.bodyFat === undefined) { entry.bodyFat = r.body_fat_pct; changed = true; }
    if (r.lean_mass_lb !== null && entry.leanMass === undefined) { entry.leanMass = r.lean_mass_lb; changed = true; }
  };
  const sorted = rows
    .map((r) => ({ ...r, at: Date.parse(r.measured_at) }))
    .sort((a, b) => a.at - b.at);
  for (const r of sorted) {
    const key = new Date(r.at).toISOString();
    if (handled.includes(key)) {
      const own = out.find((e) => e.source === "scale" && e.at === r.at);
      if (own) addReadings(own, r);
      continue;
    }
    handled.push(key);
    changed = true;
    let entry = out.find((e) => e.date === r.day);
    if (!entry) {
      entry = { id: makeId(), date: r.day, weight: r.weight_lb, unit: "lbs", at: r.at, source: "scale" };
      out.push(entry);
      added.push(entry);
    }
    addReadings(entry, r);
    if (!days.some((d) => d.date === r.day)) days.push({ date: r.day, at: r.at });
  }
  return { entries: out, seen: handled.slice(-SCALE_SEEN_MAX), added, days, changed };
}

/* `bytes`: 24 random bytes (crypto.getRandomValues). */
function newScaleToken(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function bodyFatPoints(entries) {
  return entries.filter((e) => Number.isFinite(e.bodyFat)).sort((a, b) => a.date.localeCompare(b.date));
}

function entrySource(entry) {
  return [
    entry.source === "scale" ? "from scale" : "typed",
    Number.isFinite(entry.bodyFat) && `${entry.bodyFat}% body fat`,
    Number.isFinite(entry.leanMass) && `${entry.leanMass} lb lean`,
  ].filter(Boolean).join(" · ");
}
