import mongoose, { Types } from "mongoose";
import { Router, type Request } from "express";
import { z } from "zod";
import { userModel } from "../../database/models/user.model.js";
import { subscriptionModel } from "../../database/models/subscription.model.js";
import { trainingPlanModel } from "../../database/models/training-plan.model.js";
import { exerciseModel } from "../../database/models/exercise.model.js";
import { importedWorkoutModel } from "../../database/models/imported-workout.model.js";
import { importedHistoryBatchModel } from "../../database/models/imported-history-batch.model.js";
import { roleEnum } from "../../common/enums/role.enum.js";
import { authenticate } from "../../common/middleware/auth.js";
import { roleBasedAccessMiddleware } from "../../common/middleware/authorization.js";
import { respopnseFormatter } from "../../common/middleware/response.formatter.js";
import { validator } from "../../common/middleware/vallidator.js";
import { BadRequestException, ConflictException, NotFoundException } from "../../common/exceptions/application.exception.js";
import { dedecrypting } from "../../common/security/encrypting.js";
import { sendEmail } from "../../common/services/mail.service.js";
import { previewWorkbook } from "./workbook.js";

const params = z.object({ clientId: z.string().regex(/^[a-f\d]{24}$/i) });
const historySet = z.strictObject({ setNumber: z.number().int().min(1).max(100), reps: z.number().int().min(1).max(1000).optional(), repsText: z.string().max(80).optional(), weightKg: z.number().finite().min(0).max(2000).optional(), weightText: z.string().max(80).optional() }).refine((set) => set.reps !== undefined || set.repsText || set.weightKg !== undefined || set.weightText, "Empty imported set");
const exercise = z.strictObject({ exerciseName: z.string().trim().min(1).max(120), sets: z.number().int().min(1).max(100), reps: z.number().int().min(1).max(1000), repsGuidance: z.string().max(80), rir: z.string().max(80), warmupSets: z.string().max(80), restGuidance: z.string().max(200), notes: z.string().max(1000), historySets: z.array(historySet).max(2).refine((items) => new Set(items.map((item) => item.setNumber)).size === items.length, "Duplicate set number").default([]) });
const day = z.strictObject({ name: z.string().trim().min(1).max(80), weekNumber: z.number().int().min(1).max(4), exercises: z.array(exercise).min(1).max(50) });
const previewSchema = () => z.object({ params, body: z.strictObject({ file: z.string().min(1).max(2_000_000) }) });
const approveSchema = () => z.object({ params, body: z.strictObject({ startAt: z.iso.datetime({ offset: true }), endAt: z.iso.datetime({ offset: true }), title: z.string().trim().min(1).max(120), days: z.array(day).min(1).max(28) }) });
const importExercise = exercise.extend({ reps: z.number().int().min(1).max(1000).nullable() });
const importDay = day.extend({ exercises: z.array(importExercise).min(1).max(50) });
const importHistorySchema = () => z.object({ params, body: z.strictObject({ days: z.array(importDay).min(1).max(28) }) });
const requestSchema = () => z.object({ params });
export const existingClientsRouter = Router();
const coach = [authenticate, roleBasedAccessMiddleware([roleEnum.coach])];

