import { findWeakestDay, generateBrief } from "./ai-copilot.js";

const STORAGE_KEY = "her_peace_v4_state";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function createDefaultState() {
  return {
    theme: "obsidian",
    targetPct: 85,
    activeCycle: 0,
    activeWeek: 0,
    habits: ["Read five pages", "Go for a walk", "Write down one idea"],
    cycles: Array.from({ length: 4 }, (_, c) => ({
      name: `Cycle ${c + 1}`,
      weeks: Array.from({ length: 12 }, () => ({
        checks: [],
        note: ""
      }))
    }))
  };
}

let state = loadState();
let lastBriefText = "";

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && Array.isArray(raw.cycles) && Array.isArray(raw.habits)) return raw;
  } catch (_) {}
  return createDefaultState();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getWeekChecks(cycleIdx, weekIdx, habitCount = state.habits.length) {
  const week = state.cycles[cycleIdx].weeks[weekIdx];
  return Array.from({ length: habitCount }, (_, h) =>
    Array.from({ length: 7 }, (_, d) => Boolean(week.checks?.[h]?.[d]))
  );
}

function calcWeekPct(cycleIdx, weekIdx) {
  const checks = getWeekChecks(cycleIdx, weekIdx);
  const total = checks.length * 7;
  if (!total) return { done: 0, total: 0, pct: 0, hasMarks: false };
  let done = 0;
  for (const row of checks) for (const v of row) if (v) done++;
  return { done, total, pct: Math.round((done / total) * 100), hasMarks: done > 0 };
}

function calcStreak() {
  const cycle = state.cycles[state.activeCycle];
  let streak = 0;
  for (let w = state.activeWeek; w >= 0; w--) {
    const checks = getWeekChecks(state.activeCycle, w);
    for (let d = 6; d >= 0; d--) {
      const anyDone = checks.some((row) => row[d]);
      if (anyDone) streak++;
      else return streak;
    }
  }
  return streak;
}

function renderChart() {
  const mount = document.getElementById("chart-mount");
  const cycle = state.cycles[state.activeCycle];
  const pcts = cycle.weeks.map((_, i) => calcWeekPct(state.activeCycle, i).pct);
  const targetY = 140 - (state.targetPct / 100) * 120;
  const pts = pcts.map((p, i) => `${30 + i * 74},${140 - (p / 100) * 120}`).join(" ");

  mount.innerHTML = `
    <svg viewBox="0 0 940 165" width="100%" role="img" aria-label="Weekly execution chart">
      <line x1="24" y1="${targetY}" x2="920" y2="${targetY}" stroke="currentColor" stroke-dasharray="6 6" opacity="0.45" />
      <polyline fill="none" stroke="var(--accent)" stroke-width="3" points="${pts}" />
      ${pcts.map((p, i) => {
        const x = 30 + i * 74;
        const y = 140 - (p / 100) * 120;
        const active = i === state.activeWeek;
        return `<circle cx="${x}" cy="${y}" r="${active ? 6 : 4}" fill="${active ? "var(--accent)" : "var(--bg)"}" stroke="var(--accent)" stroke-width="2.5" />
                <text x="${x}" y="158" text-anchor="middle" fill="currentColor" font-size="11" opacity="0.75">W${i + 1} · ${p}%</text>`;
      }).join("")}
    </svg>
  `;
}

function render() {
  document.body.dataset.theme = state.theme;
  document.querySelectorAll("[data-theme-pick]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themePick === state.theme);
  });

  const cycle = state.cycles[state.activeCycle];
  const weekObj = cycle.weeks[state.activeWeek];
  const checks = getWeekChecks(state.activeCycle, state.activeWeek);
  const weekStats = calcWeekPct(state.activeCycle, state.activeWeek);

  const loggedWeeks = cycle.weeks.map((_, i) => calcWeekPct(state.activeCycle, i)).filter((x) => x.hasMarks);
  const cyclePct = loggedWeeks.length
    ? Math.round(loggedWeeks.reduce((a, b) => a + b.pct, 0) / loggedWeeks.length)
    : 0;

  document.getElementById("stat-cycle").textContent = `${cyclePct}%`;
  document.getElementById("stat-week").textContent = `${weekStats.pct}%`;
  document.getElementById("stat-streak").textContent = `${calcStreak()}d`;
  document.getElementById("stat-logged").textContent = `${loggedWeeks.length}/${cycle.weeks.length}`;
  document.getElementById("target-label").textContent = state.targetPct;
  document.getElementById("target-input").value = state.targetPct;
  document.getElementById("chart-title").textContent = `${cycle.name} · Weekly Execution`;
  document.getElementById("week-heading").textContent = `Week ${state.activeWeek + 1}`;
  document.getElementById("week-fraction").textContent = `${weekStats.done}/${weekStats.total}`;
  document.getElementById("reflection-note").value = weekObj.note || "";

  const cycleTabs = document.getElementById("cycle-tabs");
  cycleTabs.innerHTML = state.cycles.map((c, i) =>
    `<button type="button" class="chip ${i === state.activeCycle ? "active" : ""}" data-cycle="${i}">${c.name}</button>`
  ).join("");

  const weekPills = document.getElementById("week-pills");
  weekPills.innerHTML = cycle.weeks.map((_, i) =>
    `<button type="button" class="chip ${i === state.activeWeek ? "active" : ""}" data-week="${i}">Week ${i + 1}</button>`
  ).join("");

  const table = document.getElementById("habit-table");
  table.innerHTML = `
    <thead><tr><th>Habit</th>${DAYS.map((d) => `<th>${d}</th>`).join("")}</tr></thead>
    <tbody>
      ${state.habits.map((name, h) => `
        <tr>
          <td><button type="button" class="habit-name-btn" data-rename="${h}">${name}</button></td>
          ${DAYS.map((_, d) => {
            const done = checks[h][d];
            return `<td><button type="button" class="check-box ${done ? "done" : ""}" data-toggle="${h}:${d}">${done ? "✓" : ""}</button></td>`;
          }).join("")}
        </tr>
      `).join("")}
    </tbody>
  `;

  renderChart();
  saveState();
}

