import { test } from "node:test";
import assert from "node:assert/strict";
import { workoutSetRows } from "./workout-set-rows.js";

test("matches earlier results by set number, including sparse and zero-weight sets", () => {
  const result = workoutSetRows(3, [{ setNumber: 2, reps: 8, weightKg: 0 }], [{ setNumber: 3, reps: 9, weightKg: 20 }, { setNumber: 1, reps: 10, weightKg: 0 }]);
  assert.equal(result.length, 3);
  assert.equal(result[0].previous.weightKg, 0);
  assert.equal(result[1].current.reps, 8);
  assert.equal(result[1].previous, undefined);
  assert.equal(result[2].previous.weightKg, 20);
});

test("includes previously logged extra sets and supports a first workout", () => {
  const rows = workoutSetRows(2, [{ setNumber: 4, reps: 8 }]);
  assert.equal(rows.length, 4);
  assert.equal(rows[3].current.setNumber, 4);
  assert.equal(rows[0].previous, undefined);
});
