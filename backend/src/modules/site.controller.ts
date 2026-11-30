import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../common/middleware/auth.js";
import { roleBasedAccessMiddleware } from "../common/middleware/authorization.js";
import { roleEnum } from "../common/enums/role.enum.js";

const image = z.string().max(180000).refine((value) => /^\/images\/[a-zA-Z0-9._-]+$/.test(value) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value), "Invalid image");
export const siteContentSchema = z.object({
  phone: z.string().regex(/^20\d{10}$/),
  paymentNumber: z.string().regex(/^01\d{9}$/),
  transformations: z.array(z.object({ label: z.string().trim().min(1).max(80), before: image, after: image }).strict()).max(8),
  certificates: z.array(z.object({ title: z.string().trim().min(1).max(120), issuer: z.string().trim().max(160), image }).strict()).max(8),
  plans: z.array(z.object({ label: z.string().trim().min(1).max(30), price: z.number().nonnegative().max(1000000), offerPrice: z.number().nonnegative().max(1000000).nullable() }).strict().refine((p) => p.offerPrice === null || p.offerPrice < p.price)).length(3),
}).strict();
const siteSchema = new mongoose.Schema({ _id: { type: String, default: "landing" }, content: { type: mongoose.Schema.Types.Mixed, required: true } }, { versionKey: false });
const Site = mongoose.models.siteContent || mongoose.model("siteContent", siteSchema, "siteContent");
export const publicSiteRouter = Router();
publicSiteRouter.get("/site", async (_req, res) => {
  const doc = await Site.findById("landing").lean();
  res.set("Cache-Control", "no-store");
  return res.json(doc ? { published: true, content: doc.content } : { published: false });
});
export const siteManagementRouter = Router();
siteManagementRouter.use(authenticate, roleBasedAccessMiddleware([roleEnum.coach]));
siteManagementRouter.put("/", async (req, res) => {
  const parsed = siteContentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "راجع الأرقام والصور والأسعار، وتأكد أن سعر العرض أقل من السعر الأصلي." });
  await Site.findOneAndUpdate({ _id: "landing" }, { $set: { content: parsed.data } }, { upsert: true });
  return res.json({ data: parsed.data });
});
