import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { app } from "../dist/app.js";
import { stripApiPrefix } from "../../api/[...path].js";

test("Vercel API paths preserve routes and query strings", () => {
  assert.equal(stripApiPrefix("/api/auth/login?next=home"), "/auth/login?next=home");
  assert.equal(stripApiPrefix("/api/_cron/subscription-reminders"), "/_cron/subscription-reminders");
  assert.equal(stripApiPrefix("/apiculture"), "/apiculture");
});

test("subscription cron rejects missing and incorrect secrets", async () => {
  const original = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "test-secret";
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url = `http://127.0.0.1:${server.address().port}/_cron/subscription-reminders`;
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { authorization: "Bearer incorrect" } })).status, 401);
    delete process.env.CRON_SECRET;
    assert.equal((await fetch(url, { headers: { authorization: "Bearer test-secret" } })).status, 401);
  } finally {
    if (original === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = original;
    server.close();
  }
});
