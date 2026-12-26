const STORAGE_KEY = "weight-tracker-entries";
const RUNS_STORAGE_KEY = "weight-tracker-runs";
const ACTIVE_RUN_KEY = "weight-tracker-active-run";
const ACTIVE_TAB_KEY = "weight-tracker-active-tab";
const PHOTO_DB_NAME = "weight-tracker-photos";
const PHOTO_STORE = "photos";

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function loadRuns() {
  try {
    const raw = localStorage.getItem(RUNS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRuns(runs) {
  localStorage.setItem(RUNS_STORAGE_KEY, JSON.stringify(runs));
}

/* Photos are stored in IndexedDB rather than localStorage - images are
   far too large for localStorage's ~5-10MB quota, and IndexedDB is
   built for binary blobs. */
function openPhotoDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PHOTO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(PHOTO_STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addPhoto(record) {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllPhotos() {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(PHOTO_STORE, "readonly").objectStore(PHOTO_STORE).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deletePhotoRecord(id) {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* Downscales and re-encodes a picked photo before storing it, so a
   multi-MB phone photo doesn't balloon storage - 1280px/JPEG q0.82
   keeps a typical photo to a few hundred KB while staying sharp
   enough for a progress-photo thumbnail/viewer. */
function resizeImageFile(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > height && width > maxDim) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else if (height > maxDim) {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/jpeg", quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image load failed"));
    };
    img.src = url;
  });
}

function sortedByDate(entries) {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date));
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/* input.valueAsDate interprets the Date object in UTC, not local time,
   so assigning `new Date()` to it can show tomorrow's date in the
   evening for anyone west of UTC. Building the "YYYY-MM-DD" string
   from local getters and setting .value directly avoids that. */
function todayLocalDateString() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

function formatDuration(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatPace(totalSeconds, miles) {
  if (!miles || miles <= 0) return "--";
  const paceSeconds = totalSeconds / miles;
  const mins = Math.floor(paceSeconds / 60);
  const secs = Math.round(paceSeconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")} /mi`;
}

const EARTH_RADIUS_MILES = 3958.8;

function haversineMiles(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(a));
}

function totalPathDistance(path) {
  let miles = 0;
  for (let i = 1; i < path.length; i++) {
    miles += haversineMiles(path[i - 1].lat, path[i - 1].lng, path[i].lat, path[i].lng);
  }
  return miles;
}

/* Binds a hidden native date input to a styled display div (see the
   date-field markup) and keeps the display text in sync. Used for
   both the weight entry date and the run entry date. */
function bindDateField(inputEl, displayEl) {
  function sync() {
    displayEl.textContent = inputEl.value ? formatDate(inputEl.value) : "";
  }
  inputEl.value = todayLocalDateString();
  sync();
  inputEl.addEventListener("change", sync);
  return { reset: () => { inputEl.value = todayLocalDateString(); sync(); } };
}

function render() {
  const entries = loadEntries();
  renderList(entries);
  renderChart(entries);
  renderBodyFat(entries);
}

function renderList(entries) {
  const list = document.getElementById("entry-list");
  const empty = document.getElementById("list-empty");
  const newestFirst = sortedByDate(entries).reverse();

  list.innerHTML = "";
  empty.style.display = newestFirst.length === 0 ? "block" : "none";

  for (const entry of newestFirst) {
    const li = document.createElement("li");

    const left = document.createElement("div");
    const weightSpan = document.createElement("div");
    weightSpan.className = "entry-weight";
    weightSpan.textContent = `${entry.weight} ${entry.unit}`;
    const dateSpan = document.createElement("div");
    dateSpan.className = "entry-date";
    // Only weigh-ins logged on their own day have a time worth showing.
    const time = timeOnDate(entry.at, entry.date);
    dateSpan.textContent = time ? `${formatDate(entry.date)} · ${time}` : formatDate(entry.date);
    const sourceSpan = document.createElement("div");
    sourceSpan.className = "entry-meta entry-source";
    sourceSpan.textContent = entrySource(entry);
    left.appendChild(weightSpan);
    left.appendChild(dateSpan);
    left.appendChild(sourceSpan);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      const remaining = loadEntries().filter((e) => e.id !== entry.id);
      saveEntries(remaining);
      render();
    });

    li.appendChild(left);
    li.appendChild(deleteBtn);
    list.appendChild(li);
  }
}

