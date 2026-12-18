const STORAGE_KEY = "rhythm_tracker_v1";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const defaultData = () => {
  const habits = ["Read five pages", "Go for a walk", "Write down one idea"];
  const cycles = [
    { name: "Cycle 1", start: "2027-01-04", checks: {} },
    { name: "Cycle 2", start: "2027-03-22", checks: {} },
    { name: "Cycle 3", start: "2027-06-14", checks: {} },
    { name: "Cycle 4", start: "2027-09-06", checks: {} }
  ];

  // Seed sample checks for Cycle 1 so the chart looks alive on first visit
  const samplePattern = [
    [1,1,1,1,1,0,0, 1,1,1,1,1,0,0, 1,1,1,1,1,1,0], // 16/21 = 76%
    [1,1,1,1,1,1,0, 1,1,1,1,0,0,0, 1,1,1,1,1,0,0], // 15/21 = 71%
    [1,1,1,1,0,0,0, 1,1,1,1,1,0,0, 1,1,1,1,1,0,0], // 14/21 = 67%
    [1,1,1,1,0,0,0, 1,1,1,1,0,0,0, 1,1,1,1,1,0,0], // 13/21 = 62%
    [1,1,1,1,1,1,1, 1,1,1,1,0,0,0, 1,1,1,1,1,0,0], // 16/21 = 76%
    [1,1,1,1,1,1,0, 1,1,1,1,1,0,0, 1,1,1,1,1,0,0], // 16/21 = 71-76%
    [1,1,1,1,1,0,0, 1,1,1,1,1,1,0, 1,1,1,1,1,0,0], // 16/21 = 76%
    [1,1,0,0,0,0,0, 1,0,0,0,0,0,0, 1,0,0,0,0,0,0]  // 4/21 = 19%
  ];

  samplePattern.forEach((arr, wIdx) => {
    const w = wIdx + 1;
    cycles[0].checks[w] = {};
    for (let h = 0; h < 3; h++) {
      for (let d = 0; d < 7; d++) {
        cycles[0].checks[w][`${h}-${d}`] = arr[h * 7 + d] === 1;
      }
    }
  });

  return {
    title: "Your Name",
    target: 85,
    theme: "dark",
    hideIntro: false,
    activeCycle: 0,
    activeWeek: 5,
    habits,
    cycles
  };
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return defaultData();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatDate(dateObj) {
  return dateObj.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function addDays(isoStr, days) {
  const d = new Date(isoStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d;
}

function getWeekStats(cycle, weekNum) {
  const checks = cycle.checks[weekNum] || {};
  let done = 0;
  let hasAny = false;
  for (let h = 0; h < 3; h++) {
    for (let d = 0; d < 7; d++) {
      if (checks[`${h}-${d}`] !== undefined) hasAny = true;
      if (checks[`${h}-${d}`] === true) done++;
    }
  }
  const pct = Math.round((done / 21) * 100);
  return { done, total: 21, pct, hasAny: done > 0 };
}

function render() {
  // Theme
  document.documentElement.setAttribute("data-theme", state.theme);
  document.querySelectorAll(".dock-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themeSet === state.theme);
  });

  // Title & intro
  document.getElementById("site-title").textContent = state.title || "My Rhythm";
  document.getElementById("intro-target").textContent = `${state.target}%`;
  document.getElementById("chart-target-label").textContent = `${state.target}%`;
  document.getElementById("intro-card").style.display = state.hideIntro ? "none" : "block";

  // Cycle selector
  const cycleSelect = document.getElementById("cycle-select");
  cycleSelect.innerHTML = "";
  state.cycles.forEach((c, idx) => {
    const opt = document.createElement("option");
    opt.value = idx;
    opt.textContent = c.name;
    if (idx === state.activeCycle) opt.selected = true;
    cycleSelect.appendChild(opt);
  });

  const cycle = state.cycles[state.activeCycle];
  const cycleStart = addDays(cycle.start, 0);
  const cycleEnd = addDays(cycle.start, 12 * 7 - 1);
  document.getElementById("cycle-range").textContent =
    `${formatDate(cycleStart)} – ${formatDate(cycleEnd)}, ${cycleStart.getFullYear()}`.toUpperCase();
  document.getElementById("chart-title").textContent = `${cycle.name} · Weekly execution`;

  // Stats
  let loggedCount = 0;
  let pctSum = 0;
  const weekStats = [];
  for (let w = 1; w <= 12; w++) {
    const ws = getWeekStats(cycle, w);
    weekStats.push(ws);
    if (ws.hasAny) {
      loggedCount++;
      pctSum += ws.pct;
    }
  }
  const cyclePct = loggedCount > 0 ? Math.round(pctSum / loggedCount) : 0;
  const currentWs = weekStats[state.activeWeek - 1];

  document.getElementById("stat-cycle").textContent = `${cyclePct}%`;
  document.getElementById("stat-week").textContent = `${currentWs.pct}%`;
  document.getElementById("stat-logged").textContent = `${loggedCount}/12`;

  renderChart(weekStats);
  renderWeekPills();
  renderHabitGrid(cycle, currentWs);
}

function renderChart(weekStats) {
  const svg = document.getElementById("rhythm-chart");
  const W = 760, H = 220;
  const padL = 36, padR = 44, padT = 36, padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xPos = (w) => padL + ((w - 1) / 11) * plotW;
  const yPos = (pct) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

  let svgHTML = `
    <defs>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="5" result="coloredBlur" />
        <feMerge>
          <feMergeNode in="coloredBlur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  `;

  // Target dashed line
  const ty = yPos(state.target);
  svgHTML += `
    <line x1="${padL}" y1="${ty}" x2="${W - padR}" y2="${ty}" stroke="var(--muted)" stroke-opacity="0.35" stroke-dasharray="5 6" stroke-width="1.5" />
    <text x="${W - padR + 6}" y="${ty + 4}" fill="var(--muted)" font-size="11" font-weight="600">${state.target}%</text>
  `;

  // Build line path for logged weeks
  let pathD = "";
  let first = true;
  weekStats.forEach((ws, idx) => {
    if (!ws.hasAny) return;
    const x = xPos(idx + 1);
    const y = yPos(ws.pct);
    pathD += first ? `M ${x} ${y}` : ` L ${x} ${y}`;
    first = false;
  });

  if (pathD) {
    svgHTML += `<path d="${pathD}" fill="none" stroke="var(--text)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />`;
  }

  // Points & labels
  weekStats.forEach((ws, idx) => {
    const w = idx + 1;
    if (!ws.hasAny) return;
    const x = xPos(w);
    const y = yPos(ws.pct);
    const isActive = w === state.activeWeek;

    if (isActive) {
      svgHTML += `
        <circle cx="${x}" cy="${y}" r="8" fill="var(--accent)" filter="url(#glow)" />
        <text x="${x}" y="${y - 18}" text-anchor="middle" fill="var(--accent)" font-size="13" font-weight="700">${ws.pct}%</text>
      `;
    } else {
      svgHTML += `
        <circle cx="${x}" cy="${y}" r="5.5" fill="var(--surface)" stroke="var(--text)" stroke-width="2.2" />
        <text x="${x}" y="${y - 14}" text-anchor="middle" fill="var(--muted)" font-size="11.5" font-weight="600">${ws.pct}%</text>
      `;
    }
  });

  svg.innerHTML = svgHTML;
}

function renderWeekPills() {
  const wrap = document.getElementById("week-pills");
  wrap.innerHTML = "";
  for (let w = 1; w <= 12; w++) {
    const btn = document.createElement("button");
    btn.className = "week-pill" + (w === state.activeWeek ? " active" : "");
    btn.textContent = w;
    btn.addEventListener("click", () => {
      state.activeWeek = w;
      saveState();
      render();
    });
    wrap.appendChild(btn);
  }
}

function renderHabitGrid(cycle, currentWs) {
  const wStart = addDays(cycle.start, (state.activeWeek - 1) * 7);
  const wEnd = addDays(cycle.start, (state.activeWeek - 1) * 7 + 6);
  document.getElementById("week-title").textContent =
    `Week ${state.activeWeek} · ${formatDate(wStart)} – ${formatDate(wEnd)}`;
  document.getElementById("week-score").textContent = `${currentWs.done}/21`;

  const grid = document.getElementById("habit-grid");
  grid.innerHTML = "";

  // Headers
  const hLabel = document.createElement("div");
  hLabel.className = "grid-header";
  hLabel.textContent = "Habit";
  grid.appendChild(hLabel);

  for (let d = 0; d < 7; d++) {
    const dateObj = addDays(cycle.start, (state.activeWeek - 1) * 7 + d);
    const cell = document.createElement("div");
    cell.className = "grid-header";
    cell.innerHTML = `${DAYS[d]}<span>${dateObj.getDate()}</span>`;
    grid.appendChild(cell);
  }

  // Habit rows
  const weekChecks = cycle.checks[state.activeWeek] || {};
  state.habits.forEach((habit, hIdx) => {
    const nameEl = document.createElement("div");
    nameEl.className = "habit-name";
    nameEl.textContent = habit;
    nameEl.title = "Click to rename habit";
    nameEl.addEventListener("click", () => {
      const updated = prompt("Rename habit:", habit);
      if (updated && updated.trim()) {
        state.habits[hIdx] = updated.trim();
        saveState();
        render();
      }
    });
    grid.appendChild(nameEl);

    for (let d = 0; d < 7; d++) {
      const key = `${hIdx}-${d}`;
      const isDone = weekChecks[key] === true;
      const btn = document.createElement("button");
      btn.className = "check-btn" + (isDone ? " done" : "");
      btn.textContent = isDone ? "✓" : "";
      btn.setAttribute("aria-label", `${habit} on ${DAYS[d]}`);
      btn.addEventListener("click", () => {
        if (!cycle.checks[state.activeWeek]) cycle.checks[state.activeWeek] = {};
        cycle.checks[state.activeWeek][key] = !isDone;
        saveState();
        render();
      });
      grid.appendChild(btn);
    }
  });
}

// Event listeners
document.getElementById("btn-hide-intro").addEventListener("click", () => {
  state.hideIntro = true;
  saveState();
  render();
});

document.getElementById("cycle-select").addEventListener("change", (e) => {
  state.activeCycle = Number(e.target.value);
  state.activeWeek = 1;
  saveState();
  render();
});

document.querySelectorAll(".dock-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.theme = btn.dataset.themeSet;
    saveState();
    render();
  });
});

