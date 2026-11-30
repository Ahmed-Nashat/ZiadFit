import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { progressService } from '../dist/src/modules/progress/progress.service.js';
import { trainingPlanService } from '../dist/src/modules/training-plans/training-plan.service.js';
import { trainingPlanModel } from '../dist/src/database/models/training-plan.model.js';
import { importedWorkoutModel } from "../dist/src/database/models/imported-workout.model.js";
import { workoutModel } from '../dist/src/database/models/workout.model.js';
import { exerciseModel } from '../dist/src/database/models/exercise.model.js';
import { exerciseRepo } from '../dist/src/common/repo/exercise.repo.js';
import { trainingPlanRepo } from '../dist/src/common/repo/training-plan.repo.js';
import { userRepo } from '../dist/src/common/repo/user.repo.js';

const client = new Types.ObjectId(), planId = new Types.ObjectId(), oldId = new Types.ObjectId(), newId = new Types.ObjectId();
const days = [{ name: 'Day 1', weekNumber: 1, exercises: [{ exerciseId: new Types.ObjectId(), sets: 3, reps: 10 }] }];

test('cycle reports isolate legacy and current workouts and reject unknown cycles', async () => {
  const saved = [trainingPlanModel.findOne, workoutModel.find, exerciseModel.find, importedWorkoutModel.find];
  const filters = [];
  try {
    trainingPlanModel.findOne = () => ({ lean: async () => ({ _id: planId, cycleId: newId, days, archivedCycles: [{ cycleId: oldId, legacy: true, days }] }) });
    workoutModel.find = (filter) => { filters.push(filter); return { sort: () => ({ lean: async () => [] }) }; };
    exerciseModel.find = () => ({ select: () => ({ lean: async () => [] }) });
    importedWorkoutModel.find = () => ({ lean: async () => [] });
    await progressService.getWorkbookProgress(String(client));
    await progressService.getWorkbookProgress(String(client), String(oldId));
    assert.equal(String(filters[0].cycleId), String(newId));
    assert.equal(filters[1].cycleId, null);
    assert.equal(String(filters[1].clientId), String(client));
    await assert.rejects(progressService.getWorkbookProgress(String(client), String(new Types.ObjectId())), { status: 404 });
  } finally { [trainingPlanModel.findOne, workoutModel.find, exerciseModel.find, importedWorkoutModel.find] = saved; }
});

test('starting a cycle preserves the old plan and blocks an active workout', async () => {
  const saved = [userRepo.findOne, trainingPlanRepo.findOne, trainingPlanRepo.findOneAndUpdate, workoutModel.exists, userRepo.findMany, exerciseRepo.findMany];
  const document = new trainingPlanModel({ _id: planId, clientId: client, createdBy: new Types.ObjectId(), title: 'Plan', days, createdAt: new Date(), __v: 2 });
  try {
    userRepo.findOne = async () => ({ _id: client });
    trainingPlanRepo.findOne = async () => document;
    workoutModel.exists = async () => ({ _id: new Types.ObjectId() });
    await assert.rejects(trainingPlanService.startCycle(String(client)), { status: 409 });
    workoutModel.exists = async () => null;
    trainingPlanRepo.findOneAndUpdate = async ({ filter, update }) => {
      assert.equal(filter.__v, 2);
      assert.equal(update.$push.archivedCycles.legacy, true);
      assert.equal(update.$push.archivedCycles.days[0].name, 'Day 1');
      assert.ok(update.$set.cycleId);
      return null;
    };
    await assert.rejects(trainingPlanService.startCycle(String(client)), { status: 409 });
    trainingPlanRepo.findOneAndUpdate = async ({ update }) => {
      assert.equal(update.$push.archivedCycles.legacy, true);
      assert.equal(update.$push.archivedCycles.days[0].name, 'Day 1');
      assert.notEqual(String(update.$set.cycleId), String(update.$push.archivedCycles.cycleId));
      return document;
    };
    userRepo.findMany = async () => [];
    exerciseRepo.findMany = async () => [];
    assert.equal((await trainingPlanService.startCycle(String(client))).title, 'Plan');
  } finally { [userRepo.findOne, trainingPlanRepo.findOne, trainingPlanRepo.findOneAndUpdate, workoutModel.exists, userRepo.findMany, exerciseRepo.findMany] = saved; }
});
