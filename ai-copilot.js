const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function findWeakestDay(weekChecks, habitsCount) {
  if (!habitsCount) return "your busiest day";
  let minIdx = 0;
  let minSum = Infinity;
  for (let d = 0; d < 7; d++) {
    const sum = weekChecks.reduce((acc, row) => acc + (row?.[d] ? 1 : 0), 0);
    if (sum < minSum) { minSum = sum; minIdx = d; }
  }
  return DAYS[minIdx];
}

export function buildLocalBrief(payload) {
  const gap = payload.weekPct - payload.targetPct;
  const weakestDay = payload.weakestDay;
  const status = gap >= 0 ? `on track (+${gap.toFixed(0)}% vs target)` : `${Math.abs(gap).toFixed(0)}% below target`;
  const instructions = gap >= 0
    ? [
        `Hold the current ${payload.habits.length}-habit cadence into Week ${payload.week + 1}.`,
        `Pre-plan ${weakestDay} on Sunday so execution stays above ${payload.targetPct}%.`
      ]
    : [
        `Lower the friction on ${weakestDay} with a 2-minute floor instead of skipping.`,
        `Anchor your first habit right after an existing daily cue.`
      ];
  return {
    source: "local-rules",
    summary: `${payload.cycleName} · Week ${payload.week}: ${payload.weekPct}% (${status}), ${payload.streakDays}d streak.`,
    instructions
  };
}

export async function generateBrief(payload, { apiKey = "", model = "openrouter/free" } = {}) {
  if (apiKey) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "HTTP-Referer": window.location.origin,
          "X-Title": "her-peace"
        },
        body: JSON.stringify({
          model,
          temperature: 0.25,
          messages: [{
            role: "user",
            content: `Return strict JSON {"summary":"...","instructions":["...","..."]} for: ${JSON.stringify(payload)}`
          }]
        })
      });
      if (res.ok) {
        const json = await res.json();
        const raw = json?.choices?.[0]?.message?.content || "";
        const parsed = JSON.parse(raw);
        if (parsed.summary && Array.isArray(parsed.instructions)) {
          return { source: "openrouter", ...parsed };
        }
      }
    } catch (_) { /* fallback below */ }
  }
  return buildLocalBrief(payload);
}
