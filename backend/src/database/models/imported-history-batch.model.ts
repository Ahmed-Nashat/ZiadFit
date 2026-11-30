import mongoose from "mongoose";
const importedHistoryBatchSchema = new mongoose.Schema({
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: "trainingPlan", required: true, unique: true },
}, { timestamps: true, strict: true });
export const importedHistoryBatchModel = mongoose.model("importedHistoryBatch", importedHistoryBatchSchema, "importedHistoryBatch");