function renderChart(entries) {
  const canvas = document.getElementById("chart");
  const emptyMsg = document.getElementById("chart-empty");
  const points = sortedByDate(entries);

  if (points.length < 2) {
    canvas.style.display = "none";
    emptyMsg.style.display = "block";
    return;
  }
  canvas.style.display = "block";
  emptyMsg.style.display = "none";

  drawTrend(canvas, points.map((p) => p.weight), cssVar("--weight") || "#a24fd6");
}

/* Hidden until the scale has sent a reading; days without one are left out. */
function renderBodyFat(entries) {
  const points = bodyFatPoints(entries);
  document.getElementById("bodyfat-card").hidden = points.length === 0;
  if (!points.length) return;
  const last = points.at(-1).bodyFat;
  document.getElementById("bodyfat-now").textContent = `${last}%`;
  const canvas = document.getElementById("bodyfat-chart");
  canvas.hidden = points.length < 2;
  const change = Math.round((last - points[0].bodyFat) * 10) / 10;
  const size = Math.abs(change) === 1 ? "1 point" : `${Math.abs(change)} points`;
  document.getElementById("bodyfat-note").textContent = points.length < 2
    ? "First reading. The next one starts a trend."
    : `${change ? `${change < 0 ? "Down" : "Up"} ${size}` : "Same as"} ${change ? "since " : ""}${formatDate(points[0].date)}.`;
  if (points.length > 1) drawTrend(canvas, points.map((p) => p.bodyFat), cssVar("--weight") || "#a24fd6");
}