existingClientsRouter.get("/", ...coach, respopnseFormatter(async () => {
  const clients = await userModel.find({ role: roleEnum.client, emailVerifiedAt: { $ne: null }, existingClientStatus: { $in: ["pending", "approved", "rejected"] } }).select("firstName lastName email phoneNumber existingClientStatus createdAt").sort({ createdAt: -1 }).lean();
  return { status: 200, msg: "Existing client requests", data: clients.map((client) => ({ id: String(client._id), name: `${client.firstName} ${client.lastName}`.trim(), email: client.email, phoneNumber: dedecrypting(client.phoneNumber), status: client.existingClientStatus, createdAt: client.createdAt })) };
}));
existingClientsRouter.post("/:clientId/preview", ...coach, validator(previewSchema), respopnseFormatter(async (req: Request) => {
  const client = await userModel.exists({ _id: req.validate.params.clientId, existingClientStatus: { $in: ["pending", "approved"] }, emailVerifiedAt: { $ne: null } });
  if (!client) throw new NotFoundException("Verified client request not found");
  return { status: 200, msg: "Workbook preview", data: await previewWorkbook(req.validate.body.file) };
}));
existingClientsRouter.post("/:clientId/import-history", ...coach, validator(importHistorySchema), respopnseFormatter(async (req: Request) => {
  const clientId = new Types.ObjectId(req.validate.params.clientId);
  const client = await userModel.exists({ _id: clientId, existingClientStatus: "approved", emailVerifiedAt: { $ne: null } });
  if (!client) throw new NotFoundException("Approved client not found");
  await importedHistoryBatchModel.init();
  const session = await mongoose.startSession();
  let importedDays = 0;
  try {
    await session.withTransaction(async () => {
      const plan = await trainingPlanModel.findOne({ clientId }).session(session).lean();
      if (!plan) throw new NotFoundException("Training plan not found");
      if (plan.cycleId) throw new ConflictException("Cannot add undated history after a new cycle has started");
      const ids = plan.days.flatMap((item) => item.exercises.map((item) => item.exerciseId));
      const exercises = await exerciseModel.find({ _id: { $in: ids } }).select("name").session(session).lean();
      const byName = new Map<string, Types.ObjectId>();
      for (const item of exercises) { const key = item.name.trim().toLowerCase(); if (byName.has(key) && String(byName.get(key)) !== String(item._id)) throw new ConflictException("More than one exercise in the plan has the same name"); byName.set(key, item._id); }
      const missing = new Set<string>();
      const records = req.validate.body.days.flatMap((day: z.infer<typeof importDay>, dayOrder: number) => {
        const planDay = plan.days.find((entry) => (entry.weekNumber ?? 1) === day.weekNumber && entry.name.trim().toLowerCase() === day.name.trim().toLowerCase());
        const recorded = day.exercises.filter((item) => item.historySets.length > 0);
        if (recorded.length && !planDay) missing.add(`الأسبوع ${day.weekNumber}: ${day.name}`);
        const rows = recorded.flatMap((item) => { const id = byName.get(item.exerciseName.trim().toLowerCase()); if (!id || !planDay?.exercises.some((exercise) => String(exercise.exerciseId) === String(id))) { missing.add(item.exerciseName); return []; } return [{ exerciseId: id, exerciseName: item.exerciseName, sets: item.historySets }]; });
        return rows.length ? [{ clientId, planId: plan._id, dayName: day.name, weekNumber: day.weekNumber, dayOrder, exercises: rows }] : [];
      });
      if (missing.size) throw new BadRequestException(`بعض الأيام أو التمارين غير موجودة في الخطة الحالية: ${[...missing].slice(0, 8).join("، ")}`);
      if (!records.length) throw new BadRequestException("لا توجد مجموعات سابقة مسجلة في الملف");
      if (await importedWorkoutModel.exists({ clientId, planId: plan._id }).session(session)) throw new ConflictException("سبق استيراد سجل لهذا العميل؛ لن يتم تكراره أو استبداله");
      await importedHistoryBatchModel.create([{ clientId, planId: plan._id }], { session });
      await importedWorkoutModel.insertMany(records, { session });
      importedDays = records.length;
    });
  } catch (error: unknown) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) throw new ConflictException("سبق استيراد سجل لهذا العميل؛ لن يتم تكراره أو استبداله");
    throw error;
  } finally { await session.endSession(); }
  return { status: 200, msg: "Previous workout history imported", data: { importedDays } };
}));
existingClientsRouter.post("/:clientId/reject", ...coach, validator(requestSchema), respopnseFormatter(async (req: Request) => {
  const client = await userModel.findOneAndUpdate({ _id: req.validate.params.clientId, existingClientStatus: "pending", emailVerifiedAt: { $ne: null } }, { $set: { existingClientStatus: "rejected" } }, { returnDocument: "after" });
  if (!client) throw new ConflictException("Request is no longer pending");
  let emailSent = false;
  try { await sendEmail({ recipients: { to: client.email }, subject: "ZiadFit client request", text: `Hello ${client.firstName}, your existing client request was not approved. Please contact your coach for more information.` }); emailSent = true; } catch { console.error("Could not send existing client rejection email"); }
  return { status: 200, msg: "Request rejected", data: { emailSent } };
}));
existingClientsRouter.post("/:clientId/approve", ...coach, validator(approveSchema), respopnseFormatter(async (req: Request) => {
  const { startAt: start, endAt: end, title, days } = req.validate.body;
  const startAt = new Date(start), endAt = new Date(end), now = new Date();
  if (!Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime()) || startAt > now || endAt <= now || endAt <= startAt) throw new BadRequestException("Provide an active subscription period");
  const dayKeys = days.map((d: { weekNumber: number; name: string }) => `${d.weekNumber}:${d.name.trim().toLowerCase()}`);
  if (new Set(dayKeys).size !== dayKeys.length || [1,2,3,4].some((n) => days.filter((d: {weekNumber:number}) => d.weekNumber === n).length > 7)) throw new BadRequestException("Duplicate days or too many days in a week");
  const clientId = new Types.ObjectId(req.validate.params.clientId), coachId = new Types.ObjectId(String(req.user!._id));
  if (days.some((item: z.infer<typeof day>) => item.exercises.some((entry) => entry.historySets.length))) await importedHistoryBatchModel.init();
  const session = await mongoose.startSession();
  let recipient = "", firstName = "";
  try {
    await session.withTransaction(async () => {
      const client = await userModel.findOne({ _id: clientId, existingClientStatus: "pending", emailVerifiedAt: { $ne: null } }).session(session);
      if (!client) throw new ConflictException("Request is no longer pending");
      if (await trainingPlanModel.exists({ clientId }).session(session) || await subscriptionModel.exists({ clientId }).session(session)) throw new ConflictException("Client already has a plan or subscription");
      const names: string[] = [...new Set<string>(days.flatMap((d: {exercises: {exerciseName:string}[]}) => d.exercises.map((e) => e.exerciseName.trim())))];
      const existing = await exerciseModel.find({ name: { $in: names.map((name) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i")) }, isArchived: { $ne: true } }).session(session);
      const byName = new Map<string, Types.ObjectId>();
      for (const item of existing) { const key = item.name.toLowerCase(); if (byName.has(key)) throw new ConflictException(`More than one exercise matches ${item.name}`); byName.set(key, item._id); }
      for (const name of names) if (!byName.has(name.toLowerCase())) {
        const [created] = await exerciseModel.create([{ name, muscleGroup: "غير مصنف", equipment: "غير محدد", instructions: "يرجى مراجعة الكوتش لتعليمات التمرين.", createdBy: coachId }], { session });
        byName.set(name.toLowerCase(), created!._id);
      }
      const planDays = days.map((d: z.infer<typeof day>) => ({ name: d.name, weekNumber: d.weekNumber, exercises: d.exercises.map(({ exerciseName, historySets: _historySets, ...e }) => ({ ...e, exerciseId: byName.get(exerciseName.trim().toLowerCase())! })) }));
      const [plan] = await trainingPlanModel.create([{ clientId, createdBy: coachId, title, days: planDays }], { session });
      const history = days.flatMap((d: z.infer<typeof day>, dayOrder: number) => {
        const exercises = d.exercises.filter((e) => e.historySets.length > 0).map((e) => ({ exerciseId: byName.get(e.exerciseName.trim().toLowerCase())!, exerciseName: e.exerciseName, sets: e.historySets }));
        return exercises.length ? [{ clientId, planId: plan!._id, dayName: d.name, weekNumber: d.weekNumber, dayOrder, exercises }] : [];
      });
      if (history.length) {
        await importedHistoryBatchModel.create([{ clientId, planId: plan!._id }], { session });
        await importedWorkoutModel.insertMany(history, { session });
      }
      await subscriptionModel.create([{ clientId, activatedBy: coachId, startAt, endAt }], { session });
      const result = await userModel.updateOne({ _id: clientId, existingClientStatus: "pending" }, { $set: { existingClientStatus: "approved" } }, { session });
      if (result.modifiedCount !== 1) throw new ConflictException("Request changed during approval");
      recipient = client.email; firstName = client.firstName;
    });
  } finally { await session.endSession(); }
  let emailSent = false;
  try { await sendEmail({ recipients: { to: recipient }, subject: "Your ZiadFit account is active", text: `Hello ${firstName}, your existing client request has been approved. Sign in at https://ziadfit.vercel.app/login` }); emailSent = true; } catch { console.error("Could not send existing client approval email"); }
  return { status: 200, msg: "Request approved", data: { emailSent } };
}));
