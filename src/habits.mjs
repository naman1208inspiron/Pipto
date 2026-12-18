import { dayKey, moveDay, validDay } from "./weekly.mjs";
export const styles = ["Smoke", "Leaf", "Moon", "Strength", "Water", "Spark"];
export const starters = [
  ["Smoking", 0],
  ["Greens", 1],
  ["Nutting", 2],
  ["Exercise", 3],
  ["Water", 4],
  ["Reading", 5],
];
export const meets = (h, e) => !!e && (h.build ? e.n >= h.goal : e.n <= h.goal);
export function stats(h, end, span) {
  const days = Array.from({ length: span }, (_, i) =>
    moveDay(end, i - span + 1),
  );
  let total = 0,
    logged = 0,
    met = 0,
    run = 0,
    best = 0;
  const cues = new Map();
  for (const d of days) {
    const e = h.logs[d];
    if (e) {
      logged++;
      total += e.n;
      if (e.cue && e.n) cues.set(e.cue, (cues.get(e.cue) || 0) + 1);
    }
    if (meets(h, e)) {
      met++;
      run++;
      best = Math.max(best, run);
    } else run = 0;
  }
  return {
    days,
    total,
    logged,
    met,
    best,
    run,
    cues: [...cues].sort((a, b) => b[1] - a[1]),
  };
}
export const contexts = [
  "",
  "Stress",
  "Social",
  "Routine",
  "Boredom",
  "After meals",
  "Energy",
  "Relaxation",
  "Other",
];
export function restoreHabits(list = []) {
  const ids = new Set();
  function check(ok) {
    if (!ok) throw Error("Invalid habit backup");
  }
  check(Array.isArray(list));
  return list.map(({ id, name, style, build, goal, logs }) => {
    check(
      typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id) && !ids.has(id),
    );
    ids.add(id);
    check(
      typeof name === "string" &&
        name.trim() &&
        name.length <= 45 &&
        typeof build === "boolean" &&
        Number.isInteger(style) &&
        styles[style] &&
        Number.isInteger(goal) &&
        goal >= Number(build) &&
        goal <= 9999 &&
        logs &&
        typeof logs === "object" &&
        !Array.isArray(logs),
    );
    const clean = {};
    for (const [d, { n, cue, note }] of Object.entries(logs)) {
      check(
        validDay(d) &&
          Number.isInteger(n) &&
          n >= 0 &&
          n <= 9999 &&
          contexts.includes(cue) &&
          typeof note === "string" &&
          note.length <= 300,
      );
      clean[d] = { n, cue, note };
    }
    return { id, name, style, build, goal, logs: clean };
  });
}