/* A line with a dot per value, evenly spaced. Needs two or more. */
function drawTrend(canvas, values, color) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const minW = Math.min(...values);
  const maxW = Math.max(...values);
  const padding = 24;
  const range = maxW - minW || 1;

  const xStep = (canvas.width - padding * 2) / (values.length - 1);
  const yFor = (w) =>
    canvas.height - padding - ((w - minW) / range) * (canvas.height - padding * 2);

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  values.forEach((v, i) => {
    const x = padding + i * xStep;
    const y = yFor(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.fillStyle = color;
  values.forEach((v, i) => {
    const x = padding + i * xStep;
    const y = yFor(v);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
}

const dateInput = document.getElementById("date-input");
const dateField = bindDateField(dateInput, document.getElementById("date-display"));

document.getElementById("entry-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const weightInput = document.getElementById("weight-input");

  const weight = parseFloat(weightInput.value);
  const date = dateInput.value;
  if (!Number.isFinite(weight) || !date) return;

  const entries = loadEntries();
  entries.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    date,
    weight,
    unit: "lbs",
    at: Date.now(),
  });
  saveEntries(entries);

  weightInput.value = "";
  weightInput.focus();
  render();
});

/* ---- Progress photos ---- */

const photoDateInput = document.getElementById("photo-date-input");
const photoDateField = bindDateField(photoDateInput, document.getElementById("photo-date-display"));
const photoFileInput = document.getElementById("photo-file-input");
const photoGrid = document.getElementById("photo-grid");
const photoGridEmpty = document.getElementById("photo-grid-empty");
const photoModal = document.getElementById("photo-modal");
const photoModalImg = document.getElementById("photo-modal-img");
const photoModalDate = document.getElementById("photo-modal-date");
const photoModalDeleteBtn = document.getElementById("photo-modal-delete");

let photoObjectUrls = [];

function revokePhotoObjectUrls() {
  photoObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  photoObjectUrls = [];
}

async function renderPhotoGrid() {
  const photos = await getAllPhotos();
  const newestFirst = sortedByDate(photos).reverse();

  revokePhotoObjectUrls();
  photoGrid.innerHTML = "";
  photoGridEmpty.style.display = newestFirst.length === 0 ? "block" : "none";

  for (const photo of newestFirst) {
    const url = URL.createObjectURL(photo.blob);
    photoObjectUrls.push(url);

    const thumb = document.createElement("button");
    thumb.type = "button";
    thumb.className = "photo-thumb";

    const img = document.createElement("img");
    img.src = url;
    img.alt = `Progress photo from ${formatDate(photo.date)}`;
    thumb.appendChild(img);

    thumb.addEventListener("click", () => openPhotoModal(photo, url));
    photoGrid.appendChild(thumb);
  }
}

function openPhotoModal(photo, url) {
  photoModalImg.src = url;
  photoModalDate.textContent = formatDate(photo.date);
  photoModal.hidden = false;

  photoModalDeleteBtn.onclick = async () => {
    await deletePhotoRecord(photo.id);
    photoModal.hidden = true;
    renderPhotoGrid();
  };
}

document.getElementById("photo-modal-close").addEventListener("click", () => {
  photoModal.hidden = true;
});

photoFileInput.addEventListener("change", async () => {
  const file = photoFileInput.files[0];
  photoFileInput.value = "";
  if (!file) return;

  const date = photoDateInput.value || todayLocalDateString();
  const blob = await resizeImageFile(file, 1280, 0.82);

  await addPhoto({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    date,
    blob,
  });

  photoDateField.reset();
  showToast("Progress photo saved");

  renderPhotoGrid();
});

/* ---- Tabs ---- */

const PROGRESS_SEG_KEY = "weight-tracker-progress-seg";
const tabButtons = document.querySelectorAll(".nav-btn");

const tabIds = [...tabButtons].map((btn) => btn.dataset.tab);

/* The old five tabs folded into four: Weight and Habits live under
   Progress, Runs under Train. Old ids (saved tab, links) still work. */
const LEGACY_TABS = {
  "weight-panel": ["progress-panel", "weight-view"],
  "habits-panel": ["progress-panel", "habits-view"],
  "runs-panel": ["train-panel"],
};

function activateTab(tabId) {
  const [target, seg] = LEGACY_TABS[tabId] || [tabId];
  if (!tabIds.includes(target)) return;
  for (const btn of tabButtons) {
    btn.classList.toggle("active", btn.dataset.tab === target);
  }
  for (const id of tabIds) {
    document.getElementById(id).hidden = id !== target;
  }
  if (seg) activateSeg(seg);
  localStorage.setItem(ACTIVE_TAB_KEY, target);
  window.scrollTo(0, 0);
}

for (const btn of tabButtons) {
  btn.addEventListener("click", () => activateTab(btn.dataset.tab));
}

const segButtons = document.querySelectorAll("#progress-seg .seg-btn");

function activateSeg(segId) {
  for (const btn of segButtons) {
    btn.classList.toggle("active", btn.dataset.seg === segId);
    document.getElementById(btn.dataset.seg).hidden = btn.dataset.seg !== segId;
  }
  localStorage.setItem(PROGRESS_SEG_KEY, segId);
  // The canvas can't size itself while hidden.
  if (segId === "weight-view") render();
  // savings.js loads after this file; it renders the view itself on load.
  if (segId === "savings-view" && typeof renderSavingsView === "function") renderSavingsView();
}

for (const btn of segButtons) {
  btn.addEventListener("click", () => activateSeg(btn.dataset.seg));
}

const savedSeg = localStorage.getItem(PROGRESS_SEG_KEY);
activateSeg(["habits-view", "savings-view"].includes(savedSeg) ? savedSeg : "weight-view");

const savedTab = localStorage.getItem(ACTIVE_TAB_KEY);
activateTab(tabIds.includes(savedTab) || LEGACY_TABS[savedTab] ? savedTab : "today-panel");

/* ---- Runs: timer + GPS tracking + map + history ---- */

const runTypeToggle = document.getElementById("run-type-toggle");
const timerDisplay = document.getElementById("timer-display");
const liveDistanceEl = document.getElementById("live-distance");
const gpsStatusEl = document.getElementById("gps-status");
const liveMapEl = document.getElementById("live-map");
const timerBtn = document.getElementById("timer-btn");
const runSaveForm = document.getElementById("run-save-form");
const runDistanceInput = document.getElementById("run-distance-input");
const runDateInput = document.getElementById("run-date-input");
const runDateField = bindDateField(runDateInput, document.getElementById("run-date-display"));

let runType = "run";
let timerInterval = null;
let stoppedDurationSeconds = 0;
let stoppedStartedAt = null;
let currentPath = [];
let watchId = null;

let liveMap = null;
let livePolyline = null;
let liveMarker = null;
let liveMapCentered = false;

function setRunType(type) {
  runType = type;
  for (const btn of runTypeToggle.children) {
    btn.classList.toggle("active", btn.dataset.type === type);
  }
}

for (const btn of runTypeToggle.children) {
  btn.addEventListener("click", () => setRunType(btn.dataset.type));
}

function readActiveRun() {
  try {
    const raw = localStorage.getItem(ACTIVE_RUN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistActiveRunPath() {
  const active = readActiveRun();
  if (!active) return;
  active.path = currentPath;
  localStorage.setItem(ACTIVE_RUN_KEY, JSON.stringify(active));
}

function tickTimerDisplay(startedAt) {
  const elapsed = Math.floor((Date.now() - startedAt) / 1000);
  timerDisplay.textContent = formatDuration(elapsed);
}

function ensureLiveMap() {
  if (liveMap) return liveMap;
  liveMap = L.map(liveMapEl, { zoomControl: false, attributionControl: true });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(liveMap);
  livePolyline = L.polyline([], { color: cssVar("--train") || "#ff8a00", weight: 5 }).addTo(liveMap);
  liveMarker = L.circleMarker([0, 0], {
    radius: 6,
    color: cssVar("--train") || "#ff8a00",
    fillColor: "#ffffff",
    fillOpacity: 1,
    weight: 2,
  });
  return liveMap;
}

function updateLiveMapFromPath() {
  liveDistanceEl.textContent = `${totalPathDistance(currentPath).toFixed(2)} mi`;
  if (currentPath.length === 0) return;

  const latLngs = currentPath.map((p) => [p.lat, p.lng]);
  livePolyline.setLatLngs(latLngs);
  const last = latLngs[latLngs.length - 1];
  if (!liveMap.hasLayer(liveMarker)) liveMarker.addTo(liveMap);
  liveMarker.setLatLng(last);

  if (!liveMapCentered) {
    liveMap.setView(last, 17);
    liveMapCentered = true;
  } else {
    liveMap.panTo(last);
  }
}

function setGpsStatus(text) {
  gpsStatusEl.textContent = text;
}

function onGeoPosition(position) {
  const { latitude, longitude } = position.coords;
  currentPath.push({ lat: latitude, lng: longitude });
  persistActiveRunPath();
  updateLiveMapFromPath();
  setGpsStatus("");
}

function onGeoError(err) {
  if (err.code === err.PERMISSION_DENIED) {
    setGpsStatus("Location access denied — enter distance manually when you stop.");
  } else if (err.code === err.TIMEOUT) {
    setGpsStatus("Waiting for GPS signal…");
  } else {
    setGpsStatus("Location unavailable — enter distance manually when you stop.");
  }
}

function startGeolocationTracking() {
  if (!("geolocation" in navigator)) {
    setGpsStatus("Location isn't supported on this device — enter distance manually.");
    return;
  }
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition(onGeoPosition, onGeoError, {
    enableHighAccuracy: true,
    maximumAge: 5000,
    timeout: 15000,
  });
}

function stopGeolocationTracking() {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
}

/* GPS tracking only runs reliably while this tab is open and the
   screen is on - iOS suspends background web-app JS, so watchPosition
   pauses during that gap. Re-arming the watch on visibilitychange
   recovers as soon as the app is foregrounded again. */
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && timerInterval !== null) {
    startGeolocationTracking();
  }
});

function enterRunningState(startedAt, opts) {
  const resuming = Boolean(opts && opts.resume);

  timerBtn.hidden = false;
  timerBtn.textContent = "Stop";
  timerBtn.classList.add("running");
  runTypeToggle.querySelectorAll("button").forEach((b) => (b.disabled = true));
  runSaveForm.hidden = true;

  liveMapEl.hidden = false;
  liveDistanceEl.hidden = false;
  ensureLiveMap();
  if (!resuming) {
    livePolyline.setLatLngs([]);
    if (liveMap.hasLayer(liveMarker)) liveMap.removeLayer(liveMarker);
  }
  liveMapCentered = false;
  updateLiveMapFromPath();
  setTimeout(() => liveMap.invalidateSize(), 50);

  tickTimerDisplay(startedAt);
  timerInterval = setInterval(() => tickTimerDisplay(startedAt), 1000);

  startGeolocationTracking();
}

function enterIdleState() {
  clearInterval(timerInterval);
  timerInterval = null;
  stopGeolocationTracking();
  timerBtn.hidden = false;
  timerBtn.textContent = "Start";
  timerBtn.classList.remove("running");
  runTypeToggle.querySelectorAll("button").forEach((b) => (b.disabled = false));
  timerDisplay.textContent = "0:00";
  runSaveForm.hidden = true;
  liveMapEl.hidden = true;
  liveDistanceEl.hidden = true;
  setGpsStatus("");
  currentPath = [];
  stoppedStartedAt = null;
}

function enterReviewState(durationSeconds) {
  stoppedDurationSeconds = durationSeconds;
  timerDisplay.textContent = formatDuration(durationSeconds);
  timerBtn.hidden = true;
  runSaveForm.hidden = false;

  const gpsDistance = totalPathDistance(currentPath);
  runDistanceInput.value = currentPath.length > 1 ? gpsDistance.toFixed(2) : "";

  runDateField.reset();
  runDistanceInput.focus();
  runDistanceInput.select();
}

timerBtn.addEventListener("click", () => {
  if (timerInterval === null && timerBtn.textContent === "Start") {
    const startedAt = Date.now();
    currentPath = [];
    localStorage.setItem(ACTIVE_RUN_KEY, JSON.stringify({ startedAt, type: runType, path: [] }));
    enterRunningState(startedAt);
  } else {
    const active = readActiveRun();
    stoppedStartedAt = active ? active.startedAt : null;
    localStorage.removeItem(ACTIVE_RUN_KEY);
    clearInterval(timerInterval);
    timerInterval = null;
    stopGeolocationTracking();
    timerBtn.textContent = "Start";
    timerBtn.classList.remove("running");
    const durationSeconds = active ? Math.floor((Date.now() - active.startedAt) / 1000) : 0;
    enterReviewState(durationSeconds);
  }
});

document.getElementById("run-discard-btn").addEventListener("click", () => {
  enterIdleState();
  if (typeof applyPendingUpdate === "function") applyPendingUpdate();
});

runSaveForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const distance = parseFloat(runDistanceInput.value);
  const date = runDateInput.value;
  if (!Number.isFinite(distance) || !date) return;

  const run = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    date,
    type: runType,
    durationSeconds: stoppedDurationSeconds,
    distanceMiles: distance,
  };
  if (stoppedStartedAt) run.startedAt = stoppedStartedAt;
  if (currentPath.length > 1) {
    run.path = currentPath.slice();
  }

  const runs = loadRuns();
  runs.push(run);
  saveRuns(runs);

  enterIdleState();
  renderRunList();
  renderToday(); // a long enough run is a session (coach.js)
  // An update that arrived mid-run was held back until now (updates.js).
  if (typeof applyPendingUpdate === "function") applyPendingUpdate();
});

