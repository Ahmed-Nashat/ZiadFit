import { Types } from "mongoose";
import { exerciseRepo } from "../../common/repo/exercise.repo.js";
import { BadRequestException, NotFoundException } from "../../common/exceptions/application.exception.js";
import { exerciseModel } from "../../database/models/exercise.model.js";

const standardMuscleGroups = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Legs", "Hamstrings and glutes", "Calves", "Core", "Full body", "Cardio"];

interface ExerciseData {
  name: string;
  muscleGroup: string;
  equipment: string;
  instructions: string;
  videoUrl?: string;
}

class ExerciseService {
  async getMuscleGroups() {
    const existing = await exerciseModel.distinct("muscleGroup");
    const groups = new Map<string, string>();
    for (const group of [...standardMuscleGroups, ...existing]) {
      if (typeof group !== "string") continue;
      const normalized = group.trim();
      if (normalized && !groups.has(normalized.toLowerCase())) groups.set(normalized.toLowerCase(), normalized);
    }
    return [...groups.values()];
  }

  private async normalizeMuscleGroup(value: string) {
    const groups = await this.getMuscleGroups();
    const match = groups.find((group) => group.toLowerCase() === value.trim().toLowerCase());
    if (!match) throw new BadRequestException("Select a valid muscle group");
    return match;
  }

  async createExercise(coachId: string, data: ExerciseData) {
    const muscleGroup = await this.normalizeMuscleGroup(data.muscleGroup);
    return exerciseRepo.create({
      data: { ...data, muscleGroup, createdBy: new Types.ObjectId(coachId) },
    });
  }

  async getExercises(page: number, limit: number, muscleGroup?: string, name?: string, status: "active" | "archived" = "active") {
    const escaped = muscleGroup?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const escapedName = name?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return exerciseRepo.paggination({
      page,
      limit,
      filter: { isArchived: status === "archived" ? true : { $ne: true }, ...(escaped ? { muscleGroup: new RegExp(escaped, "i") } : {}), ...(escapedName ? { name: new RegExp(escapedName, "i") } : {}) },
      options: { sort: { createdAt: -1, _id: -1 } },
    });
  }

  async searchExercises(name: string, page: number, limit: number) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return exerciseRepo.paggination({
      filter: { name: new RegExp(escaped, "i"), isArchived: { $ne: true } },
      page,
      limit,
      options: { sort: { createdAt: -1, _id: -1 } },
    });
  }

  async updateExercise(exerciseId: string, data: Partial<Omit<ExerciseData, "videoUrl">> & { videoUrl?: string | null }) {
    const { videoUrl, ...fields } = data;
    if (fields.muscleGroup !== undefined) fields.muscleGroup = await this.normalizeMuscleGroup(fields.muscleGroup);
    const exercise = await exerciseRepo.findOneAndUpdate({
      filter: { _id: new Types.ObjectId(exerciseId), isArchived: { $ne: true } },
      update: { $set: { ...fields, ...(typeof videoUrl === "string" ? { videoUrl } : {}) }, ...(videoUrl === null ? { $unset: { videoUrl: "" } } : {}) },
      options: { runValidators: true },
    });
    if (!exercise) throw new NotFoundException("Exercise not found");
    return exercise;
  }

  async archiveExercise(exerciseId: string) {
    const exercise = await exerciseRepo.findOneAndUpdate({
      filter: { _id: new Types.ObjectId(exerciseId), isArchived: { $ne: true } },
      update: { $set: { isArchived: true } },
      options: { runValidators: true },
    });
    if (!exercise) throw new NotFoundException("Exercise not found or already archived");
    return exercise;
  }

  async unarchiveExercise(exerciseId: string) {
    const exercise = await exerciseRepo.findOneAndUpdate({
      filter: { _id: new Types.ObjectId(exerciseId), isArchived: true },
      update: { $set: { isArchived: false } },
      options: { runValidators: true },
    });
    if (!exercise) throw new NotFoundException("Exercise not found or not archived");
    return exercise;
  }
}

export const exerciseService = new ExerciseService();