// Modal
const modal = document.getElementById("edit-modal");
document.getElementById("btn-edit-goals").addEventListener("click", () => {
  document.getElementById("input-name").value = state.title;
  document.getElementById("input-target").value = state.target;
  document.getElementById("input-habit-0").value = state.habits[0];
  document.getElementById("input-habit-1").value = state.habits[1];
  document.getElementById("input-habit-2").value = state.habits[2];
  modal.classList.remove("hidden");
});

document.getElementById("btn-close-modal").addEventListener("click", () => {
  modal.classList.add("hidden");
});

document.getElementById("btn-save-settings").addEventListener("click", () => {
  state.title = document.getElementById("input-name").value.trim() || "Your Name";
  state.target = Math.max(10, Math.min(100, Number(document.getElementById("input-target").value) || 85));
  state.habits = [
    document.getElementById("input-habit-0").value.trim() || "Habit 1",
    document.getElementById("input-habit-1").value.trim() || "Habit 2",
    document.getElementById("input-habit-2").value.trim() || "Habit 3"
  ];
  saveState();
  modal.classList.add("hidden");
  render();
});

document.getElementById("btn-reset-demo").addEventListener("click", () => {
  if (confirm("Reset all data to the default starter template?")) {
    state = defaultData();
    saveState();
    modal.classList.add("hidden");
    render();
  }
});

// Export / Import JSON
document.getElementById("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "rhythm-tracker-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("input-import").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (parsed.cycles && parsed.habits) {
        state = parsed;
        saveState();
        modal.classList.add("hidden");
        render();
      } else {
        alert("Invalid backup file.");
      }
    } catch {
      alert("Could not read JSON file.");
    }
  };
  reader.readAsText(file);
});

render();