/* ---- Route viewer modal ---- */

let routeModalMap = null;
let routeModalPolyline = null;
let routeModalMarkers = [];

function ensureRouteModalMap() {
  if (routeModalMap) return routeModalMap;
  routeModalMap = L.map("route-modal-map", { zoomControl: true, attributionControl: true });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(routeModalMap);
  routeModalPolyline = L.polyline([], { color: cssVar("--train") || "#ff8a00", weight: 5 }).addTo(routeModalMap);
  return routeModalMap;
}

function openRouteModal(path) {
  document.getElementById("route-modal").hidden = false;
  const map = ensureRouteModalMap();

  routeModalMarkers.forEach((m) => map.removeLayer(m));
  routeModalMarkers = [];

  const latLngs = path.map((p) => [p.lat, p.lng]);
  routeModalPolyline.setLatLngs(latLngs);

  const startMarker = L.circleMarker(latLngs[0], {
    radius: 7,
    color: "#16a34a",
    fillColor: "#16a34a",
    fillOpacity: 1,
    weight: 2,
  }).addTo(map);
  const endMarker = L.circleMarker(latLngs[latLngs.length - 1], {
    radius: 7,
    color: "#b91c1c",
    fillColor: "#b91c1c",
    fillOpacity: 1,
    weight: 2,
  }).addTo(map);
  routeModalMarkers.push(startMarker, endMarker);

  setTimeout(() => {
    map.invalidateSize();
    map.fitBounds(routeModalPolyline.getBounds(), { padding: [24, 24] });
  }, 50);
}

