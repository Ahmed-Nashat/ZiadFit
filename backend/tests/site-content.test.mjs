import { test } from "node:test";
import assert from "node:assert/strict";
import { siteContentSchema } from "../dist/src/modules/site.controller.js";
const sample = () => ({ phone: "201012345678", paymentNumber: "01012345678", transformations: [{ label: "Result", before: "/images/a.jpg", after: "data:image/webp;base64,YWJj" }], certificates: [{ title: "Certificate", issuer: "Issuer", image: "/images/certificate.png" }], plans: [{ label: "Month", price: 650, offerPrice: 500 }, { label: "Two", price: 1100, offerPrice: null }, { label: "Three", price: 1500, offerPrice: null }] });
test("landing page validates photos, prices and both contact numbers", () => {
  assert.equal(siteContentSchema.safeParse(sample()).success, true);
  const invalidOffer = sample(); invalidOffer.plans[0].offerPrice = 700; assert.equal(siteContentSchema.safeParse(invalidOffer).success, false);
  const invalidImage = sample(); invalidImage.transformations[0].before = "javascript:alert(1)"; assert.equal(siteContentSchema.safeParse(invalidImage).success, false);
  const invalidPhone = sample(); invalidPhone.paymentNumber = "bad"; assert.equal(siteContentSchema.safeParse(invalidPhone).success, false);
  const emptyLists = sample(); emptyLists.transformations = []; emptyLists.certificates = []; assert.equal(siteContentSchema.safeParse(emptyLists).success, true);
});
