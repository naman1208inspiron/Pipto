import assert from "node:assert/strict";
import {
  monday,
  moveDay,
  upsertGoal,
  progress,
  totals,
  logGoal,
  restoreGoals,
  reviewPlan,
} from "./src/weekly.mjs";
const first = "2026-12-28",
  second = "2027-01-04",
  third = "2027-01-11";
assert.equal(monday("2027-01-03"), first);
assert.equal(monday("2024-02-29"), "2024-02-26");
assert.equal(moveDay("2026-03-02", 7), "2026-03-09");
assert.equal(moveDay("2026-10-26", 7), "2026-11-02");
const make = {
  title: "Run",
  start: "2026-12-31",
  end: "2027-01-06",
  amount: 2,
};
let goal = upsertGoal(null, make, first);
assert.equal(goal.start, first);
assert.equal(goal.end, second);
assert.throws(() => upsertGoal(null, { ...make, end: "2026-12-20" }, first));
assert.throws(() => upsertGoal(null, { ...make, amount: 0 }, first));
assert.throws(() => logGoal(goal, second, 1, first));
assert.throws(() => logGoal(goal, first, -1, first));
goal = logGoal(goal, first, 1, first);
goal = logGoal(goal, first, 1, first);
assert.throws(() => logGoal(goal, first, 1, first));
assert.equal(progress(goal, first).met, true);
assert.equal(progress(goal, second).count, 0);
assert.equal(totals([goal], third).total, 0);
goal = upsertGoal(goal, { ...make, amount: 3 }, second);
assert.equal(progress(goal, first).amount, 2);
assert.equal(progress(goal, second).amount, 3);
goal = logGoal(goal, second, 1, second);
goal = logGoal(goal, second, -1, second);
assert.equal(totals([goal], second).logged, 0);
const restored = restoreGoals(JSON.parse(JSON.stringify([goal])))[0];
assert.deepEqual(restored.logs, goal.logs);
assert.notEqual(restored.id, goal.id);
assert.throws(() => restoreGoals([{ ...goal, start: "bad" }]));
const settings = {
  evening: true,
  eveningTime: "20:30",
  targets: [goal],
  items: [
    { tab: "todo", done: true },
    { tab: "todo", title: "Sensitive" },
    { tab: "notes" },
    { tab: "todo", due: third },
    { tab: "todo", remind: new Date(2027, 0, 4, 10).getTime() },
  ],
};
const p = reviewPlan(settings);
assert.equal(p.minutes, 1230);
assert.deepEqual(p.due, ["", third, second]);
assert.deepEqual(p.ranges[0].met, { [first]: true });
assert(!JSON.stringify(p).includes("Sensitive"));
assert.deepEqual(reviewPlan({ ...settings, evening: false }), {
  enabled: false,
});
console.log(
  "PASS weekly model, year and DST boundaries, quotas, completion, undo, restore and reminder data in",
  Intl.DateTimeFormat().resolvedOptions().timeZone,
);
