import { dayKey, validDay, moveDay } from "./weekly.mjs";
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const id = () => crypto.randomUUID();
const label = (t, name = "Milestone") => {
  if (typeof t !== "string" || !t.trim() || t.trim().length > 240)
    throw Error(name + " needs a name of 1–240 characters.");
  return t.trim();
};
const dateOk = (s) => validDay(s) && s >= "1900-01-01" && s <= "9998-12-31";
export const daysBetween = (a, b) =>
  (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000;
export function countDown(date, today = dayKey()) {
  const n = daysBetween(today, date);
  return n === 0
    ? "Due today"
    : n === 1
      ? "Due tomorrow"
      : Math.abs(n) +
        " day" +
        (Math.abs(n) === 1 ? "" : "s") +
        (n < 0 ? " overdue" : " left");
}
export const complete = (m) =>
  m.tasks.length ? m.tasks.every((t) => t.done) : m.done;
export const activeStage = (p) => p.stages.find((m) => !complete(m));
export function ratio(m) {
  return m.tasks.length
    ? m.tasks.filter((t) => t.done).length / m.tasks.length
    : Number(!!m.done);
}
export function stats(plan) {
  const stages = plan.stages;
  const finished = stages.filter(complete).length;
  const raw = stages.reduce((n, m) => n + ratio(m), 0) / stages.length;
  return {
    finished,
    total: stages.length,
    percent:
      finished === stages.length ? 100 : Math.min(99, Math.round(100 * raw)),
  };
}
export function validSequence(stages) {
  if (!stages.length) throw Error("Add at least one milestone.");
  for (const [i, m] of stages.entries()) {
    label(m.name);
    if (!dateOk(m.start) || !dateOk(m.end) || m.start > m.end)
      throw Error("Check the dates for " + m.name + ".");
    if (i && stages[i - 1].end >= m.start)
      throw Error("Dates overlap. Shift later milestones or change the dates.");
  }
  return stages;
}
function parseEnd(raw, first) {
  if (dateOk(raw)) return raw;
  const m = raw.match(/^(\d{1,2})\s+([a-z]+)(?:,?\s+(\d{4}))?$/i);
  if (!m) throw Error("Use 20 Dec, 20 Dec 2027 or YYYY-MM-DD.");
  const month = months.indexOf(m[2].toLowerCase().slice(0, 3)) + 1;
  if (
    !month ||
    !new Date(2020, month - 1, 1)
      .toLocaleString("en-US", { month: "long" })
      .toLowerCase()
      .startsWith(m[2].toLowerCase())
  )
    throw Error("Unknown month.");
  let year = Number(m[3] || first.slice(0, 4));
  if (!m[3] && Number(first.slice(5, 7)) - month >= 6) year++;
  const date =
    year + "-" + String(month).padStart(2, "0") + "-" + m[1].padStart(2, "0");
  if (!dateOk(date)) throw Error("Invalid deadline.");
  return date;
}
export function parseRoadmap(text, first) {
  if (!dateOk(first)) throw Error("Choose the first start date.");
  let next = first;
  const stages = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const s = raw.trim();
    if (!s) return;
    try {
      const child = s.match(/^(?:[-*•]|\[ \])\s+(.+)$/);
      if (child) {
        if (!stages.length) throw Error("Put a milestone before its subtasks.");
        stages
          .at(-1)
          .tasks.push({ name: label(child[1], "Subtask"), done: false });
        return;
      }
      const parts = s.match(/^(.+)\s+(?:-|–|—|\|)\s+(.+)$/);
      if (!parts)
        throw Error("Use Topic - 20 Dec, or start a subtask with a dash.");
      const end = parseEnd(parts[2], next);
      if (end < next)
        throw Error(
          "Deadline must be on or after " + next + ". Check the year.",
        );
      stages.push({
        id: id(),
        name: label(parts[1]),
        start: next,
        end,
        done: false,
        tasks: [],
      });
      next = moveDay(end, 1);
    } catch (e) {
      throw Error("Line " + (i + 1) + " · " + e.message);
    }
  });
  return validSequence(stages);
}
export function fromFields(old, fields) {
  const remaining = [...(old?.tasks || [])];
  const tasks = fields.steps
    .split(/\r?\n/)
    .filter((t) => t.trim())
    .map((t) => {
      const name = label(t.trim().replace(/^[-•*]\s+/, ""), "Subtask");
      const index = remaining.findIndex((x) => x.name === name);
      return index >= 0 ? remaining.splice(index, 1)[0] : { name, done: false };
    });
  return {
    id: old?.id || id(),
    name: label(fields.stage),
    start: fields.start,
    end: fields.end,
    tasks,
    done: old ? complete(old) : false,
  };
}
export function putStage(stages, m, shift) {
  const i = stages.findIndex((t) => t.id === m.id);
  if (i < 0) return validSequence([...stages, m]);
  if (!dateOk(m.end)) throw Error("Choose a valid deadline.");
  const delta = daysBetween(stages[i].end, m.end);
  return validSequence(
    stages.map((s, j) =>
      j === i
        ? m
        : !shift || j < i
          ? s
          : {
              ...s,
              start: moveDay(s.start, delta),
              end: moveDay(s.end, delta),
            },
    ),
  );
}
export function toggleStage(m, index) {
  if (index === undefined) {
    const done = !complete(m);
    return { ...m, done, tasks: m.tasks.map((t) => ({ ...t, done })) };
  }
  if (!m.tasks[index]) throw Error("Subtask not found.");
  const tasks = m.tasks.map((t, i) =>
    i === index ? { ...t, done: !t.done } : t,
  );
  return { ...m, tasks, done: tasks.every((t) => t.done) };
}
export function restoreRoadmaps(plans = [], allowAlerts = false) {
  if (!Array.isArray(plans)) throw Error("Invalid roadmap backup.");
  return plans.map((p) => ({
    id: id(),
    name: label(p.name, "Roadmap"),
    daily: allowAlerts && p.daily === true,
    stages: validSequence(
      p.stages.map((m) => ({
        id: id(),
        name: label(m.name),
        start: m.start,
        end: m.end,
        done: m.done === true,
        tasks: m.tasks.map((t) => ({
          name: label(t.name, "Subtask"),
          done: t.done === true,
        })),
      })),
    ),
  }));
}
export function roadAlerts(plans = []) {
  return plans
    .filter((p) => p.daily)
    .flatMap((p) => {
      const stage = activeStage(p);
      return stage ? [{ id: p.id, start: stage.start }] : [];
    });
}