document.getElementById("route-modal-close").addEventListener("click", () => {
  document.getElementById("route-modal").hidden = true;
});

function renderRunList() {
  const runs = loadRuns();
  const list = document.getElementById("run-list");
  const empty = document.getElementById("run-list-empty");
  const newestFirst = sortedByDate(runs).reverse();

  list.innerHTML = "";
  empty.style.display = newestFirst.length === 0 ? "block" : "none";

  for (const run of newestFirst) {
    const li = document.createElement("li");

    const left = document.createElement("div");
    left.className = "entry-main";

    const typeTag = document.createElement("div");
    typeTag.className = "entry-type-tag";
    typeTag.textContent = run.type;
    left.appendChild(typeTag);

    const weightSpan = document.createElement("div");
    weightSpan.className = "entry-weight";
    weightSpan.textContent = `${run.distanceMiles} mi · ${formatDuration(run.durationSeconds)}`;
    left.appendChild(weightSpan);

    const metaSpan = document.createElement("div");
    metaSpan.className = "entry-meta";
    const time = timeOnDate(run.startedAt, run.date);
    metaSpan.textContent = `${formatDate(run.date)}${time ? ` · ${time}` : ""} · ${formatPace(run.durationSeconds, run.distanceMiles)}`;
    left.appendChild(metaSpan);

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    if (run.path && run.path.length > 1) {
      const routeBtn = document.createElement("button");
      routeBtn.className = "route-btn";
      routeBtn.textContent = "Route";
      routeBtn.addEventListener("click", () => openRouteModal(run.path));
      actions.appendChild(routeBtn);
    }

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      const remaining = loadRuns().filter((r) => r.id !== run.id);
      saveRuns(remaining);
      renderRunList();
      renderToday();
    });
    actions.appendChild(deleteBtn);

    li.appendChild(left);
    li.appendChild(actions);
    list.appendChild(li);
  }
}

/* Resume a run that was in progress when the app was last closed or
   backgrounded. The elapsed time is derived from the stored start
   timestamp (not accumulated ticks) and the GPS path from what was
   already persisted, so both stay correct across any gap while the
   app was suspended. */
const activeRunOnLoad = readActiveRun();
if (activeRunOnLoad) {
  setRunType(activeRunOnLoad.type);
  currentPath = activeRunOnLoad.path || [];
  enterRunningState(activeRunOnLoad.startedAt, { resume: true });
} else {
  enterIdleState();
}

render();
renderRunList();
renderPhotoGrid();

