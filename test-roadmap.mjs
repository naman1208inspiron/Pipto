import assert from "node:assert/strict";
import {
  parseRoadmap,
  daysBetween,
  countDown,
  putStage,
  fromFields,
  stats,
  activeStage,
  complete,
  toggleStage,
  restoreRoadmaps,
  roadAlerts,
} from "./src/roadmap.mjs";
import { reviewPlan } from "./src/weekly.mjs";
const bulk =
  "Arrays - 20 Dec\n- Fundamentals\n- Practice\nTwo Pointers - 24 Dec\nSliding Window - 28 Dec\nBinary Search - 3 Jan\nLinked Lists - 10 Jan";
const list = parseRoadmap(bulk, "2026-12-16");
assert.equal(list.length, 5);
assert.equal(list[3].start, "2026-12-29");
assert.equal(list[3].end, "2027-01-03");
assert.equal(list[4].start, "2027-01-04");
assert.equal(list[0].tasks.length, 2);
assert.equal(daysBetween("2026-03-07", "2026-03-09"), 2);
assert.equal(daysBetween("2026-10-31", "2026-11-02"), 2);
assert.equal(countDown("2026-12-19", "2026-12-20"), "1 day overdue");
assert.equal(countDown("2026-12-20", "2026-12-20"), "Due today");
assert.equal(countDown("2026-12-21", "2026-12-20"), "Due tomorrow");
for (const bad of [
  "",
  "—",
  "Bad date - 31 Feb",
  "Arrays - 18 Dec\nGraphs - 17 Dec",
  "Topic - 25 Dec\nOther - 25 Dec",
  "- Subtask",
  "Task - 2027-02-29",
  "Topic - 4 Dec",
  "Task - 3 Xan",
  "Topic - 99 May",
  "Task - 2/3/27",
])
  assert.throws(() => parseRoadmap(bad, "2026-12-16"), bad);
assert.equal(
  parseRoadmap("Leap — 29 February 2028", "2028-02-01")[0].end,
  "2028-02-29",
);
assert.equal(parseRoadmap("A - B | 2027-01-02", "2027-01-02")[0].name, "A - B");
const moved = putStage(list, { ...list[0], end: "2026-12-23" }, true);
assert.equal(moved[1].start, "2026-12-24");
assert.equal(moved.at(-1).end, "2027-01-13");
assert.equal(list.at(-1).end, "2027-01-10");
assert.throws(() => putStage(list, { ...list[0], end: "2026-12-21" }, false));
assert.equal(
  putStage(list, { ...list[0], end: "2026-12-18" }, false)[1].start,
  "2026-12-21",
);
assert.equal(
  putStage(list, { ...list[0], end: "2026-12-18" }, true)[1].start,
  "2026-12-19",
);
assert.throws(() => putStage(list, { ...list[1], start: "2026-12-20" }, true));
const p = { name: "Study", id: "sample", daily: true, stages: list };
assert.equal(stats(p).percent, 0);
list[0] = toggleStage(list[0], 0);
assert.equal(stats(p).percent, 10);
assert.equal(complete(list[0]), false);
const edit = fromFields(list[0], {
  stage: "Test",
  start: list[0].start,
  end: list[0].end,
  steps: "Practice\nFundamentals\nRevise",
});
assert.deepEqual(
  edit.tasks.map((t) => t.done),
  [false, true, false],
);
assert.equal(activeStage(p).name, "Arrays");
assert.deepEqual(roadAlerts([p]), [{ id: p.id, start: "2026-12-16" }]);
const settings = {
  evening: false,
  eveningTime: "20:00",
  items: [{ tab: "todo", title: "Hidden" }],
  targets: [],
  roadmaps: [p],
};
const summary = reviewPlan(settings);
assert.equal(summary.enabled, true);
assert.deepEqual(summary.due, []);
assert(!JSON.stringify(summary).includes("Arrays"));
list[0] = toggleStage(list[0], 1);
assert.equal(activeStage(p).name, "Two Pointers");
assert.equal(roadAlerts([p])[0].start, "2026-12-21");
const restored = restoreRoadmaps([p])[0];
assert.notEqual(restored.id, p.id);
assert.equal(restored.daily, false);
assert.deepEqual(stats(restored), stats(p));
assert.deepEqual(restoreRoadmaps(), []);
assert.throws(() => restoreRoadmaps([{ ...p, stages: [] }]));
for (let i = 1; i < list.length; i++) list[i] = toggleStage(list[i]);
assert.equal(stats(p).percent, 100);
assert.equal(reviewPlan(settings).enabled, false);
list[0] = toggleStage(list[0], 0);
assert.equal(stats(p).percent, 90);
assert.equal(activeStage(p).name, "Arrays");
console.log(
  "PASS bulk, invalid dates, leap year, rollover, rescheduling, progress, reminders, privacy and restore",
  Intl.DateTimeFormat().resolvedOptions().timeZone,
);
