import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { Types } from "mongoose";
import { previewWorkbook } from "../dist/src/modules/existing-clients/workbook.js";
import { existingClientSignupSchema } from "../dist/src/modules/auth/auth.validation.js";
import { userModel } from "../dist/src/database/models/user.model.js";
import { authenticateProfile } from "../dist/src/common/middleware/auth.js";
import { tokenService } from "../dist/src/common/services/token.service.js";

const payload = { firstName: "Ahmed", lastName: "Nashat", email: "client@example.com", phoneNumber: "+201012345678", password: "StrongPass123!" };
test("existing client signup requires the agreed fields and no payment proof or date of birth", async () => {
  assert.equal(existingClientSignupSchema().safeParse({ body: payload }).success, true);
  assert.equal(existingClientSignupSchema().safeParse({ body: { ...payload, phoneNumber: "" } }).success, false);
  assert.equal(existingClientSignupSchema().safeParse({ body: { ...payload, existingClientStatus: "approved" } }).success, false);
  const user = new userModel({ ...payload, existingClientStatus: "unverified" });
  assert.equal(user.validateSync(), undefined);
  const normal = new userModel(payload);
  assert.ok(normal.validateSync()?.errors.DOB);
});
test("unapproved clients can see their status but cannot access profile-protected training routes", async () => {
  const originalVerify = tokenService.verifyToken, originalFind = userModel.findById;
  const user = { _id: new Types.ObjectId(), role: 0, accountStatus: 0 };
  try {
    tokenService.verifyToken = async () => ({ ...user });
    userModel.findById = () => ({ select: () => ({ lean: async () => ({ existingClientStatus: "pending" }) }) });
    let called = false;
    await authenticateProfile({ headers: { authorization: "Bearer test" }, baseUrl: "/auth", path: "/me" }, {}, () => { called = true; });
    assert.equal(called, true);
    await assert.rejects(authenticateProfile({ headers: { authorization: "Bearer test" }, baseUrl: "/training-plans", path: "/mine" }, {}, () => {}), { status: 401 });
    userModel.findById = () => ({ select: () => ({ lean: async () => ({ existingClientStatus: "approved" }) }) });
    called = false; await authenticateProfile({ headers: { authorization: "Bearer test" }, baseUrl: "/training-plans", path: "/mine" }, {}, () => { called = true; });
    assert.equal(called, true);
  } finally { tokenService.verifyToken = originalVerify; userModel.findById = originalFind; }
});
test("workbook preview retains ranges and requires manual reps for failure exercises", async () => {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Week 1");
  sheet.getCell("B5").value = "Day 1";
  sheet.getCell("B6").value = "Squat"; sheet.getCell("C6").value = 3; sheet.getCell("E6").value = "8-10"; sheet.getCell("D6").value = "2-0";
  sheet.getCell("G6").value = "85LB"; sheet.getCell("H6").value = 8; sheet.getCell("I6").value = 45;
  sheet.getCell("B7").value = "Plank"; sheet.getCell("C7").value = 2; sheet.getCell("E7").value = "FAILURE";
  sheet.getCell("B8").value = "WEEKLY TRAINING VOLUME"; sheet.getCell("B9").value = "Chest"; sheet.getCell("C9").value = 4;
  const bytes = Buffer.from(await workbook.xlsx.writeBuffer()); const preview = await previewWorkbook(bytes.toString("base64"));
  assert.equal(preview.days.length, 1); assert.equal(preview.days[0].exercises.length, 2);
  assert.equal(preview.days[0].exercises[0].repsGuidance, "8-10"); assert.equal(preview.days[0].exercises[0].reps, 8);
  assert.equal(preview.days[0].exercises[1].reps, null); assert.ok(preview.warnings.length);
  assert.deepEqual(preview.days[0].exercises[0].historySets, [{ setNumber: 1, reps: 8, weightKg: 38.56, weightText: "85LB" }, { setNumber: 2, weightKg: 45 }]);
  await assert.rejects(previewWorkbook(Buffer.from("not an excel file").toString("base64")), { status: 400 });
});
import { existingClientsRouter } from "../dist/src/modules/existing-clients/existing-clients.controller.js";

test("coach request actions reject stale decisions and invalid subscription dates", async () => {
  const findAction = (path) => existingClientsRouter.stack.find((layer) => layer.route?.path === path).route.stack.at(-1).handle;
  const reject = findAction("/:clientId/reject"), approve = findAction("/:clientId/approve");
  const original = userModel.findOneAndUpdate;
  const id = String(new Types.ObjectId());
  const res = { headersSent: false, status() { return this; }, json() {} };
  try {
    userModel.findOneAndUpdate = async (filter) => { assert.equal(filter.existingClientStatus, "pending"); assert.deepEqual(filter.emailVerifiedAt, { $ne: null }); return null; };
    await assert.rejects(reject({ validate: { params: { clientId: id } } }, res, () => {}), { status: 409 });
    await assert.rejects(approve({ validate: { params: { clientId: id }, body: { startAt: "2026-01-01T00:00:00.000Z", endAt: "2025-01-01T00:00:00.000Z", title: "Plan", days: [] } } }, res, () => {}), { status: 400 });
  } finally { userModel.findOneAndUpdate = original; }
});
