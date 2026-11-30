import type { Types } from "mongoose";

export interface IWorkout {
  clientId: Types.ObjectId;
  planId: Types.ObjectId;
  cycleId?: Types.ObjectId;
  dayName: string;
  weekNumber?: number;
  status: "inProgress" | "completed";
  startedAt: Date;
  finishedAt?: Date;
  exercises: {
    exerciseId: Types.ObjectId;
    exerciseName: string;
    targetSets: number;
    targetReps: number;
    repsGuidance?: string;
    rir?: string;
    warmupSets?: string;
    restGuidance?: string;
    notes?: string;
    sets: { setNumber: number; reps: number; weightKg?: number }[];
  }[];
  createdAt: Date;
  updatedAt: Date;
}
