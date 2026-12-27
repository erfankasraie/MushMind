import test from "node:test";
import assert from "node:assert/strict";
import worker, {
  verifyTelegramInitData, BROWSER_SESSION_COOKIE, BROWSER_SESSION_TTL_SECONDS,
  browserSessionCookie, hashBrowserSessionToken
} from "../src/index.js";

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
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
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
  const raw = new URLSearchParams(await makeInitData());
  raw.set("user", JSON.stringify({ id: 987654321, first_name: "Tampered" }));
  assert.equal(await verifyTelegramInitData(raw.toString(), botToken), null);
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


test("browser sessions use a 30-day secure HttpOnly host-only cookie", () => {
  assert.equal(BROWSER_SESSION_TTL_SECONDS, 30 * 24 * 60 * 60);
  const cookie = browserSessionCookie("opaque-token");
  assert.match(cookie, /^__Host-mushmind_session=opaque-token;/);
  assert.match(cookie, /Max-Age=2592000/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.equal(cookie.includes("Domain="), false);
});

test("browser session tokens are stored as one-way SHA-256 hashes", async () => {
  const first = await hashBrowserSessionToken("opaque-session-token");
  const second = await hashBrowserSessionToken("another-session-token");
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, "opaque-session-token");
  assert.notEqual(first, second);
});

test("browser session endpoint restores the player from the HttpOnly cookie", async () => {
  const token = "browser-session-test-token";
  const tokenHash = await hashBrowserSessionToken(token);
  const player = { id: "tg_987654321", telegram_id: "987654321", first_name: "Test", points: 0, coins: 250, xp: 0 };
  const env = {
    DB: {
      prepare(sql) {
        assert.match(sql, /FROM browser_sessions s/);
        return { bind(hash, now) {
          assert.equal(hash, tokenHash);
          assert.ok(Number.isInteger(now));
          return { first: async () => player };
        } };
      }
    }
  };
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/auth/session", {
    headers: { cookie: `${BROWSER_SESSION_COOKIE}=${token}` }
  }), env);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.authenticated, true);
  assert.equal(payload.player.id, player.id);
});

test("browser session endpoint rejects expired or unknown cookies", async () => {
  const env = {
    DB: {
      prepare() {
        return { bind() { return { first: async () => null }; } };
      }
    }
  };
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/auth/session", {
    headers: { cookie: `${BROWSER_SESSION_COOKIE}=unknown-token` }
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { authenticated: false, player: null });
});

test("browser logout revokes the stored session and clears its cookie", async () => {
  const token = "browser-session-to-revoke";
  const tokenHash = await hashBrowserSessionToken(token);
  let deletedHash = null;
  const env = {
    DB: {
      prepare(sql) {
        assert.match(sql, /DELETE FROM browser_sessions/);
        return { bind(hash) {
          deletedHash = hash;
          return { run: async () => ({ success: true }) };
        } };
      }
    }
  };
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/auth/logout", {
    method: "POST",
    headers: {
      origin: "https://mush.chetap.ir",
      cookie: `${BROWSER_SESSION_COOKIE}=${token}`
    }
  }), env);
  assert.equal(response.status, 200);
  assert.equal(deletedHash, tokenHash);
  assert.match(response.headers.get("set-cookie"), /Max-Age=0/);
  assert.match(response.headers.get("set-cookie"), /HttpOnly/);
});

test("browser logout rejects cross-origin requests", async () => {
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/auth/logout", {
    method: "POST",
    headers: { origin: "https://attacker.example" }
  }), { DB: {} });
  assert.equal(response.status, 403);
});


test("Telegram browser login nonce endpoint rejects cross-origin requests", async () => {
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/auth/telegram-oidc/nonce", {
    method: "POST",
    headers: { origin: "https://attacker.example" }
  }), { TELEGRAM_LOGIN_CLIENT_ID: "9030412418", BOT_TOKEN: botToken });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "same_origin_required" });
});


test("Telegram Mini App authorization takes precedence over a stale browser cookie", async () => {
  const initData = await makeInitData();
  const player = { id: "tg_987654321", telegram_id: "987654321", first_name: "Test", points: 0, coins: 250, xp: 0 };
  const env = {
    BOT_TOKEN: botToken,
    DB: {
      prepare(sql) {
        assert.match(sql, /FROM players WHERE telegram_id/);
        return { bind(telegramId) {
          assert.equal(telegramId, "987654321");
          return { first: async () => player };
        } };
      }
    }
  };
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/auth/session", {
    headers: {
      authorization: `tma ${initData}`,
      cookie: `${BROWSER_SESSION_COOKIE}=stale-cookie`
    }
  }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).player.id, player.id);
});

test("cookie-authenticated state-changing requests reject cross-origin origins", async () => {
  const response = await worker.fetch(new Request("https://mush.chetap.ir/api/me", {
    method: "POST",
    headers: {
      origin: "https://attacker.example",
      cookie: `${BROWSER_SESSION_COOKIE}=some-session`
    }
  }), { DB: {} });
  assert.equal(response.status, 401);
});
