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

test("does not compare imported sets when repetitions are missing", () => {
  assert.equal(compareExerciseSessions([{ sets: [{ weightKg: 20 }] }, { sets: [{ weightKg: 22 }] }]), null);
});

test("does not assume chronological order for imported days within one week", () => {
  assert.equal(compareExerciseSessions([{ imported: true, weekNumber: 1, sets: [{ reps: 8, weightKg: 20 }] }, { imported: true, weekNumber: 1, sets: [{ reps: 8, weightKg: 25 }] }]), null);
});

test("does not compare an undated import against a workout saved before it was imported", () => {
  assert.equal(compareExerciseSessions([{ imported: true, importedAt: "2026-11-30T00:00:00Z", sets: [{ reps: 8, weightKg: 20 }] }, { recordedAt: "2026-11-01T00:00:00Z", sets: [{ reps: 8, weightKg: 25 }] }]), null);
});
