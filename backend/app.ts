import express, { type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { timingSafeEqual } from "node:crypto";
import { dbConnection } from "./src/database/index.js";
import { publicSiteRouter, siteManagementRouter } from "./src/modules/site.controller.js";
import * as routers from "./src/modules/index.js";
import { errorHandler } from "./src/common/index.js";
import { cacheService } from "./src/common/services/cache.service.js";
import { sendSubscriptionReminders } from "./src/modules/subscriptions/subscription-reminders.js";

export const app = express();
app.use(helmet());
app.use("/site-management", express.json({ limit: "3mb" }));
app.use("/auth/signup", express.json({ limit: "3mb" }));
app.use("/existing-clients", express.json({ limit: "2mb" }));
app.use(express.json(), cors());

app.get(
  "/_cron/subscription-reminders",
  async (req: Request, res: Response) => {
    const secret = process.env.CRON_SECRET;
    const actual = Buffer.from(req.get("authorization") || "");
    const expected = Buffer.from(secret ? `Bearer ${secret}` : "");
    if (
      !secret ||
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      return res.status(401).json({ msg: "Unauthorized" });
    }
    try {
      await sendSubscriptionReminders();
      return res.status(200).json({ msg: "Reminder check completed" });
    } catch {
      console.error("Subscription reminder check failed");
      return res.status(500).json({ msg: "Reminder check failed" });
    }
  },
);
app.get("/", (_req: Request, res: Response) =>
  res.status(200).json({ msg: "Server is health" }),
);
app.use("/public", publicSiteRouter);
app.use("/site-management", siteManagementRouter);
app.use("/auth", routers.authRouter);
app.use("/existing-clients", routers.existingClientsRouter);
app.use("/user", routers.userRouter);
app.use("/subscription", routers.subscriptionRouter);
app.use("/questionnaire", routers.questionnaireRouter);
app.use("/exercises", routers.exerciseRouter);
app.use("/training-plans", routers.trainingPlanRouter);
app.use("/workouts", routers.workoutRouter);
app.use("/progress", routers.progressRouter);
app.use(errorHandler);

let initialization: Promise<void> | undefined;
export function initializeServices(): Promise<void> {
  if (!initialization) {
    initialization = (async () => {
      await dbConnection();
      await cacheService.connect();
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}
