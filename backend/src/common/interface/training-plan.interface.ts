import type { Types } from "mongoose";

export interface ITrainingPlan {
  clientId: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  weekGoals?: string[];
  muscleTargets?: Map<string, number>;
  days: {
    name: string;
    weekNumber?: number;
    exercises: { exerciseId: Types.ObjectId; sets: number; reps: number; repsGuidance?: string; rir?: string; warmupSets?: string; restGuidance?: string; notes?: string }[];
  }[];
  createdAt: Date;
  updatedAt: Date;
}
