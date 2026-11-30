import mongoose from "mongoose";

const importedSetSchema = new mongoose.Schema({
  setNumber: { type: Number, required: true, min: 1, max: 100 },
  reps: { type: Number, min: 1, max: 1000 },
  repsText: { type: String, maxlength: 80 },
  weightKg: { type: Number, min: 0, max: 2000 },
  weightText: { type: String, maxlength: 80 },
}, { _id: false });
const importedExerciseSchema = new mongoose.Schema({
  exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: "exercise", required: true },
  exerciseName: { type: String, required: true, maxlength: 120 },
  sets: { type: [importedSetSchema], required: true },
}, { _id: false });
const importedWorkoutSchema = new mongoose.Schema({
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: "trainingPlan", required: true },
  dayName: { type: String, required: true, maxlength: 80 },
  weekNumber: { type: Number, required: true, min: 1, max: 4 },
  dayOrder: { type: Number, required: true, min: 0 },
  exercises: { type: [importedExerciseSchema], required: true },
}, { timestamps: true, strict: true });
importedWorkoutSchema.index({ clientId: 1, weekNumber: -1, dayOrder: -1 });
export const importedWorkoutModel = mongoose.model("importedWorkout", importedWorkoutSchema, "importedWorkout");