async function runCopilot() {
  const cycle = state.cycles[state.activeCycle];
  const weekStats = calcWeekPct(state.activeCycle, state.activeWeek);
  const checks = getWeekChecks(state.activeCycle, state.activeWeek);
  const payload = {
    cycleName: cycle.name,
    week: state.activeWeek + 1,
    weekPct: weekStats.pct,
    targetPct: state.targetPct,
    streakDays: calcStreak(),
    weakestDay: findWeakestDay(checks, state.habits.length),
    habits: state.habits,
    note: cycle.weeks[state.activeWeek].note || ""
  };
  const apiKey = document.getElementById("ai-key").value.trim();
  const brief = await generateBrief(payload, { apiKey });
  lastBriefText = `${brief.summary}\n\nNext steps:\n${brief.instructions.map((x) => `- ${x}`).join("\n")}`;
  document.getElementById("ai-output").textContent = `[${brief.source}] ${lastBriefText}`;
}

document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.dataset.themePick) { state.theme = t.dataset.themePick; render(); }
  if (t.dataset.cycle !== undefined) { state.activeCycle = Number(t.dataset.cycle); state.activeWeek = 0; render(); }
  if (t.dataset.week !== undefined) { state.activeWeek = Number(t.dataset.week); render(); }
  if (t.dataset.rename !== undefined) {
    const idx = Number(t.dataset.rename);
    const next = prompt("Rename habit:", state.habits[idx]);
    if (next && next.trim()) { state.habits[idx] = next.trim(); render(); }
  }
  if (t.dataset.toggle) {
    const [h, d] = t.dataset.toggle.split(":").map(Number);
    const checks = getWeekChecks(state.activeCycle, state.activeWeek);
    checks[h][d] = !checks[h][d];
    state.cycles[state.activeCycle].weeks[state.activeWeek].checks = checks;
    render();
  }
});

document.getElementById("btn-add-habit").addEventListener("click", () => {
  const name = prompt("New habit name:");
  if (name && name.trim()) { state.habits.push(name.trim()); render(); }
});
document.getElementById("target-input").addEventListener("change", (e) => {
  state.targetPct = Math.max(1, Math.min(100, Number(e.target.value) || 85));
  render();
});
document.getElementById("reflection-note").addEventListener("input", (e) => {
  state.cycles[state.activeCycle].weeks[state.activeWeek].note = e.target.value;
  saveState();
});
document.getElementById("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "her-peace-backup.json";
  a.click();
});
document.getElementById("import-input").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (Array.isArray(parsed.cycles) && Array.isArray(parsed.habits)) { state = parsed; render(); }
  } catch (_) {}
});

const modal = document.getElementById("ai-modal");
document.getElementById("btn-ai").addEventListener("click", () => modal.showModal());
document.getElementById("btn-ai-inline").addEventListener("click", async () => { modal.showModal(); await runCopilot(); });
document.getElementById("ai-close").addEventListener("click", () => modal.close());
document.getElementById("ai-generate").addEventListener("click", runCopilot);
document.getElementById("ai-copy").addEventListener("click", () => navigator.clipboard?.writeText(lastBriefText));
document.getElementById("ai-apply").addEventListener("click", () => {
  if (!lastBriefText) return;
  const w = state.cycles[state.activeCycle].weeks[state.activeWeek];
  w.note = [w.note, lastBriefText].filter(Boolean).join("\n\n");
  render();
  modal.close();
});

render();
