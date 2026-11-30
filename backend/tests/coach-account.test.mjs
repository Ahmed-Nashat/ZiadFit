import { test } from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import bcrypt from "bcrypt";
import { userService } from "../dist/src/modules/users/user.service.js";
import { userUpdateSchema, changePasswordSchema } from "../dist/src/modules/users/user.validation.js";
import { userRepo } from "../dist/src/common/repo/user.repo.js";
import { cacheService } from "../dist/src/common/services/cache.service.js";
import { dedecrypting } from "../dist/src/common/security/encrypting.js";

const coachId = new Types.ObjectId(), coach = { _id: coachId, role: 1 };
test("coach profile update uses the authenticated account and encrypts the phone number", async () => {
  const update = userRepo.findOneAndUpdate, del = cacheService.del;
  try {
    const number = "+201012345678";
    userRepo.findOneAndUpdate = async ({ filter, update: change }) => {
      assert.equal(String(filter._id), String(coachId));
      assert.notEqual(change.$set.phoneNumber, number);
      assert.equal(dedecrypting(change.$set.phoneNumber), number);
      return { _id: coachId, firstName: change.$set.firstName, lastName: change.$set.lastName, phoneNumber: change.$set.phoneNumber, email: "coach@example.com", role: 1 };
    };
    cacheService.del = async () => {};
    const result = await userService.updateUser({ user: coach, userData: { firstName: "Ziad", lastName: "Coach", phoneNumber: number } });
    assert.equal(result.phoneNumber, number); assert.equal(result.firstName, "Ziad");
    assert.equal(userUpdateSchema().safeParse({ body: { firstName: "Ziad", role: 0 } }).success, false);
  } finally { userRepo.findOneAndUpdate = update; cacheService.del = del; }
});
test("coach password change checks the current password and revokes cached credentials", async () => {
  const find = userRepo.findById, update = userRepo.findOneAndUpdate, del = cacheService.del;
  const hash = await bcrypt.hash("CurrentPass1", 4); let updated = false, cleared = false;
  try {
    userRepo.findById = async ({ id }) => { assert.equal(String(id), String(coachId)); return { password: hash }; };
    userRepo.findOneAndUpdate = async ({ filter, update: change }) => { assert.equal(String(filter._id), String(coachId)); assert.equal(filter.password, hash); assert.ok(change.$set.credentialsChangedAt); assert.equal(await bcrypt.compare("NewPassword1", change.$set.password), true); updated = true; return { _id: coachId }; };
    cacheService.del = async () => { cleared = true; };
    await assert.rejects(userService.changePassword({ user: coach, currentPassword: "wrong", newPassword: "NewPassword1" }), { status: 400 }); assert.equal(updated, false);
    await userService.changePassword({ user: coach, currentPassword: "CurrentPass1", newPassword: "NewPassword1" }); assert.equal(updated, true); assert.equal(cleared, true);
    assert.equal(changePasswordSchema().safeParse({ body: { currentPassword: "CurrentPass1", newPassword: "NewPassword1", cPassword: "different" } }).success, false);
  } finally { userRepo.findById = find; userRepo.findOneAndUpdate = update; cacheService.del = del; }
});
