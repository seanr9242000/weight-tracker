/* Savings UI (step C): the Energy drinks -> coffee card on Progress ->
   Habits. All the math is in savings-core.js; this file reads storage
   and renders. */

function renderEnergyCard() {
  const today = todayLocalDateString();
  const log = foodLog();
  const lib = foodLibrary();
  const week = habitCounts(log, lib, weekDates(today).filter((d) => d <= today));
  const start = savingsStartDate(localStorage.getItem(SAVINGS_START_KEY), foodDays(), today);
  const grid = document.getElementById("energy-stats");
  grid.innerHTML = "";
  for (const [value, label] of [
    [fmtQty(week.energy), "Energy drinks this week · goal 0"],
    [fmtQty(week.coffee), "Coffees this week"],
    [`${energyFreeStreak(log, lib, today, start)}`, "Energy-free days"],
  ]) {
    const t = el("div", "stat-tile");
    t.append(el("div", "stat-value", value), el("div", "stat-label", label));
    grid.appendChild(t);
  }
  const list = document.getElementById("energy-week");
  list.innerHTML = "";
  for (const d of energyWeek(log, lib, today)) {
    const row = el("li", d.energy > 0 ? "over" : "");
    row.appendChild(el("span", "", new Date(d.date + "T12:00").toLocaleDateString(undefined, { weekday: "short" })));
    const bar = el("span", "pouch-bar");
    const fill = el("span", "pouch-bar-fill");
    fill.style.width = `${Math.min(100, (d.coffee / 2) * 100)}%`;
    bar.appendChild(fill);
    row.appendChild(bar);
    row.appendChild(el("span", "pouch-num", `${fmtQty(d.energy)} ⚡ ${fmtQty(d.coffee)} ☕`));
    list.appendChild(row);
  }
}

/* Called after anything that changes food or savings data. */
function renderSavingsViews() {
  renderEnergyCard();
}

renderSavingsViews();
