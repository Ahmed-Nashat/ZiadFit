import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const clientTrainingPlanSchema = () => z.object({ params: z.object({ clientId: objectId }) });

export const deleteTrainingDaySchema = () => z.object({
  params: z.object({ clientId: objectId, dayName: z.string().trim().min(1).max(80) }),
  query: z.object({ week: z.coerce.number().int().min(1).max(4).default(1) }).default({ week: 1 }),
});

export const createTrainingPlanSchema = () => z.object({
  body: z.strictObject({
    clientId: objectId,
    title: z.string().trim().min(1).max(120),
    previousDayName: z.string().trim().min(1).max(80).optional(),
    weekGoals: z.array(z.string().trim().max(500)).max(4).optional(),
    muscleTargets: z.record(z.string().trim().min(1).max(80).regex(/^[^.$]+$/), z.number().int().min(0).max(1000)).optional(),
    days: z.array(z.strictObject({
      name: z.string().trim().min(1).max(80),
      weekNumber: z.number().int().min(1).max(4).optional(),
      exercises: z.array(z.strictObject({
        exerciseName: z.string().trim().min(1).max(120),
        sets: z.number().int().min(1).max(100),
        reps: z.number().int().min(1).max(1000),
        repsGuidance: z.string().trim().min(1).max(80).optional(),
        rir: z.string().trim().min(1).max(80).optional(),
        warmupSets: z.string().trim().min(1).max(80).optional(),
        restGuidance: z.string().trim().min(1).max(200).optional(),
        notes: z.string().trim().min(1).max(1000).optional(),
      })).min(1).max(50),
    })).min(1).max(7),
  }).refine((body) => !body.previousDayName || body.days.length === 1, "Editing a day requires exactly one day"),
});

export const listTrainingPlansSchema = () => z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  }),
});
