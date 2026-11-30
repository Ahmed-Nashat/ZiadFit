import mongoose, { Types } from "mongoose";
import { existingClientsRouter } from "../dist/src/modules/existing-clients/existing-clients.controller.js";
import { userModel } from "../dist/src/database/models/user.model.js";
import { trainingPlanModel } from "../dist/src/database/models/training-plan.model.js";
import { exerciseModel } from "../dist/src/database/models/exercise.model.js";
import { importedWorkoutModel } from "../dist/src/database/models/imported-workout.model.js";
import { importedHistoryBatchModel } from "../dist/src/database/models/imported-history-batch.model.js";
import { test } from "node:test";
import assert from "node:assert/strict";

const client = new Types.ObjectId(), planId = new Types.ObjectId(), exerciseId = new Types.ObjectId();
const path = "/:clientId/import-history";
const handler = existingClientsRouter.stack.find((layer) => layer.route?.path === path).route.stack.at(-1).handle;
const sample = [{ name: "Day 1", weekNumber: 1, exercises: [{ exerciseName: "Squat", historySets: [{ setNumber: 1, weightKg: 20 }, { setNumber: 2, reps: 8 }] }] }];
test("approved client history is matched to its plan, saved once, and preserves partial sets", async () => {
  const originals = [userModel.exists, importedHistoryBatchModel.init, mongoose.startSession, trainingPlanModel.findOne, exerciseModel.find, importedWorkoutModel.exists, importedHistoryBatchModel.create, importedWorkoutModel.insertMany];
  const session = { withTransaction: async (callback) => callback(), endSession: async () => {} };
  let batch, inserted, response;
  try {
    userModel.exists = async (filter) => { assert.equal(String(filter._id), String(client)); assert.equal(filter.existingClientStatus, "approved"); return { _id: client }; };
    importedHistoryBatchModel.init = async () => {};
    mongoose.startSession = async () => session;
    trainingPlanModel.findOne = () => ({ session: () => ({ lean: async () => ({ _id: planId, days: [{ name: "Day 1", weekNumber: 1, exercises: [{ exerciseId }] }] }) }) });
    exerciseModel.find = () => ({ select: () => ({ session: () => ({ lean: async () => [{ _id: exerciseId, name: "Squat" }] }) }) });
    importedWorkoutModel.exists = () => ({ session: async () => null });
    importedHistoryBatchModel.create = async (docs, options) => { batch = docs[0]; assert.equal(options.session, session); };
    importedWorkoutModel.insertMany = async (docs, options) => { inserted = docs; assert.equal(options.session, session); };
    const req = { validate: { params: { clientId: String(client) }, body: { days: sample } } };
    const res = { headersSent: false, status(code) { this.code = code; return this; }, json(value) { response = value; return value; } };
    await handler(req, res, () => {});
    assert.equal(String(batch.planId), String(planId)); assert.equal(response.data.importedDays, 1);
    assert.deepEqual(inserted[0].exercises[0].sets, sample[0].exercises[0].historySets);
    assert.equal("finishedAt" in inserted[0], false); assert.equal("status" in inserted[0], false);
    inserted = null; importedWorkoutModel.exists = () => ({ session: async () => ({ _id: new Types.ObjectId() }) });
    await assert.rejects(handler(req, res, () => {}), { status: 409 }); assert.equal(inserted, null);
    importedWorkoutModel.exists = () => ({ session: async () => null });
    req.validate.body.days = [{ ...sample[0], name: "Different day" }];
    await assert.rejects(handler(req, res, () => {}), { status: 400 }); assert.equal(inserted, null);
  } finally { [userModel.exists, importedHistoryBatchModel.init, mongoose.startSession, trainingPlanModel.findOne, exerciseModel.find, importedWorkoutModel.exists, importedHistoryBatchModel.create, importedWorkoutModel.insertMany] = originals; }
});
