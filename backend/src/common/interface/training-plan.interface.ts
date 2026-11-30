import type { Types } from "mongoose";

export interface ITrainingPlan {
  clientId: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  weekGoals?: string[];
  muscleTargets?: Map<string, number>;
  cycleId?: Types.ObjectId;
  cycleStartedAt?: Date;
  archivedCycles?: { cycleId: Types.ObjectId; legacy: boolean; startedAt: Date; endedAt: Date; title: string; weekGoals?: string[]; muscleTargets?: Map<string, number>; days: ITrainingPlan["days"] }[];
  days: {
    name: string;
    weekNumber?: number;
    exercises: { exerciseId: Types.ObjectId; sets: number; reps: number; repsGuidance?: string; rir?: string; warmupSets?: string; restGuidance?: string; notes?: string }[];
  }[];
  createdAt: Date;
  updatedAt: Date;
}
