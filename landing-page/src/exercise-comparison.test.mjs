import { test } from "node:test";
import assert from "node:assert/strict";
import { compareExerciseSessions } from "./exercise-comparison.js";

test("compares the heaviest current set at matching repetitions", () => {
  const result = compareExerciseSessions([{ sets: [{ reps: 10, weightKg: 20 }] }, { sets: [{ reps: 10, weightKg: 22 }, { reps: 8, weightKg: 30 }] }]);
  assert.deepEqual(result, { reps: 10, previous: 20, current: 22, percent: 10 });
});
test("does not compare missing sessions, different repetitions or a zero baseline", () => {
  assert.equal(compareExerciseSessions([]), null);
  assert.equal(compareExerciseSessions([{ sets: [{ reps: 8, weightKg: 0 }] }, { sets: [{ reps: 8, weightKg: 5 }] }]), null);
  assert.equal(compareExerciseSessions([{ sets: [{ reps: 8, weightKg: 20 }] }, { sets: [{ reps: 10, weightKg: 22 }] }]), null);
});
