import { Types, type HydratedDocument } from "mongoose";
import { roleEnum } from "../../common/enums/role.enum.js";
import { NotFoundException } from "../../common/exceptions/application.exception.js";
import { checkInRepo } from "../../common/repo/check-in.repo.js";
import { userRepo } from "../../common/repo/user.repo.js";
import { checkInModel } from "../../database/models/check-in.model.js";
import { workoutModel } from "../../database/models/workout.model.js";
import { trainingPlanModel } from "../../database/models/training-plan.model.js";
import { exerciseModel } from "../../database/models/exercise.model.js";
import { questionnaireModel } from "../../database/models/questionnaire.model.js";
import { userModel } from "../../database/models/user.model.js";
import { calculateWorkbookProgress } from "./workbook-progress.js";
import type { ICheckIn } from "../../common/interface/check-in.interface.js";

class ProgressService {
  async getTraineeOverview(clientId: string) {
    const id = new Types.ObjectId(clientId);
    const [client, questionnaire, plan, summary, progress] = await Promise.all([
      userModel.findOne({ _id: id, role: roleEnum.client }).select("firstName lastName DOB").lean(),
      questionnaireModel.findOne({ clientId: id }).select("answers").lean(),
      trainingPlanModel.findOne({ clientId: id }).select("createdBy cycleStartedAt createdAt").lean(),
      this.getSummary(clientId),
      this.getWorkbookProgress(clientId),
    ]);
    if (!client) throw new NotFoundException("Client not found");
    const coach = plan ? await userModel.findById(plan.createdBy).select("firstName lastName").lean() : null;
    const answers = questionnaire?.answers ?? null;
    const startingWeightKg = answers?.weightKg ?? summary.firstWeightKg;
    const currentWeightKg = summary.latestWeightKg ?? startingWeightKg;
    const planned = progress.weeks.reduce((total, week) => total + week.plannedExercises, 0);
    const completed = progress.weeks.reduce((total, week) => total + week.completedExercises, 0);
    const birth = client.DOB ? new Date(client.DOB) : null;
    const now = new Date();
    const age = birth && Number.isFinite(birth.getTime()) ? now.getUTCFullYear() - birth.getUTCFullYear() - (now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate()) ? 1 : 0) : null;
    return {
      name: `${client.firstName} ${client.lastName}`.trim(), age,
      coachName: coach ? `${coach.firstName} ${coach.lastName}`.trim() : null,
      cycleStartedAt: plan?.cycleStartedAt ?? plan?.createdAt ?? null,
      answers,
      startingWeightKg, currentWeightKg,
      weightChangeKg: startingWeightKg != null && currentWeightKg != null ? Math.round((currentWeightKg - startingWeightKg) * 100) / 100 : null,
      completedExercises: completed, plannedExercises: planned,
      adherencePercent: planned ? Math.round(completed / planned * 100) : null,
      weeks: progress.weeks.map((week) => ({ week: week.week, muscles: week.muscles })),
    };
  }
  async getCycles(clientId: string, coach = false) {
    if (coach) await this.getClient(clientId);
    const plan = await trainingPlanModel.findOne({ clientId: new Types.ObjectId(clientId) }).lean();
    if (!plan) return [];
    return [
      { id: "current", title: plan.title, startedAt: plan.cycleStartedAt ?? plan.createdAt, endedAt: null, current: true },
      ...(plan.archivedCycles ?? []).slice().reverse().map((cycle) => ({ id: String(cycle.cycleId), title: cycle.title, startedAt: cycle.startedAt, endedAt: cycle.endedAt, current: false })),
    ];
  }

  async getWorkbookProgress(clientId: string, cycleId = "current") {
    const id = new Types.ObjectId(clientId);
    const plan = await trainingPlanModel.findOne({ clientId: id }).lean();
    if (!plan) {
      if (cycleId !== "current") throw new NotFoundException("Training cycle not found");
      return calculateWorkbookProgress([], [], []);
    }
    const cycle = cycleId === "current" ? null : (plan.archivedCycles ?? []).find((entry) => String(entry.cycleId) === cycleId);
    if (cycleId !== "current" && !cycle) throw new NotFoundException("Training cycle not found");
    const selected = cycle ?? plan;
    const selectedCycleId = cycle ? (cycle.legacy ? null : cycle.cycleId) : plan.cycleId;
    const cycleFilter = selectedCycleId ? { cycleId: selectedCycleId } : { cycleId: null };
    const [workouts, exercises] = await Promise.all([
      workoutModel.find({ clientId: id, planId: plan._id, ...cycleFilter, status: "completed", weekNumber: { $gte: 1, $lte: 4 } }).sort({ finishedAt: -1, _id: -1 }).lean(),
      exerciseModel.find({ _id: { $in: selected.days.flatMap((day) => day.exercises.map((exercise) => exercise.exerciseId)) } }).select("name muscleGroup").lean(),
    ]);
    return { ...calculateWorkbookProgress(selected.days, workouts, exercises), muscleTargets: selected.muscleTargets instanceof Map ? Object.fromEntries(selected.muscleTargets) : (selected.muscleTargets ?? {}) };
  }

  async getClientWorkbookProgress(clientId: string, cycleId = "current") {
    await this.getClient(clientId);
    return this.getWorkbookProgress(clientId, cycleId);
  }
  private formatCheckIn(checkIn: HydratedDocument<ICheckIn>) {
    const { clientId: _clientId, ...data } = checkIn.toObject();
    return data;
  }

  private async getClient(clientId: string) {
    const client = await userRepo.findOne({
      filter: { _id: new Types.ObjectId(clientId), role: roleEnum.client },
      projection: { firstName: 1, lastName: 1 },
    });
    if (!client) throw new NotFoundException("Client not found");
    return client;
  }

  async submitCheckIn(clientId: string, data: { weightKg: number; bodyFatPercent?: number; note?: string }) {
    const checkIn = await checkInRepo.create({ data: { clientId: new Types.ObjectId(clientId), weightKg: data.weightKg, ...(data.bodyFatPercent !== undefined ? { bodyFatPercent: data.bodyFatPercent } : {}), ...(data.note !== undefined ? { note: data.note } : {}) } });
    return this.formatCheckIn(checkIn);
  }

  async getCheckIns(clientId: string, page: number, limit: number) {
    const result = await checkInRepo.paggination({
      filter: { clientId: new Types.ObjectId(clientId) }, page, limit,
      options: { sort: { createdAt: -1, _id: -1 } },
    });
    return { ...result, data: result.data.map((checkIn) => this.formatCheckIn(checkIn)) };
  }

  async getClientCheckIns(clientId: string, page: number, limit: number) {
    const client = await this.getClient(clientId);
    return { clientName: `${client.firstName} ${client.lastName}`.trim(), ...await this.getCheckIns(clientId, page, limit) };
  }

  async getSummary(clientId: string) {
    const id = new Types.ObjectId(clientId);
    const now = new Date();
    const [first, recent, checkInCount, completedWorkouts, latestWorkout, exerciseCounts, periodCounts] = await Promise.all([
      checkInModel.findOne({ clientId: id }).sort({ createdAt: 1, _id: 1 }).select("weightKg createdAt").lean(),
      checkInModel.find({ clientId: id }).sort({ createdAt: -1, _id: -1 }).limit(12).select("weightKg bodyFatPercent createdAt").lean(),
      checkInModel.countDocuments({ clientId: id }),
      workoutModel.countDocuments({ clientId: id, status: "completed" }),
      workoutModel.findOne({ clientId: id, status: "completed" }).sort({ finishedAt: -1, _id: -1 }).select("finishedAt").lean(),
      workoutModel.aggregate<{ count: number; sets: number }>([
        { $match: { clientId: id, status: "completed" } },
        { $unwind: "$exercises" },
        { $match: { "exercises.sets.0": { $exists: true } } },
        { $group: { _id: null, count: { $sum: 1 }, sets: { $sum: { $size: "$exercises.sets" } } } },
      ]),
      workoutModel.aggregate<{ thisWeek: number; lastWeek: number; thisMonth: number; lastMonth: number }>([
        { $match: { clientId: id, status: "completed", finishedAt: { $type: "date", $lte: now } } },
        { $set: {
          weekStart: { $dateTrunc: { date: now, unit: "week", startOfWeek: "monday", timezone: "Africa/Cairo" } },
          monthStart: { $dateTrunc: { date: now, unit: "month", timezone: "Africa/Cairo" } },
        } },
        { $group: {
          _id: null,
          thisWeek: { $sum: { $cond: [{ $gte: ["$finishedAt", "$weekStart"] }, 1, 0] } },
          lastWeek: { $sum: { $cond: [{ $and: [
            { $gte: ["$finishedAt", { $dateSubtract: { startDate: "$weekStart", unit: "week", amount: 1, timezone: "Africa/Cairo" } }] },
            { $lt: ["$finishedAt", "$weekStart"] },
          ] }, 1, 0] } },
          thisMonth: { $sum: { $cond: [{ $gte: ["$finishedAt", "$monthStart"] }, 1, 0] } },
          lastMonth: { $sum: { $cond: [{ $and: [
            { $gte: ["$finishedAt", { $dateSubtract: { startDate: "$monthStart", unit: "month", amount: 1, timezone: "Africa/Cairo" } }] },
            { $lt: ["$finishedAt", "$monthStart"] },
          ] }, 1, 0] } },
        } },
      ]),
    ]);
    const latest = recent[0];
    const previous = recent[1];
    const change = (a: number, b: number) => Math.round((a - b) * 100) / 100;
    return {
      checkInCount,
      firstWeightKg: first?.weightKg ?? null,
      latestWeightKg: latest?.weightKg ?? null,
      latestCheckInAt: latest?.createdAt ?? null,
      changeFromFirstKg: first && latest ? change(latest.weightKg, first.weightKg) : null,
      changeFromPreviousKg: previous && latest ? change(latest.weightKg, previous.weightKg) : null,
      weightHistory: recent.reverse().map((entry) => ({ weightKg: entry.weightKg, recordedAt: entry.createdAt })),
      bodyFatHistory: recent.filter((entry) => entry.bodyFatPercent !== undefined).map((entry) => ({ bodyFatPercent: entry.bodyFatPercent, recordedAt: entry.createdAt })),
      completedWorkouts,
      completedExercises: exerciseCounts[0]?.count ?? 0,
      completedSets: exerciseCounts[0]?.sets ?? 0,
      workoutPeriods: { thisWeek: periodCounts[0]?.thisWeek ?? 0, lastWeek: periodCounts[0]?.lastWeek ?? 0, thisMonth: periodCounts[0]?.thisMonth ?? 0, lastMonth: periodCounts[0]?.lastMonth ?? 0 },
      lastWorkoutAt: latestWorkout?.finishedAt ?? null,
    };
  }

  async getClientSummary(clientId: string) {
    const client = await this.getClient(clientId);
    return { clientName: `${client.firstName} ${client.lastName}`.trim(), ...await this.getSummary(clientId) };
  }

  async getClientExerciseSummary(clientId: string) {
    const client = await this.getClient(clientId);
    const result = await workoutModel.aggregate<{
      comparableExercises: number;
      averageChangePercent: number;
      increased: number;
      decreased: number;
      unchanged: number;
    }>([
      { $match: { clientId: new Types.ObjectId(clientId), status: "completed", finishedAt: { $type: "date" } } },
      { $unwind: "$exercises" },
      { $unwind: "$exercises.sets" },
      { $match: { "exercises.sets.weightKg": { $type: "number" } } },
      { $group: { _id: { exerciseId: "$exercises.exerciseId", workoutId: "$_id" }, finishedAt: { $first: "$finishedAt" }, maxWeight: { $max: "$exercises.sets.weightKg" } } },
      { $sort: { "_id.exerciseId": 1, finishedAt: -1, "_id.workoutId": -1 } },
      { $group: { _id: "$_id.exerciseId", weights: { $push: "$maxWeight" }, count: { $sum: 1 } } },
      { $match: { count: { $gte: 2 } } },
      { $project: { latest: { $arrayElemAt: ["$weights", 0] }, previous: { $arrayElemAt: ["$weights", 1] } } },
      { $match: { previous: { $gt: 0 } } },
      { $project: { changePercent: { $multiply: [{ $divide: [{ $subtract: ["$latest", "$previous"] }, "$previous"] }, 100] } } },
      { $group: {
        _id: null,
        comparableExercises: { $sum: 1 },
        averageChangePercent: { $avg: "$changePercent" },
        increased: { $sum: { $cond: [{ $gt: ["$changePercent", 0] }, 1, 0] } },
        decreased: { $sum: { $cond: [{ $lt: ["$changePercent", 0] }, 1, 0] } },
        unchanged: { $sum: { $cond: [{ $eq: ["$changePercent", 0] }, 1, 0] } },
      } },
    ]);
    const summary = result[0];
    return {
      clientName: `${client.firstName} ${client.lastName}`.trim(),
      comparableExercises: summary?.comparableExercises ?? 0,
      averageChangePercent: summary ? Math.round(summary.averageChangePercent * 100) / 100 : null,
      increased: summary?.increased ?? 0,
      decreased: summary?.decreased ?? 0,
      unchanged: summary?.unchanged ?? 0,
    };
  }

  async getExerciseProgress(clientId: string, exerciseName: string) {
    const escaped = exerciseName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`^${escaped}$`, "i");
    const workouts = await workoutModel.find({
      clientId: new Types.ObjectId(clientId),
      status: "completed",
      exercises: { $elemMatch: { exerciseName: pattern, "sets.0": { $exists: true } } },
    }).sort({ finishedAt: -1, _id: -1 }).limit(12).select("finishedAt dayName exercises").lean();
    const sessions = workouts.flatMap((workout) => workout.exercises
      .filter((exercise) => pattern.test(exercise.exerciseName) && exercise.sets.length > 0)
      .map((exercise) => {
        const weights = exercise.sets.flatMap((set) => set.weightKg === undefined ? [] : [set.weightKg]);
        return {
          dayName: workout.dayName,
          finishedAt: workout.finishedAt ?? null,
          bestWeightKg: weights.length ? Math.max(...weights) : null,
          totalReps: exercise.sets.reduce((total, set) => total + set.reps, 0),
          sets: exercise.sets.map(({ setNumber, reps, weightKg }) => ({ setNumber, reps, ...(weightKg !== undefined ? { weightKg } : {}) })),
        };
      })).reverse();
    return { exerciseName, sessions };
  }

  async getClientExerciseProgress(clientId: string, exerciseName: string) {
    const client = await this.getClient(clientId);
    return { clientName: `${client.firstName} ${client.lastName}`.trim(), ...await this.getExerciseProgress(clientId, exerciseName) };
  }

  async getRecentCheckIns(page: number, limit: number) {
    const result = await checkInRepo.paggination({ page, limit, options: { sort: { createdAt: -1, _id: -1 } } });
    const clients = result.data.length ? await userRepo.findMany({
      filter: { _id: { $in: result.data.map((entry) => entry.clientId) }, role: roleEnum.client },
      projection: { firstName: 1, lastName: 1 },
    }) : [];
    const names = new Map(clients.map((client) => [String(client._id), `${client.firstName} ${client.lastName}`.trim()]));
    return { ...result, data: result.data.map((entry) => ({ ...this.formatCheckIn(entry), clientName: names.get(String(entry.clientId)) ?? null })) };
  }
}

export const progressService = new ProgressService();
