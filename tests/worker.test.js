import test from "node:test";
import assert from "node:assert/strict";
import worker, { verifyTelegramInitData } from "../src/index.js";

const encoder = new TextEncoder();
const botToken = "123456789:TEST_TOKEN_FOR_UNIT_TESTS";

async function sign(keyBytes, message) {
  const key = await crypto.subtle.importKey(
    "raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

function toHex(bytes) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function makeInitData({ authDate = Math.floor(Date.now() / 1000), user = { id: 987654321, first_name: "Test" } } = {}) {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    query_id: "test-query",
    user: JSON.stringify(user),
  });
  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = await sign(encoder.encode("WebAppData"), botToken);
  params.set("hash", toHex(await sign(secretKey, checkString)));
  return params.toString();
}

test("accepts correctly signed and fresh Telegram initData", async () => {
  const raw = await makeInitData();
  const user = await verifyTelegramInitData(raw, botToken);
  assert.equal(user.id, 987654321);
  assert.equal(user.first_name, "Test");
});

test("rejects initData signed with a different bot token", async () => {
  const raw = await makeInitData();
  assert.equal(await verifyTelegramInitData(raw, "different-token"), null);
});

test("rejects tampered initData", async () => {
  const raw = new URL(await makeInitData(), "https://example.test");
  raw.searchParams.set("user", JSON.stringify({ id: 987654321, first_name: "Tampered" }));
  assert.equal(await verifyTelegramInitData(raw.searchParams.toString(), botToken), null);
});

test("rejects expired Telegram initData", async () => {
  const raw = await makeInitData({ authDate: Math.floor(Date.now() / 1000) - 86401 });
  assert.equal(await verifyTelegramInitData(raw, botToken), null);
});

test("rejects initData dated too far in the future", async () => {
  const raw = await makeInitData({ authDate: Math.floor(Date.now() / 1000) + 61 });
  assert.equal(await verifyTelegramInitData(raw, botToken), null);
});

test("rejects oversized or incomplete initData", async () => {
  assert.equal(await verifyTelegramInitData("x".repeat(16385), botToken), null);
  assert.equal(await verifyTelegramInitData("auth_date=123", botToken), null);
});

test("health endpoint reports a connected D1 binding", async () => {
  const env = { DB: { prepare: () => ({ first: async () => ({ ok: 1 }) }) } };
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/health"), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, service: "mushmind-api", database: "connected" });
});

test("protected profile endpoint rejects missing Telegram authorization", async () => {
  const response = await worker.fetch(
    new Request("https://mush.chetap.ir/api/me"),
    { DB: {}, BOT_TOKEN: botToken }
  );
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "telegram_auth_required" });
});

test("Telegram webhook rejects a missing secret header", async () => {
  const response = await worker.fetch(
    new Request("https://mush.chetap.ir/telegram/webhook", { method: "POST", body: "{}" }),
    { DB: {}, TELEGRAM_WEBHOOK_SECRET: "a-secure-test-secret" }
  );
  assert.equal(response.status, 401);
});
