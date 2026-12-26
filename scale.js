/* Weight from the scale: VeSync -> Apple Health -> an iPhone Shortcut ->
   the scale-weight Edge Function -> weight_inbox -> here. The token is
   the Shortcut's key. It lives in coach-scale-token, so the cloud backup
   brings it back after a reinstall and link() ties it to the new
   anonymous user. Loaded before reminders.js, which starts the launch
   import once its Supabase client exists. How rows become entries is in
   scale-core.js. */

const SCALE_TOKEN_KEY = "coach-scale-token";
const SCALE_SEEN_KEY = "coach-scale-seen";
const SCALE_LAST_KEY = "coach-scale-last";
const SCALE_OFFLINE = "Couldn't reach the server. Try again when you're online.";

/* The only server calls. On window so UI tests can put a stub there first. */
window.scaleRemote = window.scaleRemote || {
  async link(token) {
    if (!remindersDb) throw new Error("no connection");
    await ensureSession();
    const { error } = await remindersDb.rpc("link_scale", { p_token: token });
    if (error) throw error;
  },
  async rows() {
    const { data, error } = await remindersDb
      .from("weight_inbox")
      .select("measured_at, day, weight_lb, body_fat_pct, lean_mass_lb")
      .order("measured_at");
    if (error) throw error;
    return data;
  },
  async remove(measuredAts) {
    const { error } = await remindersDb.from("weight_inbox").delete().in("measured_at", measuredAts);
    if (error) throw error;
  },
};

const SCALE_CHECK_MS = 20000;
const SCALE_TIMEOUT_MS = 20000; // a stuck request mustn't hold up later ones

let scaleImport = null; // the import under way
let scaleLinked = null; // the token linked since launch; once is enough

function scaleToken() {
  return localStorage.getItem(SCALE_TOKEN_KEY);
}

/* Brings in whatever is waiting. Entries are saved before the rows are
   deleted, and `seen` makes a row that comes back harmless. */
function importScaleWeights() {
  // After a restore that didn't finish, anything saved would be replaced.
  if (!scaleToken() || localStorage.getItem("backup-restore-incomplete") === "1") return Promise.resolve();
  const timeout = () => new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), SCALE_TIMEOUT_MS));
  scaleImport = scaleImport || Promise.race([runScaleImport(), timeout()])
    .catch((err) => console.warn("Scale import didn't finish", err))
    .finally(() => { scaleImport = null; });
  return scaleImport;
}

async function runScaleImport() {
  const token = scaleToken();
  if (scaleLinked !== token) {
    await scaleRemote.link(token);
    scaleLinked = token;
  }
  const rows = await scaleRemote.rows();
  if (!rows.length) return;
  const merged = mergeScaleRows(loadEntries(), rows, loadJSON(SCALE_SEEN_KEY, []), newId);
  if (merged.changed) {
    saveEntries(merged.entries);
    const checkins = loadJSON(CHECKINS_KEY, {});
    for (const { date, at } of merged.days) {
      const had = checkins[`${date}|weigh`];
      if (!had || had.status !== "done") setCheckin(date, "weigh", { status: "done", at });
    }
    saveJSON(SCALE_SEEN_KEY, merged.seen);
    localStorage.setItem(SCALE_LAST_KEY, String(Date.now()));
    showScaleWeights(merged);
  }
  await scaleRemote.remove(rows.map((r) => r.measured_at));
}

function showScaleWeights({ added, days }) {
  render();
  // Someone typing a note or a pouch count keeps their place; the next
  // tick redraws. A weigh-in form for a day that now has one closes.
  const typing = document.activeElement && document.activeElement.closest(".checklist, #zyn-ask");
  const formDone = days.some((d) => d.date === weighOpenFor);
  if (formDone) weighOpenFor = null;
  if (!typing || formDone) renderToday();
  renderScaleCard();
  if (added.length === 1) showToast(`${added[0].weight} lb from the scale`);
  else if (added.length) showToast(`${added.length} weights from the scale`);
}

function renderScaleCard(message) {
  const token = scaleToken();
  const last = Number(localStorage.getItem(SCALE_LAST_KEY) || 0);
  document.getElementById("scale-toggle").hidden = Boolean(token);
  document.getElementById("scale-token-row").hidden = !token;
  document.getElementById("scale-setup").hidden = !token;
  document.getElementById("scale-reset").hidden = !token;
  document.getElementById("scale-token").textContent = token ? `…${token.slice(-4)}` : "";
  document.getElementById("scale-status").textContent = message || (!token
    ? "Step on the scale, close VeSync, and the weight shows up here by itself."
    : last
      ? `Linked. Last weight came in ${formatAgo(last, Date.now())}.`
      : "Linked. No weight has come in yet.");
}

/* The token is stored only once the server knows it, so what Copy gives
   always works, and a reset that can't connect leaves the old link alone. */
async function linkNewScaleToken() {
  renderScaleCard("Connecting…");
  const token = newScaleToken(crypto.getRandomValues(new Uint8Array(24)));
  try {
    await scaleRemote.link(token);
  } catch (err) {
    console.warn("Scale setup didn't finish", err);
    renderScaleCard(SCALE_OFFLINE);
    return;
  }
  localStorage.setItem(SCALE_TOKEN_KEY, token);
  renderScaleCard();
  renderToday();
}

async function copyForShortcut(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(done);
  } catch {
    showToast("Couldn't copy. Try once more.");
  }
}

document.getElementById("scale-toggle").addEventListener("click", linkNewScaleToken);
document.getElementById("scale-reset").addEventListener("click", () => {
  if (confirm("Make a new token? The Shortcut stops working until you paste the new one into it.")) linkNewScaleToken();
});
document.getElementById("scale-copy").addEventListener("click", () => copyForShortcut(scaleToken(), "Token copied. Paste it into the Shortcut."));
document.getElementById("scale-copy-url").addEventListener("click", () => copyForShortcut(`${SUPABASE_URL}/functions/v1/scale-weight`, "Address copied."));

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  renderScaleCard();
  importScaleWeights();
});

/* The Shortcut takes 10 seconds or more, so the app is often open first.
   Keep looking until today has a weight. */
setInterval(() => {
  if (document.visibilityState === "visible" && !weightDates().has(todayLocalDateString())) importScaleWeights();
}, SCALE_CHECK_MS);

renderScaleCard();
