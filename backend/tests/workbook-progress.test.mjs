import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateWorkbookProgress, addImportedWeights } from "../dist/src/modules/progress/workbook-progress.js";
import { createTrainingPlanSchema } from "../dist/src/modules/training-plans/training-plan.validation.js";
import { startWorkoutSchema } from "../dist/src/modules/workouts/workout.validation.js";
import { submitCheckInSchema } from "../dist/src/modules/progress/progress.validation.js";

test("week metrics distinguish session attendance, completed exercises and planned sets", () => {
  const days = [{ name: "A", weekNumber: 1, exercises: [{ exerciseId: "x", sets: 2 }, { exerciseId: "y", sets: 3 }] }, { name: "A", weekNumber: 2, exercises: [{ exerciseId: "x", sets: 4 }] }];
  const workouts = [{ weekNumber: 1, dayName: "A", exercises: [{ exerciseId: "x", targetSets: 2, sets: [{ reps: 8, weightKg: 10 }, { reps: 8, weightKg: 12 }] }, { exerciseId: "y", targetSets: 3, sets: [] }] }];
  const result = calculateWorkbookProgress(days, workouts, [{ _id: "x", name: "Press", muscleGroup: "Chest" }, { _id: "y", name: "Row", muscleGroup: "Back" }]);
  assert.equal(result.weeks[0].attendancePercent, 100);
  assert.equal(result.weeks[0].adherencePercent, 50);
  assert.equal(result.weeks[0].muscles.Chest, 2);
  assert.equal(result.weeks[1].muscles.Chest, 4);
  assert.deepEqual(result.exerciseWeights[0].weights, [12, null, null, null]);
  assert.equal(result.weeks[2].attendancePercent, null);
});

test("weekly plans and body-fat check-ins accept bounded data", () => {
  const day = { name: "A", weekNumber: 4, exercises: [{ exerciseName: "Press", sets: 2, reps: 8, repsGuidance: "8-10", rir: "2-0", warmupSets: "2-1", restGuidance: "90 seconds" }] };
  const body = { clientId: "507f1f77bcf86cd799439011", title: "Plan", weekGoals: ["a", "b", "c", "d"], days: [day] };
  assert.equal(createTrainingPlanSchema().safeParse({ body }).success, true);
  assert.equal(createTrainingPlanSchema().safeParse({ body: { ...body, days: [{ ...day, weekNumber: 5 }] } }).success, false);
  assert.equal(startWorkoutSchema().safeParse({ body: { dayName: "A", weekNumber: 4 } }).success, true);
  assert.equal(submitCheckInSchema().safeParse({ body: { weightKg: 70, bodyFatPercent: 101 } }).success, false);
  assert.equal(submitCheckInSchema().safeParse({ body: { weightKg: 70, bodyFatPercent: 0 } }).success, true);
});

test("saving the same day in week two preserves week one", async () => {
  const [{ trainingPlanService }, { trainingPlanRepo }, { userRepo }, { exerciseRepo }, { trainingPlanModel }] = await Promise.all([
    import("../dist/src/modules/training-plans/training-plan.service.js"), import("../dist/src/common/repo/training-plan.repo.js"), import("../dist/src/common/repo/user.repo.js"), import("../dist/src/common/repo/exercise.repo.js"), import("../dist/src/database/models/training-plan.model.js"),
  ]);
  const id = "507f1f77bcf86cd799439011", exerciseId = "507f1f77bcf86cd799439013";
  const saved = { user: userRepo.findOne, users: userRepo.findMany, exercises: exerciseRepo.findMany, find: trainingPlanRepo.findOne, update: trainingPlanRepo.findOneAndUpdate };
  try {
    userRepo.findOne = async () => ({ _id: id }); userRepo.findMany = async () => [];
    exerciseRepo.findMany = async () => [{ _id: exerciseId, name: "Press" }];
    const old = new trainingPlanModel({ clientId: id, createdBy: id, title: "Plan", days: [{ name: "A", weekNumber: 1, exercises: [{ exerciseId, sets: 2, reps: 8 }] }] }); old.__v = 1;
    trainingPlanRepo.findOne = async () => old;
    trainingPlanRepo.findOneAndUpdate = async ({ update }) => { assert.deepEqual(update.$set.days.map((day) => day.weekNumber), [1, 2]); assert.equal(update.$set.days[0].exercises[0].sets, 2); assert.equal(update.$set.days[1].exercises[0].sets, 4); return new trainingPlanModel({ ...old.toObject(), ...update.$set }); };
    await trainingPlanService.createTrainingPlan(id, { clientId: id, title: "Plan", days: [{ name: "A", weekNumber: 2, exercises: [{ exerciseName: "Press", sets: 4, reps: 10 }] }] });
  } finally { userRepo.findOne = saved.user; userRepo.findMany = saved.users; exerciseRepo.findMany = saved.exercises; trainingPlanRepo.findOne = saved.find; trainingPlanRepo.findOneAndUpdate = saved.update; }
});

test("imported weights appear in weekly progress without claiming attendance", () => {
  const days = [{ name: "A", weekNumber: 1, exercises: [{ exerciseId: "x", sets: 2 }] }, { name: "A", weekNumber: 2, exercises: [{ exerciseId: "x", sets: 2 }] }];
  const exercises = [{ _id: "x", name: "Press", muscleGroup: "Chest" }];
  const base = calculateWorkbookProgress(days, [], exercises);
  const result = addImportedWeights(base, [{ weekNumber: 1, exercises: [{ exerciseId: "x", sets: [{ weightKg: 20 }, {}] }] }, { weekNumber: 2, exercises: [{ exerciseId: "x", sets: [{ weightKg: 25 }] }] }], days, exercises);
  assert.deepEqual(result.exerciseWeights[0].weights, [20,25,null,null]);
  assert.equal(result.exerciseWeights[0].changeKg, 5);
  assert.equal(result.weeks[0].completedSessions, 0);
  assert.equal(result.weeks[0].completedExercises, 0);
});
