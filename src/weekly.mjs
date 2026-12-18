import { roadAlerts } from "./roadmap.mjs";
// Calendar keys use local dates at noon, including across DST and year boundaries.
const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d = new Date()) =>
  String(d.getFullYear()).padStart(4, "0") +
  "-" +
  pad(d.getMonth() + 1) +
  "-" +
  pad(d.getDate());
export const atNoon = (s) => new Date(s + "T12:00:00");
export function validDay(s) {
  return (
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    dayKey(atNoon(s)) === s
  );
}
export function moveDay(s, n) {
  const d = atNoon(s);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export function monday(s = dayKey()) {
  return moveDay(s, -((atNoon(s).getDay() + 6) % 7));
}
export const inWeek = (goal, w) =>
  goal.start <= w && (!goal.end || goal.end >= w);
export function quota(goal, w) {
  const last = Object.keys(goal.rates)
    .filter((k) => k <= w)
    .sort()
    .pop();
  return goal.rates[last] || 1;
}
export function progress(goal, w) {
  const amount = quota(goal, w),
    count = goal.logs[w] || 0;
  return { amount, count, met: count >= amount };
}
export function totals(goals, w) {
  let completed = 0,
    total = 0,
    logged = 0,
    needed = 0;
  for (const goal of goals) {
    if (!inWeek(goal, w)) continue;
    const { count, amount, met } = progress(goal, w);
    total++;
    completed += Number(met);
    logged += Math.min(count, amount);
    needed += amount;
  }
  return {
    completed,
    total,
    logged,
    needed,
    percent: needed ? Math.round((logged / needed) * 100) : 0,
  };
}
export function upsertGoal(
  old,
  { title, start, end, amount },
  today = dayKey(),
) {
  const current = monday(today);
  if (!title?.trim() || title.trim().length > 120)
    throw Error("Give the target a name up to 120 characters.");
  if (!Number.isInteger(amount) || amount < 1 || amount > 9999)
    throw Error("Choose 1 to 9,999 check-ins per week.");
  if (!validDay(start) || (end && !validDay(end)))
    throw Error("Choose a valid start and end date.");
  const first = monday(start),
    last = end ? monday(end) : "";
  if (last && last < first)
    throw Error("Choose a final week on or after the first week.");
  if (!old && first < current) throw Error("Start this week or later.");
  if (old && old.start !== first && old.start <= current)
    throw Error("The start of an active target is fixed.");
  if (
    old &&
    Object.keys(old.logs).some(
      (w) => old.logs[w] && (w < first || (last && w > last)),
    )
  )
    throw Error("This range would remove a recorded check-in.");
  const rates = old && first === old.start ? { ...old.rates } : {};
  const effective = first > current ? first : current;
  if (!old || first !== old.start || amount !== quota(old, effective))
    rates[effective] = amount;
  return {
    id: old?.id || crypto.randomUUID(),
    title: title.trim(),
    start: first,
    end: last,
    rates,
    logs: old?.logs || {},
  };
}
export function logGoal(goal, w, delta, today = dayKey()) {
  if (w !== monday(today) || !inWeek(goal, w))
    throw Error("Only the current week accepts check-ins.");
  const { count, amount } = progress(goal, w);
  if (
    (delta !== 1 && delta !== -1) ||
    (delta > 0 && count >= amount) ||
    count + delta < 0
  )
    throw Error("That count is outside the weekly target.");
  const logs = { ...goal.logs, [w]: count + delta };
  if (!logs[w]) delete logs[w];
  return { ...goal, logs };
}
export function restoreGoals(list = []) {
  if (!Array.isArray(list)) throw Error("Invalid targets.");
  const validMonday = (s) => validDay(s) && monday(s) === s;
  return list.map((g) => {
    if (
      !g ||
      typeof g.title !== "string" ||
      !g.title.trim() ||
      !validMonday(g.start) ||
      (g.end !== "" && (!validMonday(g.end) || g.end < g.start)) ||
      !g.rates?.[g.start]
    )
      throw Error("Invalid target in backup.");
    const validate = (v, min) => {
      if (!v || typeof v !== "object" || Array.isArray(v))
        throw Error("Invalid target history.");
      for (const [week, n] of Object.entries(v))
        if (!validMonday(week) || !Number.isInteger(n) || n < min || n > 9999)
          throw Error("Invalid target count.");
      return { ...v };
    };
    return {
      id: crypto.randomUUID(),
      title: g.title,
      start: g.start,
      end: g.end,
      rates: validate(g.rates, 1),
      logs: validate(g.logs, 0),
    };
  });
}
export const dueDay = (x) =>
  validDay(x.due) ? x.due : x.remind ? dayKey(new Date(x.remind)) : "";
export function reviewPlan(state) {
  const roads = roadAlerts(state.roadmaps);
  if (!state.evening && !roads.length) return { enabled: false };
  const [h, m] = state.eveningTime.split(":").map(Number);
  const due = state.items
    .filter((i) => i.tab === "todo" && !i.done)
    .map(dueDay);
  const ranges = state.targets.map((g) => ({
    start: g.start,
    end: g.end,
    met: Object.fromEntries(
      Object.keys(g.logs)
        .filter((w) => progress(g, w).met)
        .map((w) => [w, true]),
    ),
  }));
  return {
    enabled: true,
    minutes: h * 60 + m,
    daily: !!state.dailyGoals,
    due: state.evening ? due : [],
    ranges: state.evening ? ranges : [],
    roads,
  };
}
