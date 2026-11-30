import { test } from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { progressService } from "../dist/src/modules/progress/progress.service.js";
import { userModel } from "../dist/src/database/models/user.model.js";
import { questionnaireModel } from "../dist/src/database/models/questionnaire.model.js";
import { trainingPlanModel } from "../dist/src/database/models/training-plan.model.js";
import { progressRouter } from "../dist/src/modules/progress/progress.controller.js";

const id = new Types.ObjectId(), coach = new Types.ObjectId();
const selected = (value) => ({ select: () => ({ lean: async () => value }) });
test("overview derives adherence, starting weight and weekly muscles from the client's data", async () => {
  const saved = [userModel.findOne, userModel.findById, questionnaireModel.findOne, trainingPlanModel.findOne, progressService.getSummary, progressService.getWorkbookProgress];
  try {
    userModel.findOne = (filter) => { assert.equal(String(filter._id), String(id)); return selected({ firstName: "Test", lastName: "Client", DOB: new Date("2000-01-01") }); };
    userModel.findById = () => selected({ firstName: "Test", lastName: "Coach" });
    questionnaireModel.findOne = (filter) => { assert.equal(String(filter.clientId), String(id)); return selected({ answers: { weightKg: 70, primaryGoal: "Strength" } }); };
    trainingPlanModel.findOne = () => selected({ createdBy: coach, createdAt: new Date("2026-01-01") });
    progressService.getSummary = async () => ({ firstWeightKg: 71, latestWeightKg: 74 });
    progressService.getWorkbookProgress = async () => ({ weeks: [{ week: 1, plannedExercises: 4, completedExercises: 2, muscles: { Legs: 9 } }, { week: 2, plannedExercises: 2, completedExercises: 1, muscles: {} }] });
    const data = await progressService.getTraineeOverview(String(id));
    assert.equal(data.startingWeightKg, 70); assert.equal(data.currentWeightKg, 74); assert.equal(data.weightChangeKg, 4);
    assert.equal(data.adherencePercent, 50); assert.equal(data.plannedExercises, 6); assert.equal(data.weeks[0].muscles.Legs, 9);
    userModel.findOne = () => selected(null);
    await assert.rejects(progressService.getTraineeOverview(String(id)), { status: 404 });
  } finally { [userModel.findOne, userModel.findById, questionnaireModel.findOne, trainingPlanModel.findOne, progressService.getSummary, progressService.getWorkbookProgress] = saved; }
});
test("overview routes are registered separately for client and coach", () => {
  const paths = progressRouter.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
  assert.ok(paths.includes("/me/overview")); assert.ok(paths.includes("/clients/:clientId/overview"));
});
