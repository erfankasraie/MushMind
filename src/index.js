import { getLevelProgress, utcDateKey, XP_REWARDS } from "./progression.js";
import { evaluateSequenceAnswer } from "./puzzles.js";
import { getQuizConfig, shuffleOptionOrder, reorderOptions, getOriginalOptionIndex, getDisplayedOptionIndex } from "./quiz.js";
import { PATH_RULES, evaluatePathProgress, getStageDetails, nextStageNumber } from "./path-progression.js";
import { LEARNING_RULES, buildChapterStageStates, getChapterNumberForStage, isChapterUnlocked } from "./learning-path.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const encoder = new TextEncoder();
const DAY_SECONDS = 24 * 60 * 60;
const BROWSER_SESSION_COOKIE = "__Host-mushmind_session";
const BROWSER_SESSION_TTL_SECONDS = 30 * DAY_SECONDS;

function getCookie(request, name) {
  const cookieHeader = request.headers.get("cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return null;
}

function isSameOriginRequest(request) {
  const origin = request.headers.get("origin");
  return Boolean(origin && origin === new URL(request.url).origin);
}

function newBrowserSessionToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function hashBrowserSessionToken(token) {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

function browserSessionCookie(token, maxAge = BROWSER_SESSION_TTL_SECONDS) {
  return `${BROWSER_SESSION_COOKIE}=${token}; Max-Age=${maxAge}; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

function clearBrowserSessionCookie() {
  return `${BROWSER_SESSION_COOKIE}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

function constantTimeEqual(a = "", b = "") {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function hmac(keyBytes, message) {
  const key = await crypto.subtle.importKey(
    "raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}


async function verifyTelegramWidgetAuth(data, botToken) {
  if (!data || !botToken || typeof data !== "object" || Array.isArray(data)) return null;
  const hash = typeof data.hash === "string" ? data.hash.toLowerCase() : "";
  const authDate = Number(data.auth_date), userId = Number(data.id);
  if (!/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(userId) || userId <= 0 || !Number.isInteger(authDate)) return null;
  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > DAY_SECONDS) return null;
  const entries = Object.entries(data).filter(([key]) => key !== "hash").sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const checkString = entries.map(([key, value]) => `${key}=${value}`).join("\n");
  const secretKey = await crypto.subtle.digest("SHA-256", encoder.encode(botToken));
  if (!constantTimeEqual(hex(await hmac(new Uint8Array(secretKey), checkString)), hash)) return null;
  return {
    id: userId,
    first_name: typeof data.first_name === "string" ? data.first_name.slice(0, 256) : "",
    last_name: typeof data.last_name === "string" ? data.last_name.slice(0, 256) : null,
    username: typeof data.username === "string" ? data.username.slice(0, 64) : null,
    language_code: typeof data.language_code === "string" ? data.language_code.slice(0, 16) : null,
    auth_date: authDate, hash
  };
}

let telegramOidcJwks = null;
let telegramOidcJwksExpiresAt = 0;

function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function base64UrlDecode(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("invalid_base64url");
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(value)));
}
async function createTelegramLoginNonce(botToken) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const payload = String(issuedAt) + "." + base64UrlEncode(random);
  const signature = base64UrlEncode(await hmac(encoder.encode(botToken), payload));
  return payload + "." + signature;
}
async function verifyTelegramLoginNonce(nonce, botToken) {
  if (!nonce || typeof nonce !== "string" || nonce.length > 256 || !botToken) return false;
  const parts = nonce.split(".");
  if (parts.length !== 3 || !/^\d+$/.test(parts[0])) return false;
  const issuedAt = Number(parts[0]);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(issuedAt) || issuedAt > now + 30 || now - issuedAt > 300) return false;
  const expected = base64UrlEncode(await hmac(encoder.encode(botToken), parts[0] + "." + parts[1]));
  return constantTimeEqual(expected, parts[2]);
}
async function getTelegramOidcJwks() {
  if (telegramOidcJwks && telegramOidcJwksExpiresAt > Date.now()) return telegramOidcJwks;
  const response = await fetch("https://oauth.telegram.org/.well-known/jwks.json", {
    headers: { accept: "application/json" },
    cf: { cacheTtl: 3600, cacheEverything: true }
  });
  if (!response.ok) throw new Error("telegram_oidc_keys_unavailable");
  const payload = await response.json();
  if (!Array.isArray(payload.keys)) throw new Error("telegram_oidc_keys_invalid");
  telegramOidcJwks = payload.keys;
  telegramOidcJwksExpiresAt = Date.now() + 3600_000;
  return telegramOidcJwks;
}
async function verifyTelegramOidcToken(token, env, expectedNonce = null) {
  try {
    if (!token || typeof token !== "string" || token.length > 16_384 || !env.TELEGRAM_LOGIN_CLIENT_ID) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const header = decodeJwtPart(parts[0]);
    const claims = decodeJwtPart(parts[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
    if (claims.iss !== "https://oauth.telegram.org") return null;
    const audiences = Array.isArray(claims.aud) ? claims.aud.map(String) : [String(claims.aud || "")];
    if (!audiences.includes(String(env.TELEGRAM_LOGIN_CLIENT_ID))) return null;
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isInteger(claims.exp) || claims.exp <= now ||
        !Number.isInteger(claims.iat) || claims.iat > now + 60 ||
        now - claims.iat > 3660) return null;
    if (expectedNonce !== null && (!claims.nonce || !constantTimeEqual(String(claims.nonce), expectedNonce))) return null;
    const userId = Number(claims.id);
    if (!Number.isSafeInteger(userId) || userId <= 0) return null;
    const jwks = await getTelegramOidcJwks();
    const jwk = jwks.find((key) => key.kid === header.kid && key.kty === "RSA" && (!key.alg || key.alg === "RS256"));
    if (!jwk) return null;
    const publicKey = await crypto.subtle.importKey(
      "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
    );
    const validSignature = await crypto.subtle.verify(
      { name: "RSASSA-PKCS1-v1_5" }, publicKey, base64UrlDecode(parts[2]),
      encoder.encode(parts[0] + "." + parts[1])
    );
    if (!validSignature) return null;
    const name = typeof claims.name === "string" ? claims.name.slice(0, 256) : "";
    return {
      id: userId,
      first_name: typeof claims.given_name === "string" ? claims.given_name.slice(0, 128) : (name.split(" ")[0] || ""),
      last_name: typeof claims.family_name === "string" ? claims.family_name.slice(0, 128) : null,
      username: typeof claims.preferred_username === "string" ? claims.preferred_username.slice(0, 64) : null,
      language_code: null
    };
  } catch { return null; }
}

function decodeWidgetToken(token) {
  try {
    if (!token || token.length > 12000 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
    const base64 = token.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0))));
  } catch { return null; }
}

async function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken || initData.length > 16_384) return null;
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!receivedHash || !Number.isInteger(authDate)) return null;
  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > DAY_SECONDS) return null;

  const entries = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = entries.map(([key, value]) => `${key}=${value}`).join("\n");
  const secretKey = await hmac(encoder.encode("WebAppData"), botToken);
  const calculatedHash = hex(await hmac(secretKey, dataCheckString));
  if (!constantTimeEqual(calculatedHash, receivedHash.toLowerCase())) return null;

  try {
    const user = JSON.parse(params.get("user") || "null");
    if (!user || !Number.isSafeInteger(user.id)) return null;
    return user;
  } catch {
    return null;
  }
}

async function requirePlayer(request, env) {
  const authorization = request.headers.get("authorization") || "";
  const miniAppMatch = authorization.match(/^tma\s+(.+)$/i);
  const widgetMatch = authorization.match(/^tg-widget\s+([A-Za-z0-9_-]+)$/i);
  const oidcMatch = authorization.match(/^tg-oidc\s+([A-Za-z0-9_.-]+)$/i);
  let user = null;

  if (authorization) {
    user = miniAppMatch
      ? await verifyTelegramInitData(miniAppMatch[1], env.BOT_TOKEN)
      : oidcMatch
        ? await verifyTelegramOidcToken(oidcMatch[1], env)
        : widgetMatch
          ? await verifyTelegramWidgetAuth(decodeWidgetToken(widgetMatch[1]), env.BOT_TOKEN)
          : null;
    if (!user) return null;
  } else {
    const browserToken = getCookie(request, BROWSER_SESSION_COOKIE);
    if (!browserToken || (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !isSameOriginRequest(request))) return null;
    const tokenHash = await hashBrowserSessionToken(browserToken);
    const now = Math.floor(Date.now() / 1000);
    return await env.DB.prepare(`
      SELECT p.id, p.telegram_id, p.username, p.first_name, p.last_name, p.points, p.coins, p.xp, p.created_at
      FROM browser_sessions s
      JOIN players p ON p.id = s.player_id
      WHERE s.token_hash = ? AND s.expires_at > ?
    `).bind(tokenHash, now).first() || null;
  }

  const telegramId = String(user.id);
  const columns = "id, telegram_id, username, first_name, last_name, points, coins, xp, created_at";
  const existing = await env.DB.prepare(
    `SELECT ${columns} FROM players WHERE telegram_id = ?`
  ).bind(telegramId).first();
  if (existing) return existing;

  const inserted = await env.DB.prepare(`
    INSERT INTO players (id, telegram_id, username, first_name, last_name, language_code, coins)
    VALUES (?, ?, ?, ?, ?, ?, 100)
    ON CONFLICT(telegram_id) DO NOTHING
    RETURNING ${columns}
  `).bind(
    `tg_${telegramId}`, telegramId, user.username || null, user.first_name || null,
    user.last_name || null, user.language_code || null
  ).first();

  // A concurrent first request may have inserted the player after our initial lookup.
  return inserted || await env.DB.prepare(
    `SELECT ${columns} FROM players WHERE telegram_id = ?`
  ).bind(telegramId).first();
}

async function telegramApi(env, method, payload) {
  if (!env.BOT_TOKEN) throw new Error("Telegram bot is not configured");
  const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error("Telegram API request failed");
  return result;
}

async function handleTelegramWebhook(request, env) {
  const supplied = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
  if (!env.TELEGRAM_WEBHOOK_SECRET || !constantTimeEqual(supplied, env.TELEGRAM_WEBHOOK_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const update = await request.json();
  const message = update.message;
  if (!message?.from || !message?.chat?.id) return json({ ok: true });

  const user = message.from;
  const telegramId = String(user.id);
  await env.DB.prepare(`
    INSERT INTO players (id, telegram_id, username, first_name, last_name, language_code, coins)
    VALUES (?, ?, ?, ?, ?, ?, 100)
    ON CONFLICT(telegram_id) DO UPDATE SET
      username = excluded.username,
      first_name = excluded.first_name,
      last_name = excluded.last_name,
      language_code = excluded.language_code,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `).bind(
    `tg_${telegramId}`, telegramId, user.username || null, user.first_name || null,
    user.last_name || null, user.language_code || null
  ).run();

  if ((message.text || "").trim().startsWith("/start")) {
    await telegramApi(env, "sendMessage", {
      chat_id: message.chat.id,
      text: "به MushMind خوش اومدی! 🍄\nبرای ورود به جنگل دانش روی دکمه زیر بزن.",
      reply_markup: {
        inline_keyboard: [[{
          text: "ورود به MushMind",
          web_app: { url: env.MINI_APP_URL || "https://mush.chetap.ir" }
        }]]
      }
    });
  }
  return json({ ok: true });
}


async function assignFirstSessionQuestion(env, player, session) {
  const chapterNumber = getChapterNumberForStage(session.stage_number);
  const columns = "q.id, q.prompt, q.options_json, q.difficulty, q.challenge_type, q.puzzle_items_json";

  let question = await env.DB.prepare(`
    SELECT ${columns}
    FROM learning_stage_questions lss
    JOIN questions q ON q.id = lss.question_id
    WHERE lss.category_id = ? AND lss.chapter_number = ? AND lss.stage_number = ?
      AND q.is_active = 1
      AND NOT EXISTS (
        SELECT 1 FROM session_questions recent
        JOIN game_sessions gs ON gs.id = recent.session_id
        WHERE gs.player_id = ? AND recent.question_id = q.id
          AND gs.started_at >= datetime('now', '-7 days')
      )
    ORDER BY lss.slot LIMIT 1
  `).bind(session.category_id, chapterNumber, session.stage_number, player.id).first();

  if (!question) {
    question = await env.DB.prepare(`
      SELECT ${columns}
      FROM learning_stage_questions lss
      JOIN questions q ON q.id = lss.question_id
      WHERE lss.category_id = ? AND lss.chapter_number = ? AND lss.stage_number = ?
        AND q.is_active = 1
      ORDER BY lss.slot LIMIT 1
    `).bind(session.category_id, chapterNumber, session.stage_number).first();
  }
  if (!question) throw new Error("stage_questions_unavailable");

  let optionOrder = [0, 1, 2, 3];
  if ((question.challenge_type || "quiz") !== "sequence") {
    let originalOptions;
    try { originalOptions = JSON.parse(question.options_json); }
    catch { throw new Error("invalid_question_data"); }
    if (!Array.isArray(originalOptions) || originalOptions.length !== 4) {
      throw new Error("invalid_question_data");
    }
    optionOrder = shuffleOptionOrder(originalOptions.length);
  }

  const now = new Date();
  const deadlineAt = new Date(now.getTime() + Number(session.time_limit_seconds || 20) * 1000).toISOString();
  const optionOrderJson = JSON.stringify(optionOrder);
  await env.DB.prepare(`
    INSERT INTO session_questions (session_id, question_id, question_number, assigned_at, deadline_at, options_order_json)
    VALUES (?, ?, 1, ?, ?, ?)
  `).bind(session.id, question.id, now.toISOString(), deadlineAt, optionOrderJson).run();

  if ((question.challenge_type || "quiz") === "sequence") {
    let puzzleItems;
    try { puzzleItems = JSON.parse(question.puzzle_items_json || "null"); }
    catch { throw new Error("invalid_question_data"); }
    if (!Array.isArray(puzzleItems) || puzzleItems.length < 2 || puzzleItems.length > 6 ||
        !puzzleItems.every((item) => typeof item === "string") || new Set(puzzleItems).size !== puzzleItems.length) {
      throw new Error("invalid_question_data");
    }
    return {
      question: { id: question.id, prompt: question.prompt, challenge_type: "sequence", puzzle_items: puzzleItems, difficulty: question.difficulty },
      question_number: 1,
      question_limit: session.question_limit,
      deadline_at: deadlineAt
    };
  }

  let options;
  try { options = JSON.parse(question.options_json); }
  catch { throw new Error("invalid_question_data"); }
  const shuffledOptions = reorderOptions(options, optionOrder);
  if (!shuffledOptions) throw new Error("invalid_question_data");
  return {
    question: { id: question.id, prompt: question.prompt, challenge_type: "quiz", options: shuffledOptions, difficulty: question.difficulty },
    question_number: 1,
    question_limit: session.question_limit,
    deadline_at: deadlineAt
  };
}

async function handleApi(request, env, url) {
  if (request.method === "GET" && url.pathname === "/api/auth/config") {
    return json({
      telegram_oidc_enabled: Boolean(env.TELEGRAM_LOGIN_CLIENT_ID),
      telegram_login_client_id: env.TELEGRAM_LOGIN_CLIENT_ID || null,
      bot_username: env.BOT_USERNAME || null,
      mini_app_url: env.MINI_APP_URL || "https://mush.chetap.ir"
    });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/telegram-oidc/nonce") {
    if (!isSameOriginRequest(request)) return json({ error: "same_origin_required" }, 403);
    if (!env.TELEGRAM_LOGIN_CLIENT_ID || !env.BOT_TOKEN) return json({ error: "telegram_oidc_unavailable" }, 503);
    return json({ nonce: await createTelegramLoginNonce(env.BOT_TOKEN) });
  }

  if (request.method === "GET" && url.pathname === "/api/auth/session") {
    const player = await requirePlayer(request, env);
    return json({ authenticated: Boolean(player), player: player || null });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/logout") {
    if (!isSameOriginRequest(request)) return json({ error: "same_origin_required" }, 403);
    const token = getCookie(request, BROWSER_SESSION_COOKIE);
    if (token) {
      const tokenHash = await hashBrowserSessionToken(token);
      await env.DB.prepare("DELETE FROM browser_sessions WHERE token_hash = ?").bind(tokenHash).run();
    }
    const response = json({ ok: true });
    response.headers.append("set-cookie", clearBrowserSessionCookie());
    return response;
  }

  if (request.method === "POST" && url.pathname === "/api/auth/telegram-oidc") {
    if (!isSameOriginRequest(request)) return json({ error: "same_origin_required" }, 403);
    if (!env.TELEGRAM_LOGIN_CLIENT_ID || !env.BOT_TOKEN) return json({ error: "telegram_oidc_unavailable" }, 503);
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 20_000) return json({ error: "telegram_oidc_auth_invalid" }, 400);
    const supplied = await request.json().catch(() => null);
    if (!supplied || typeof supplied.id_token !== "string" || typeof supplied.nonce !== "string" ||
        !await verifyTelegramLoginNonce(supplied.nonce, env.BOT_TOKEN)) {
      return json({ error: "telegram_oidc_auth_invalid" }, 401);
    }
    const user = await verifyTelegramOidcToken(supplied.id_token, env, supplied.nonce);
    if (!user) return json({ error: "telegram_oidc_auth_invalid" }, 401);
    const telegramId = String(user.id);
    const columns = "id, telegram_id, username, first_name, last_name, points, coins, xp, created_at";
    await env.DB.prepare(
      "INSERT INTO players (id, telegram_id, username, first_name, last_name, language_code, coins) " +
      "VALUES (?, ?, ?, ?, ?, ?, 100) ON CONFLICT(telegram_id) DO UPDATE SET " +
      "username = excluded.username, first_name = excluded.first_name, last_name = excluded.last_name, " +
      "language_code = excluded.language_code, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
    ).bind("tg_" + telegramId, telegramId, user.username, user.first_name, user.last_name, user.language_code).run();
    const player = await env.DB.prepare("SELECT " + columns + " FROM players WHERE telegram_id = ?").bind(telegramId).first();
    const sessionToken = newBrowserSessionToken();
    const tokenHash = await hashBrowserSessionToken(sessionToken);
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + BROWSER_SESSION_TTL_SECONDS;
    await env.DB.prepare("DELETE FROM browser_sessions WHERE expires_at <= ?").bind(now).run();
    await env.DB.prepare(`
      INSERT INTO browser_sessions (token_hash, player_id, created_at, expires_at)
      VALUES (?, ?, ?, ?)
    `).bind(tokenHash, player.id, now, expiresAt).run();
    const response = json({ player, session: { expires_at: expiresAt } });
    response.headers.append("set-cookie", browserSessionCookie(sessionToken));
    return response;
  }

  if (request.method === "GET" && url.pathname === "/api/health") {
    try {
      await env.DB.prepare("SELECT 1").first();
      return json({ ok: true, service: "mushmind-api", database: "connected" });
    } catch {
      return json({ ok: false, service: "mushmind-api", database: "unavailable" }, 503);
    }
  }

  if (request.method === "GET" && url.pathname === "/api/categories") {
    const { results } = await env.DB.prepare(
      "SELECT c.id, c.slug, c.title_fa, c.sort_order, f.biome_slug, f.title_fa AS forest_title_fa, f.description_fa AS forest_description_fa, f.accent_color, f.hero_icon FROM quiz_categories c LEFT JOIN category_forests f ON f.category_id = c.id AND f.is_active = 1 WHERE c.is_active = 1 ORDER BY c.sort_order, c.title_fa"
    ).all();
    return json({ categories: results || [] });
  }

  const player = await requirePlayer(request, env);
  if (!player) return json({ error: "telegram_auth_required" }, 401);

  const forestPathMatch = url.pathname.match(/^\/api\/forests\/([a-z0-9-]+)\/path$/i);
  if (forestPathMatch && request.method === "GET") {
    const slug = forestPathMatch[1];
    const forest = await env.DB.prepare(`
      SELECT c.id AS category_id, c.slug, c.title_fa AS category_title_fa,
        f.biome_slug, f.title_fa AS forest_title_fa, f.description_fa,
        f.accent_color, f.hero_icon
      FROM quiz_categories c
      JOIN category_forests f ON f.category_id = c.id AND f.is_active = 1
      WHERE c.slug = ? AND c.is_active = 1
    `).bind(slug).first();
    if (!forest) return json({ error: "category_not_found" }, 404);

    const [progress, chapterRows, readRows] = await Promise.all([
      env.DB.prepare("SELECT highest_completed_stage FROM player_category_progress WHERE player_id = ? AND category_id = ?")
        .bind(player.id, forest.category_id).first(),
      env.DB.prepare(`
        SELECT chapter_number, unlock_after_stage, title_fa, subtitle_fa, estimated_minutes
        FROM learning_chapters WHERE category_id = ? AND is_published = 1 ORDER BY chapter_number
      `).bind(forest.category_id).all(),
      env.DB.prepare("SELECT chapter_number FROM player_category_chapter_reads WHERE player_id = ? AND category_id = ?")
        .bind(player.id, forest.category_id).all(),
    ]);
    const highestCompletedStage = Number(progress?.highest_completed_stage || 0);
    const readChapters = new Set((readRows.results || []).map((row) => Number(row.chapter_number)));
    const chapters = (chapterRows.results || []).map((chapter) => {
      const chapterNumber = Number(chapter.chapter_number);
      const unlocked = isChapterUnlocked(chapterNumber, highestCompletedStage);
      const read = readChapters.has(chapterNumber);
      return {
        ...chapter,
        unlocked,
        read,
        lesson_url: unlocked ? `/books/${forest.slug}/chapter-${String(chapterNumber).padStart(2, "0")}.md` : null,
        stages: buildChapterStageStates(chapterNumber, highestCompletedStage, read),
      };
    });
    return json({
      forest,
      progress: {
        highest_completed_stage: highestCompletedStage,
        next_stage_number: nextStageNumber(highestCompletedStage),
      },
      chapters,
    });
  }

  const chapterReadMatch = url.pathname.match(/^\/api\/forests\/([a-z0-9-]+)\/chapters\/(\d+)\/read$/i);
  if (chapterReadMatch && request.method === "POST") {
    const [, slug, chapterValue] = chapterReadMatch;
    const chapterNumber = Number(chapterValue);
    if (!Number.isSafeInteger(chapterNumber) || chapterNumber < 1) return json({ error: "chapter_not_found" }, 404);
    const forest = await env.DB.prepare(`
      SELECT c.id AS category_id FROM quiz_categories c
      JOIN category_forests f ON f.category_id = c.id AND f.is_active = 1
      WHERE c.slug = ? AND c.is_active = 1
    `).bind(slug).first();
    if (!forest) return json({ error: "category_not_found" }, 404);
    const chapter = await env.DB.prepare(`
      SELECT chapter_number, unlock_after_stage FROM learning_chapters
      WHERE category_id = ? AND chapter_number = ? AND is_published = 1
    `).bind(forest.category_id, chapterNumber).first();
    if (!chapter) return json({ error: "chapter_not_found" }, 404);
    const progress = await env.DB.prepare(
      "SELECT highest_completed_stage FROM player_category_progress WHERE player_id = ? AND category_id = ?"
    ).bind(player.id, forest.category_id).first();
    const highestCompletedStage = Number(progress?.highest_completed_stage || 0);
    if (!isChapterUnlocked(chapterNumber, highestCompletedStage)) return json({ error: "chapter_locked" }, 403);
    await env.DB.prepare(`
      INSERT OR IGNORE INTO player_category_chapter_reads (player_id, category_id, chapter_number, read_at)
      VALUES (?, ?, ?, ?)
    `).bind(player.id, forest.category_id, chapterNumber, new Date().toISOString()).run();
    return json({ read: true, chapter_number: chapterNumber });
  }

  const today = utcDateKey();

  if (request.method === "GET" && url.pathname === "/api/me") {
    await env.DB.prepare(`
      INSERT OR IGNORE INTO player_daily_quests (player_id, quest_id, quest_date)
      SELECT ?, id, ? FROM daily_quest_definitions WHERE is_active = 1
    `).bind(player.id, today).run();
    const [daily, achievements] = await Promise.all([
      env.DB.prepare(`
        SELECT d.id, d.title_fa, d.description_fa, d.target, d.reward_xp, d.reward_coins,
          p.progress, p.claimed_at
        FROM player_daily_quests p
        JOIN daily_quest_definitions d ON d.id = p.quest_id
        WHERE p.player_id = ? AND p.quest_date = ? AND d.is_active = 1
        ORDER BY d.id
      `).bind(player.id, today).all(),
      env.DB.prepare(`
        SELECT d.id, d.title_fa, d.description_fa, d.icon,
          CASE WHEN p.achievement_id IS NULL THEN 0 ELSE 1 END AS unlocked,
          p.unlocked_at
        FROM achievement_definitions d
        LEFT JOIN player_achievements p ON p.achievement_id = d.id AND p.player_id = ?
        WHERE d.is_active = 1 ORDER BY d.id
      `).bind(player.id).all(),
    ]);
    return json({
      player: { ...player, progression: getLevelProgress(player.xp || 0) },
      daily_quests: daily.results || [],
      achievements: achievements.results || [],
    });
  }

  if (request.method === "GET" && url.pathname === "/api/territory/state") {
    const [objects, collection, playerState] = await Promise.all([
      env.DB.prepare(`
        SELECT d.id, d.kind, d.title_fa, d.world_x, d.reward_xp, d.reward_coins,
          CASE WHEN p.object_id IS NULL THEN 0 ELSE 1 END AS interacted
        FROM territory_object_definitions d
        LEFT JOIN player_territory_interactions p
          ON p.object_id = d.id AND p.player_id = ?
        WHERE d.is_active = 1
        ORDER BY d.world_x
      `).bind(player.id).all(),
      env.DB.prepare(`
        SELECT COALESCE(SUM(quantity), 0) AS mushrooms
        FROM player_collectibles
        WHERE player_id = ? AND collectible_id = 'mush-sun-cap'
      `).bind(player.id).first(),
      env.DB.prepare("SELECT xp, coins FROM players WHERE id = ?").bind(player.id).first(),
    ]);
    const objectRows = objects.results || [];
    return json({
      objects: objectRows,
      inventory: { mushrooms: Number(collection?.mushrooms || 0) },
      progress: {
        discovered: objectRows.filter((item) => item.kind === "landmark" && Number(item.interacted) === 1).length,
        total: objectRows.filter((item) => item.kind === "landmark").length,
      },
      player: playerState || { xp: 0, coins: 0 },
    });
  }

  if (request.method === "POST" && url.pathname === "/api/territory/interact") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
    const objectId = typeof body.object_id === "string" ? body.object_id : "";
    if (!/^territory-(?:glowcap|landmark)-(?:27|44|46|61|77|78|95|108)$/.test(objectId)) {
      return json({ error: "territory_object_not_found" }, 404);
    }
    const object = await env.DB.prepare(`
      SELECT id, kind, title_fa, collectible_id, reward_xp, reward_coins
      FROM territory_object_definitions
      WHERE id = ? AND is_active = 1
    `).bind(objectId).first();
    if (!object) return json({ error: "territory_object_not_found" }, 404);

    const interactedAt = new Date().toISOString();
    const interactionKey = crypto.randomUUID();
    const rewardId = crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare(`
        INSERT OR IGNORE INTO player_territory_interactions (player_id, object_id, interaction_key, interacted_at)
        VALUES (?, ?, ?, ?)
      `).bind(player.id, object.id, interactionKey, interactedAt),
      ...(object.collectible_id ? [env.DB.prepare(`
        INSERT INTO player_collectibles (player_id, collectible_id, quantity, first_obtained_at)
        SELECT ?, ?, 1, ?
        WHERE EXISTS (
          SELECT 1 FROM player_territory_interactions
          WHERE player_id = ? AND object_id = ? AND interaction_key = ?
        )
        ON CONFLICT(player_id, collectible_id) DO UPDATE SET quantity = quantity + 1
      `).bind(player.id, object.collectible_id, interactedAt, player.id, object.id, interactionKey)] : []),
      env.DB.prepare(`
        INSERT OR IGNORE INTO reward_transactions
          (id, player_id, idempotency_key, source_type, source_id, currency, amount, created_at)
        SELECT ?, ?, ?, 'territory', ?, 'xp', ?, ?
        WHERE EXISTS (SELECT 1 FROM player_territory_interactions
          WHERE player_id = ? AND object_id = ? AND interaction_key = ?)
      `).bind(
        rewardId + "_xp", player.id, "territory:" + player.id + ":" + object.id + ":xp",
        object.id, object.reward_xp, interactedAt, player.id, object.id, interactionKey
      ),
      env.DB.prepare(`
        INSERT OR IGNORE INTO reward_transactions
          (id, player_id, idempotency_key, source_type, source_id, currency, amount, created_at)
        SELECT ?, ?, ?, 'territory', ?, 'coins', ?, ?
        WHERE EXISTS (SELECT 1 FROM player_territory_interactions
          WHERE player_id = ? AND object_id = ? AND interaction_key = ?)
      `).bind(
        rewardId + "_coins", player.id, "territory:" + player.id + ":" + object.id + ":coins",
        object.id, object.reward_coins, interactedAt, player.id, object.id, interactionKey
      ),
      env.DB.prepare(`
        UPDATE players SET xp = xp + ?, updated_at = ?
        WHERE id = ? AND EXISTS (SELECT 1 FROM player_territory_interactions
          WHERE player_id = ? AND object_id = ? AND interaction_key = ?)
      `).bind(object.reward_xp, interactedAt, player.id, player.id, object.id, interactionKey),
      env.DB.prepare(`
        UPDATE players SET coins = coins + ?, updated_at = ?
        WHERE id = ? AND EXISTS (SELECT 1 FROM player_territory_interactions
          WHERE player_id = ? AND object_id = ? AND interaction_key = ?)
      `).bind(object.reward_coins, interactedAt, player.id, player.id, object.id, interactionKey),
    ]);
    const interaction = await env.DB.prepare(
      "SELECT interaction_key FROM player_territory_interactions WHERE player_id = ? AND object_id = ?"
    ).bind(player.id, object.id).first();
    const firstInteraction = interaction?.interaction_key === interactionKey;
    const updatedPlayer = await env.DB.prepare("SELECT xp, coins FROM players WHERE id = ?")
      .bind(player.id).first();
    const collectible = object.collectible_id
      ? await env.DB.prepare("SELECT id, title_fa, icon FROM collectible_definitions WHERE id = ?")
          .bind(object.collectible_id).first()
      : null;
    return json({
      interacted: firstInteraction,
      already_interacted: !firstInteraction,
      object: { id: object.id, kind: object.kind, title_fa: object.title_fa },
      collectible,
      rewards: firstInteraction
        ? { xp: object.reward_xp, coins: object.reward_coins }
        : { xp: 0, coins: 0 },
      player: updatedPlayer,
    }, firstInteraction ? 201 : 200);
  }

  if (request.method === "GET" && url.pathname === "/api/world") {
    const [region, nodes, collection] = await Promise.all([
      env.DB.prepare(`
        SELECT id, slug, title_fa, description_fa, unlock_level
        FROM world_regions WHERE is_active = 1 ORDER BY sort_order LIMIT 1
      `).first(),
      env.DB.prepare(`
        SELECT n.id, n.title_fa, n.description_fa, n.icon, n.reward_xp, n.reward_coins,
          c.id AS collectible_id, c.title_fa AS collectible_title, c.icon AS collectible_icon,
          c.rarity AS collectible_rarity,
          CASE WHEN d.node_id IS NULL THEN 0 ELSE 1 END AS discovered
        FROM exploration_nodes n
        JOIN world_regions r ON r.id = n.region_id
        JOIN collectible_definitions c ON c.id = n.collectible_id
        LEFT JOIN player_discoveries d ON d.node_id = n.id AND d.player_id = ?
        WHERE r.is_active = 1 AND n.is_active = 1
        ORDER BY r.sort_order, n.sort_order
      `).bind(player.id).all(),
      env.DB.prepare(`
        SELECT c.id, c.title_fa, c.description_fa, c.icon, c.rarity, pc.quantity
        FROM player_collectibles pc
        JOIN collectible_definitions c ON c.id = pc.collectible_id
        WHERE pc.player_id = ? ORDER BY c.rarity DESC, c.title_fa
      `).bind(player.id).all(),
    ]);
    const discoveredCount = (nodes.results || []).filter((node) => Number(node.discovered) === 1).length;
    return json({
      region,
      nodes: nodes.results || [],
      collection: collection.results || [],
      progress: { discovered: discoveredCount, total: (nodes.results || []).length },
    });
  }

  const exploreMatch = request.method === "POST"
    ? url.pathname.match(new RegExp("^/api/explore/([a-z0-9-]+)$", "i"))
    : null;
  if (exploreMatch) {
    const nodeId = exploreMatch[1];
    const node = await env.DB.prepare(`
      SELECT n.id, n.title_fa, n.collectible_id, n.reward_xp, n.reward_coins,
        c.title_fa AS collectible_title, c.icon AS collectible_icon
      FROM exploration_nodes n
      JOIN world_regions r ON r.id = n.region_id
      JOIN collectible_definitions c ON c.id = n.collectible_id
      WHERE n.id = ? AND n.is_active = 1 AND r.is_active = 1
        AND r.unlock_level <= ?
    `).bind(nodeId, getLevelProgress(player.xp || 0).level).first();
    if (!node) return json({ error: "exploration_node_not_found" }, 404);

    const discoveredAt = new Date().toISOString();
    const rewardId = crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare(`
        INSERT OR IGNORE INTO player_discoveries (player_id, node_id, discovered_at)
        VALUES (?, ?, ?)
      `).bind(player.id, node.id, discoveredAt),
      env.DB.prepare(`
        INSERT OR IGNORE INTO player_collectibles
          (player_id, collectible_id, quantity, first_obtained_at)
        SELECT ?, ?, 1, ? WHERE EXISTS (
          SELECT 1 FROM player_discoveries
          WHERE player_id = ? AND node_id = ? AND discovered_at = ?
        )
      `).bind(player.id, node.collectible_id, discoveredAt, player.id, node.id, discoveredAt),
      env.DB.prepare(`
        INSERT OR IGNORE INTO reward_transactions
          (id, player_id, idempotency_key, source_type, source_id, currency, amount, created_at)
        SELECT ?, ?, ?, 'exploration', ?, 'xp', ?, ?
        WHERE EXISTS (SELECT 1 FROM player_discoveries
          WHERE player_id = ? AND node_id = ? AND discovered_at = ?)
      `).bind(
        `${rewardId}_xp`, player.id, `explore:${player.id}:${node.id}:xp`,
        node.id, node.reward_xp, discoveredAt, player.id, node.id, discoveredAt
      ),
      env.DB.prepare(`
        INSERT OR IGNORE INTO reward_transactions
          (id, player_id, idempotency_key, source_type, source_id, currency, amount, created_at)
        SELECT ?, ?, ?, 'exploration', ?, 'coins', ?, ?
        WHERE EXISTS (SELECT 1 FROM player_discoveries
          WHERE player_id = ? AND node_id = ? AND discovered_at = ?)
      `).bind(
        `${rewardId}_coins`, player.id, `explore:${player.id}:${node.id}:coins`,
        node.id, node.reward_coins, discoveredAt, player.id, node.id, discoveredAt
      ),
      env.DB.prepare(`
        UPDATE players SET xp = xp + ?, updated_at = ?
        WHERE id = ? AND EXISTS (SELECT 1 FROM player_discoveries
          WHERE player_id = ? AND node_id = ? AND discovered_at = ?)
      `).bind(node.reward_xp, discoveredAt, player.id, player.id, node.id, discoveredAt),
      env.DB.prepare(`
        UPDATE players SET coins = coins + ?, updated_at = ?
        WHERE id = ? AND EXISTS (SELECT 1 FROM player_discoveries
          WHERE player_id = ? AND node_id = ? AND discovered_at = ?)
      `).bind(node.reward_coins, discoveredAt, player.id, player.id, node.id, discoveredAt),
    ]);
    const discovery = await env.DB.prepare(
      "SELECT discovered_at FROM player_discoveries WHERE player_id = ? AND node_id = ?"
    ).bind(player.id, node.id).first();
    const firstDiscovery = discovery?.discovered_at === discoveredAt;
    const updatedPlayer = await env.DB.prepare(
      "SELECT xp, coins FROM players WHERE id = ?"
    ).bind(player.id).first();
    return json({
      discovered: firstDiscovery,
      already_discovered: !firstDiscovery,
      node: { id: node.id, title_fa: node.title_fa },
      collectible: { id: node.collectible_id, title_fa: node.collectible_title, icon: node.collectible_icon },
      rewards: firstDiscovery ? { xp: node.reward_xp, coins: node.reward_coins } : { xp: 0, coins: 0 },
      player: updatedPlayer,
    }, firstDiscovery ? 201 : 200);
  }

  const claimPrefix = "/api/quests/";
  const claimMatch = request.method === "POST" && url.pathname.startsWith(claimPrefix) && url.pathname.endsWith("/claim")
    ? url.pathname.slice(claimPrefix.length, -"/claim".length)
    : null;
  if (claimMatch && /^[a-z0-9_-]+$/i.test(claimMatch)) {
    const questId = claimMatch;
    const quest = await env.DB.prepare(`
      SELECT d.id, d.target, d.reward_xp, d.reward_coins, p.progress, p.claimed_at
      FROM daily_quest_definitions d
      JOIN player_daily_quests p ON p.quest_id = d.id
      WHERE d.id = ? AND p.player_id = ? AND p.quest_date = ? AND d.is_active = 1
    `).bind(questId, player.id, today).first();
    if (!quest) return json({ error: "quest_not_found" }, 404);
    if (quest.claimed_at) return json({ error: "quest_already_claimed" }, 409);
    if (quest.progress < quest.target) return json({ error: "quest_not_completed" }, 409);

    const claimId = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO reward_transactions
        (id, player_id, idempotency_key, source_type, source_id, currency, amount)
        VALUES (?, ?, ?, 'daily_quest', ?, 'xp', ?)`).bind(
          `${claimId}_xp`, player.id, `daily-quest:${player.id}:${questId}:${today}:xp`, questId, quest.reward_xp
        ),
      env.DB.prepare(`INSERT OR IGNORE INTO reward_transactions
        (id, player_id, idempotency_key, source_type, source_id, currency, amount)
        VALUES (?, ?, ?, 'daily_quest', ?, 'coins', ?)`).bind(
          `${claimId}_coins`, player.id, `daily-quest:${player.id}:${questId}:${today}:coins`, questId, quest.reward_coins
        ),
      env.DB.prepare(`UPDATE players SET xp = xp + ?, updated_at = ?
        WHERE id = ? AND EXISTS (SELECT 1 FROM reward_transactions WHERE id = ?)`).bind(
          quest.reward_xp, now, player.id, `${claimId}_xp`
        ),
      env.DB.prepare(`UPDATE players SET coins = coins + ?, updated_at = ?
        WHERE id = ? AND EXISTS (SELECT 1 FROM reward_transactions WHERE id = ?)`).bind(
          quest.reward_coins, now, player.id, `${claimId}_coins`
        ),
      env.DB.prepare(`UPDATE player_daily_quests SET claimed_at = ?
        WHERE player_id = ? AND quest_id = ? AND quest_date = ? AND claimed_at IS NULL
          AND progress >= ?
          AND EXISTS (SELECT 1 FROM reward_transactions WHERE id = ?)
          AND EXISTS (SELECT 1 FROM reward_transactions WHERE id = ?)`).bind(
            now, player.id, questId, today, quest.target, `${claimId}_xp`, `${claimId}_coins`
          ),
    ]);
    const claimed = await env.DB.prepare(`SELECT claimed_at FROM player_daily_quests
      WHERE player_id = ? AND quest_id = ? AND quest_date = ?`).bind(player.id, questId, today).first();
    if (!claimed?.claimed_at) return json({ error: "quest_already_claimed" }, 409);
    const updated = await env.DB.prepare("SELECT xp, coins FROM players WHERE id = ?").bind(player.id).first();
    return json({ claimed: true, rewards: { xp: quest.reward_xp, coins: quest.reward_coins }, player: updated });
  }

  if (request.method === "POST" && url.pathname === "/api/sessions") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
    const categoryId = typeof body.category_id === "string" ? body.category_id : "";
    const categorySlug = typeof body.category_slug === "string" ? body.category_slug : "";
    const requestedSessionId = typeof body.session_id === "string" && /^[0-9a-f-]{36}$/i.test(body.session_id)
      ? body.session_id
      : crypto.randomUUID();

    // Resolve the category and its active question count in one D1 read, alongside idempotency lookup.
    const [category, existing] = await Promise.all([
      env.DB.prepare(`
        SELECT c.id, c.slug, c.title_fa,
          f.biome_slug, f.title_fa AS forest_title_fa, f.description_fa AS forest_description_fa,
          f.accent_color, f.hero_icon,
          (SELECT COUNT(*) FROM questions q WHERE q.category_id = c.id AND q.is_active = 1) AS available_count
        FROM quiz_categories c
        LEFT JOIN category_forests f ON f.category_id = c.id AND f.is_active = 1
        WHERE (c.id = ? OR c.slug = ?) AND c.is_active = 1
      `).bind(categoryId || null, categorySlug || null).first(),
      env.DB.prepare(
        "SELECT id, category_id, status, question_limit, time_limit_seconds, player_level, stage_number, lives_remaining, correct_answers, wrong_answers FROM game_sessions WHERE id = ? AND player_id = ?"
      ).bind(requestedSessionId, player.id).first(),
    ]);
    if (!category) return json({ error: "category_not_found" }, 404);

    // A retry after a lost response must return the original session, not create another one.
    if (existing) {
      if (existing.category_id !== category.id) return json({ error: "session_conflict" }, 409);
      return json({ session: { ...existing, category_slug: category.slug, stage_details: getStageDetails(category.slug, existing.stage_number) } });
    }

    const level = getLevelProgress(player.xp || 0).level;
    if (Number(category.available_count) < PATH_RULES.correctAnswersPerStage) return json({ error: "category_has_no_questions" }, 409);

    // One stage costs 50 coins. A player with an empty wallet receives 50 coins once every 24 hours.
    const progress = await env.DB.prepare(
      "SELECT highest_completed_stage FROM player_category_progress WHERE player_id = ? AND category_id = ?"
    ).bind(player.id, category.id).first();
    const stageNumber = nextStageNumber(progress?.highest_completed_stage);
    const chapterNumber = getChapterNumberForStage(stageNumber);
    const chapterRead = await env.DB.prepare(
      "SELECT 1 AS read FROM player_category_chapter_reads WHERE player_id = ? AND category_id = ? AND chapter_number = ?"
    ).bind(player.id, category.id, chapterNumber).first();
    if (!chapterRead) return json({ error: "chapter_not_read", chapter_number: chapterNumber }, 409);
    const stageQuestionCount = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM learning_stage_questions lss JOIN questions q ON q.id = lss.question_id WHERE lss.category_id = ? AND lss.chapter_number = ? AND lss.stage_number = ? AND q.is_active = 1"
    ).bind(category.id, chapterNumber, stageNumber).first();
    if (Number(stageQuestionCount?.count || 0) < LEARNING_RULES.questionsPerStage) {
      return json({ error: "stage_questions_unavailable", stage_number: stageNumber }, 409);
    }
    let wallet = await env.DB.prepare("SELECT coins FROM players WHERE id = ?").bind(player.id).first();
    if (Number(wallet?.coins || 0) < PATH_RULES.stageEntryCoins) {
      const refill = await env.DB.prepare("SELECT last_refill_at FROM player_coin_refills WHERE player_id = ?").bind(player.id).first();
      const nowMs = Date.now();
      const lastRefillMs = refill?.last_refill_at ? Date.parse(refill.last_refill_at) : 0;
      if (!lastRefillMs) {
        const cooldownStartedAt = new Date(nowMs).toISOString();
        await env.DB.prepare("INSERT OR IGNORE INTO player_coin_refills (player_id, last_refill_at) VALUES (?, ?)").bind(player.id, cooldownStartedAt).run();
        const availableAt = new Date(nowMs + PATH_RULES.dailyRefillSeconds * 1000).toISOString();
        return json({ error: "coin_refill_cooldown", available_at: availableAt }, 429);
      }
      if (nowMs - lastRefillMs < DAY_SECONDS * 1000) {
        const availableAt = new Date(lastRefillMs + PATH_RULES.dailyRefillSeconds * 1000).toISOString();
        return json({ error: "coin_refill_cooldown", available_at: availableAt }, 429);
      }
      const refillAt = new Date(nowMs).toISOString();
      const refillResults = await env.DB.batch([
        env.DB.prepare("UPDATE player_coin_refills SET last_refill_at = ? WHERE player_id = ? AND last_refill_at <= ?")
          .bind(refillAt, player.id, new Date(nowMs - PATH_RULES.dailyRefillSeconds * 1000).toISOString()),
        env.DB.prepare("UPDATE players SET coins = coins + ?, updated_at = ? WHERE id = ? AND coins < ? AND changes() = 1")
          .bind(PATH_RULES.dailyRefillCoins, refillAt, player.id, PATH_RULES.stageEntryCoins),
      ]);
      if (!refillResults[0]?.meta?.changes) {
        const latest = await env.DB.prepare("SELECT last_refill_at FROM player_coin_refills WHERE player_id = ?").bind(player.id).first();
        const latestMs = Date.parse(latest?.last_refill_at || refillAt);
        return json({ error: "coin_refill_cooldown", available_at: new Date(latestMs + DAY_SECONDS * 1000).toISOString() }, 429);
      }
      wallet = await env.DB.prepare("SELECT coins FROM players WHERE id = ?").bind(player.id).first();
    }
    if (Number(wallet?.coins || 0) < PATH_RULES.stageEntryCoins) return json({ error: "insufficient_coins" }, 409);

    const config = getQuizConfig(level, Number(category.available_count));
    const stageConfig = { ...config, question_limit: PATH_RULES.maxQuestionsPerStage };
    try {
      const chargedAndCreated = await env.DB.batch([
        env.DB.prepare("UPDATE players SET coins = coins - ?, updated_at = ? WHERE id = ? AND coins >= ?")
          .bind(PATH_RULES.stageEntryCoins, new Date().toISOString(), player.id, PATH_RULES.stageEntryCoins),
        env.DB.prepare(
          `INSERT INTO game_sessions (id, player_id, category_id, question_limit, time_limit_seconds, player_level, stage_number, lives_remaining, correct_answers, wrong_answers) SELECT ?, ?, ?, ${PATH_RULES.maxQuestionsPerStage}, ?, ?, ?, ${PATH_RULES.livesPerStage}, 0, 0 WHERE changes() = 1`
        ).bind(requestedSessionId, player.id, category.id, config.time_limit_seconds, level, stageNumber),
        env.DB.prepare(`
          INSERT INTO player_coin_refills (player_id, last_refill_at)
          SELECT ?, ? WHERE (SELECT coins FROM players WHERE id = ?) < 50
          ON CONFLICT(player_id) DO UPDATE SET last_refill_at = excluded.last_refill_at
        `).bind(player.id, new Date().toISOString(), player.id),
      ]);
      if (!chargedAndCreated[0]?.meta?.changes || !chargedAndCreated[1]?.meta?.changes) {
        return json({ error: "insufficient_coins" }, 409);
      }
    } catch (error) {
      // D1 batch rolls back the charge if an idempotent session insert races or fails.
      const raced = await env.DB.prepare(
        "SELECT id, category_id, status, question_limit, time_limit_seconds, player_level, stage_number, lives_remaining, correct_answers, wrong_answers FROM game_sessions WHERE id = ? AND player_id = ?"
      ).bind(requestedSessionId, player.id).first();
      if (!raced || raced.category_id !== category.id) throw error;
      return json({ session: { ...raced, category_slug: category.slug, stage_details: getStageDetails(category.slug, raced.stage_number) } });
    }
    const session = { id: requestedSessionId, category_id: category.id, category_slug: category.slug, status: "active", ...stageConfig, player_level: level, stage_number: stageNumber, stage_details: getStageDetails(category.slug, stageNumber), lives_remaining: PATH_RULES.livesPerStage, correct_answers: 0, wrong_answers: 0, coins_charged: PATH_RULES.stageEntryCoins, biome_slug: category.biome_slug, forest_title_fa: category.forest_title_fa, forest_description_fa: category.forest_description_fa, accent_color: category.accent_color, hero_icon: category.hero_icon };
    const firstQuestion = await assignFirstSessionQuestion(env, player, session);
    return json({ session, ...(firstQuestion || {}) }, 201);
  }

  const sessionMatch = url.pathname.match(/^\/api\/sessions\/([a-f0-9-]+)(?:\/(questions|answers|complete))?$/i);
  if (sessionMatch) {
    const [, sessionId, action] = sessionMatch;
    const session = await env.DB.prepare(`
      SELECT gs.id, gs.category_id, c.slug AS category_slug, gs.status, gs.score, gs.question_limit, gs.time_limit_seconds, gs.player_level,
        gs.stage_number, gs.lives_remaining, gs.correct_answers, gs.wrong_answers,
        (SELECT COUNT(*) FROM answers WHERE session_id = gs.id) AS answered_count
      FROM game_sessions gs JOIN quiz_categories c ON c.id = gs.category_id WHERE gs.id = ? AND gs.player_id = ?
    `).bind(sessionId, player.id).first();
    if (!session) return json({ error: "session_not_found" }, 404);

    if (request.method === "GET" && action === "questions") {
      const pathOutcome = evaluatePathProgress(session);
      if (session.status === "abandoned" || pathOutcome === "failed") return json({ question: null, finished: true, failed: true, stage_number: session.stage_number, lives_remaining: 0, correct_answers: session.correct_answers, question_limit: session.question_limit });
      if (session.status === "completed" || pathOutcome === "completed") return json({ question: null, finished: true, completed: true, stage_number: session.stage_number, lives_remaining: session.lives_remaining, correct_answers: session.correct_answers, question_limit: session.question_limit });
      if (session.status !== "active") return json({ error: "session_not_active" }, 409);
      const now = new Date();
      let answered = { count: Number(session.answered_count || 0) };
      if (Number(session.wrong_answers) >= 3 || Number(answered?.count || 0) >= Number(session.question_limit || 8)) {
        await env.DB.prepare("UPDATE game_sessions SET status = 'abandoned', completed_at = ? WHERE id = ? AND status = 'active' AND wrong_answers >= 3")
          .bind(now.toISOString(), sessionId).run();
        return json({ question: null, finished: true, failed: Number(session.wrong_answers) >= 3, stage_number: session.stage_number, lives_remaining: session.lives_remaining, correct_answers: session.correct_answers, question_limit: session.question_limit });
      }
      let assignment = await env.DB.prepare(`
        SELECT q.id, q.prompt, q.options_json, q.difficulty, q.challenge_type, q.puzzle_items_json,
          sq.question_number, sq.deadline_at, sq.options_order_json
        FROM session_questions sq JOIN questions q ON q.id = sq.question_id
        LEFT JOIN answers a ON a.session_id = sq.session_id AND a.question_id = sq.question_id
        WHERE sq.session_id = ? AND a.id IS NULL
        ORDER BY sq.question_number LIMIT 1
      `).bind(sessionId).first();
      if (assignment && Date.parse(assignment.deadline_at) <= now.getTime()) {
        await env.DB.prepare(`
          INSERT OR IGNORE INTO answers (id, session_id, question_id, selected_option, answer_payload_json, is_correct)
          VALUES (?, ?, ?, 0, NULL, 0)
        `).bind(crypto.randomUUID(), sessionId, assignment.id).run();
        assignment = null;
        answered = await env.DB.prepare("SELECT COUNT(*) AS count FROM answers WHERE session_id = ?").bind(sessionId).first();
      }
      if (!assignment) {
        const chapterNumber = getChapterNumberForStage(session.stage_number);
        let question = await env.DB.prepare(`
          SELECT q.id, q.prompt, q.options_json, q.difficulty, q.challenge_type, q.puzzle_items_json
          FROM learning_stage_questions lss
          JOIN questions q ON q.id = lss.question_id
          WHERE lss.category_id = ? AND lss.chapter_number = ? AND lss.stage_number = ?
            AND q.is_active = 1
            AND NOT EXISTS (SELECT 1 FROM session_questions sq WHERE sq.session_id = ? AND sq.question_id = q.id)
            AND NOT EXISTS (
              SELECT 1 FROM session_questions recent
              JOIN game_sessions gs ON gs.id = recent.session_id
              WHERE gs.player_id = ? AND recent.question_id = q.id
                AND gs.started_at >= datetime('now', '-7 days')
            )
          ORDER BY lss.slot LIMIT 1
        `).bind(session.category_id, chapterNumber, session.stage_number, sessionId, player.id).first();
        if (!question) {
          question = await env.DB.prepare(`
            SELECT q.id, q.prompt, q.options_json, q.difficulty, q.challenge_type, q.puzzle_items_json
            FROM learning_stage_questions lss
            JOIN questions q ON q.id = lss.question_id
            WHERE lss.category_id = ? AND lss.chapter_number = ? AND lss.stage_number = ?
              AND q.is_active = 1
              AND NOT EXISTS (SELECT 1 FROM session_questions sq WHERE sq.session_id = ? AND sq.question_id = q.id)
            ORDER BY lss.slot LIMIT 1
          `).bind(session.category_id, chapterNumber, session.stage_number, sessionId).first();
        }
        if (!question) return json({ error: "stage_questions_unavailable" }, 409);
        const questionNumber = Number(answered?.count || 0) + 1;
        const assignedAt = now.toISOString();
        const deadlineAt = new Date(now.getTime() + Number(session.time_limit_seconds || 20) * 1000).toISOString();
        let optionOrder = [0, 1, 2, 3];
        if ((question.challenge_type || "quiz") !== "sequence") {
          let originalOptions;
          try { originalOptions = JSON.parse(question.options_json); } catch { return json({ error: "invalid_question_data" }, 500); }
          if (!Array.isArray(originalOptions) || originalOptions.length !== 4) return json({ error: "invalid_question_data" }, 500);
          optionOrder = shuffleOptionOrder(originalOptions.length);
        }
        const optionOrderJson = JSON.stringify(optionOrder);
        await env.DB.prepare(`
          INSERT INTO session_questions (session_id, question_id, question_number, assigned_at, deadline_at, options_order_json)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(sessionId, question.id, questionNumber, assignedAt, deadlineAt, optionOrderJson).run();
        assignment = { ...question, question_number: questionNumber, deadline_at: deadlineAt, options_order_json: optionOrderJson };
      }
      const challengeType = assignment.challenge_type || "quiz";
      if (challengeType === "sequence") {
        let puzzleItems;
        try { puzzleItems = JSON.parse(assignment.puzzle_items_json || "null"); } catch { return json({ error: "invalid_question_data" }, 500); }
        if (!Array.isArray(puzzleItems) || puzzleItems.length < 2 || puzzleItems.length > 6 ||
            !puzzleItems.every((item) => typeof item === "string") || new Set(puzzleItems).size !== puzzleItems.length) {
          return json({ error: "invalid_question_data" }, 500);
        }
        return json({ question: { id: assignment.id, prompt: assignment.prompt, challenge_type: challengeType, puzzle_items: puzzleItems, difficulty: assignment.difficulty },
          question_number: assignment.question_number, question_limit: session.question_limit, deadline_at: assignment.deadline_at });
      }
      let options;
      let optionOrder;
      try {
        options = JSON.parse(assignment.options_json);
        optionOrder = JSON.parse(assignment.options_order_json || "[0,1,2,3]");
      } catch { return json({ error: "invalid_question_data" }, 500); }
      const shuffledOptions = reorderOptions(options, optionOrder);
      if (!shuffledOptions) return json({ error: "invalid_question_data" }, 500);
      return json({ question: { id: assignment.id, prompt: assignment.prompt, challenge_type: "quiz", options: shuffledOptions, difficulty: assignment.difficulty },
        question_number: assignment.question_number, question_limit: session.question_limit, deadline_at: assignment.deadline_at });
    }

    if (request.method === "POST" && action === "answers") {
      if (session.status !== "active") return json({ error: "session_not_active" }, 409);
      let body;
      try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
      const questionId = typeof body.question_id === "string" ? body.question_id : "";
      if (!questionId) return json({ error: "invalid_answer" }, 400);
      const assignment = await env.DB.prepare("SELECT deadline_at, options_order_json FROM session_questions WHERE session_id = ? AND question_id = ?").bind(sessionId, questionId).first();
      if (!assignment) return json({ error: "question_not_assigned" }, 409);
      const timedOut = body.timed_out === true || Date.now() >= Date.parse(assignment.deadline_at);
      const question = await env.DB.prepare(
        "SELECT correct_option, explanation, challenge_type, puzzle_items_json, correct_order_json FROM questions WHERE id = ? AND category_id = ? AND is_active = 1"
      ).bind(questionId, session.category_id).first();
      if (!question) return json({ error: "question_not_found" }, 404);

      let selected = 0;
      let answerPayload = null;
      let correct = false;
      let correctSequence = null;
      let displayedCorrectOption = null;
      if (timedOut) {
        correct = false;
      } else if (question.challenge_type === "sequence") {
        let puzzleItems;
        let correctOrder;
        try {
          puzzleItems = JSON.parse(question.puzzle_items_json || "null");
          correctOrder = JSON.parse(question.correct_order_json || "null");
        } catch {
          return json({ error: "invalid_question_data" }, 500);
        }
        const evaluation = evaluateSequenceAnswer(puzzleItems, correctOrder, body.ordered_items);
        if (!evaluation.valid) return json({ error: "invalid_answer" }, 400);
        correct = evaluation.correct;
        answerPayload = JSON.stringify(body.ordered_items);
        correctSequence = correctOrder.map((index) => puzzleItems[index]);
      } else {
        let optionOrder;
        try { optionOrder = JSON.parse(assignment.options_order_json || "[0,1,2,3]"); }
        catch { return json({ error: "invalid_question_data" }, 500); }
        if (!Array.isArray(optionOrder) || optionOrder.length !== 4 ||
            new Set(optionOrder).size !== 4 || optionOrder.some((index) => !Number.isInteger(index) || index < 0 || index > 3)) {
          return json({ error: "invalid_question_data" }, 500);
        }
        selected = getOriginalOptionIndex(body.selected_option, optionOrder);
        if (selected === null) return json({ error: "invalid_answer" }, 400);
        displayedCorrectOption = getDisplayedOptionIndex(question.correct_option, optionOrder);
        correct = selected === question.correct_option;
      }
      const answerId = crypto.randomUUID();
      const points = correct ? 10 : 0;
      const coins = 0;
      const xp = timedOut ? 0 : XP_REWARDS.answer + (correct ? XP_REWARDS.correctAnswerBonus : 0);
      const today = utcDateKey();
      const results = await env.DB.batch([
        env.DB.prepare(`
          INSERT OR IGNORE INTO player_daily_quests (player_id, quest_id, quest_date)
          SELECT ?, id, ? FROM daily_quest_definitions WHERE is_active = 1
        `).bind(player.id, today),
        env.DB.prepare(`
          INSERT OR IGNORE INTO answers (id, session_id, question_id, selected_option, answer_payload_json, is_correct)
          SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (
            SELECT 1 FROM game_sessions WHERE id = ? AND player_id = ? AND status = 'active'
          )
        `).bind(answerId, sessionId, questionId, selected, answerPayload, correct ? 1 : 0, sessionId, player.id),
        env.DB.prepare(`
          UPDATE game_sessions SET score = score + ?,
            correct_answers = correct_answers + ?,
            wrong_answers = wrong_answers + ?,
            lives_remaining = MAX(0, lives_remaining - ?),
            status = CASE WHEN wrong_answers + ? >= 3 THEN 'abandoned' ELSE status END,
            completed_at = CASE WHEN wrong_answers + ? >= 3 THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ELSE completed_at END
          WHERE id = ? AND status = 'active'
            AND EXISTS (SELECT 1 FROM answers WHERE id = ?)
        `).bind(points, correct ? 1 : 0, correct ? 0 : 1, correct ? 0 : 1, correct ? 0 : 1, correct ? 0 : 1, sessionId, answerId),
        env.DB.prepare(`
          UPDATE players SET points = points + ?, coins = coins + ?, xp = xp + ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ? AND EXISTS (SELECT 1 FROM answers WHERE id = ?)
        `).bind(points, coins, xp, player.id, answerId),
        env.DB.prepare(`
          UPDATE player_daily_quests SET progress = MIN(
            (SELECT target FROM daily_quest_definitions WHERE id = quest_id), progress + 1)
          WHERE player_id = ? AND quest_date = ?
            AND quest_id IN (SELECT id FROM daily_quest_definitions WHERE event_type = 'answer')
            AND EXISTS (SELECT 1 FROM answers WHERE id = ?)
        `).bind(player.id, today, answerId),
        env.DB.prepare(`
          UPDATE player_daily_quests SET progress = MIN(
            (SELECT target FROM daily_quest_definitions WHERE id = quest_id), progress + 1)
          WHERE player_id = ? AND quest_date = ?
            AND quest_id IN (SELECT id FROM daily_quest_definitions WHERE event_type = 'correct_answer')
            AND EXISTS (SELECT 1 FROM answers WHERE id = ? AND is_correct = 1)
        `).bind(player.id, today, answerId),
        env.DB.prepare(`INSERT OR IGNORE INTO player_achievements (player_id, achievement_id)
          SELECT ?, 'first_answer' WHERE EXISTS (SELECT 1 FROM answers WHERE id = ?)
        `).bind(player.id, answerId),
        env.DB.prepare(`INSERT OR IGNORE INTO player_achievements (player_id, achievement_id)
          SELECT ?, 'first_correct' WHERE EXISTS (SELECT 1 FROM answers WHERE id = ? AND is_correct = 1)
        `).bind(player.id, answerId),
      ]);
      if (!results[1]?.meta?.changes) return json({ error: "question_already_answered" }, 409);
      const updated = await env.DB.prepare(
        "SELECT score, lives_remaining, correct_answers, wrong_answers, status, stage_number FROM game_sessions WHERE id = ? AND player_id = ?"
      ).bind(sessionId, player.id).first();
      return json({ correct, timed_out: timedOut, failed: updated.status === "abandoned", lives_remaining: updated.lives_remaining, correct_answers: updated.correct_answers, wrong_answers: updated.wrong_answers, stage_number: updated.stage_number, challenge_type: question.challenge_type || "quiz", correct_option: question.challenge_type === "sequence" ? null : displayedCorrectOption, correct_sequence: correctSequence, points_awarded: points, coins_awarded: coins, xp_awarded: xp, score: updated.score, explanation: question.explanation || null });
    }

    if (request.method === "POST" && action === "complete") {
      let coinsAwarded = 0;
      if (session.status === "active") {
        const answeredCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM answers WHERE session_id = ?").bind(sessionId).first();
        if (Number(session.correct_answers || 0) < 5) {
          if (session.status === "abandoned") {
            const failedSummary = await env.DB.prepare("SELECT id, score, status, started_at, completed_at, stage_number, lives_remaining, correct_answers FROM game_sessions WHERE id = ? AND player_id = ?").bind(sessionId, player.id).first();
            return json({ session: failedSummary, failed: true });
          }
          return json({ error: "session_incomplete" }, 409);
        }
        const completedAt = new Date().toISOString();
        const completionResults = await env.DB.batch([
          env.DB.prepare(
            "UPDATE game_sessions SET status = 'completed', completed_at = ? WHERE id = ? AND player_id = ? AND status = 'active' AND correct_answers >= 5"
          ).bind(completedAt, sessionId, player.id),
          // D1 executes batch statements sequentially; changes() makes the reward conditional
          // on this request being the one that transitioned the session to completed.
          env.DB.prepare("UPDATE players SET coins = coins + ? WHERE id = ? AND changes() = 1")
            .bind(getStageDetails(session.category_slug, session.stage_number).reward_coins, player.id),
        ]);
        const completion = completionResults[0];
        coinsAwarded = completion.meta?.changes ? getStageDetails(session.category_slug, session.stage_number).reward_coins : 0;
        if (completion.meta?.changes) {
          await env.DB.prepare(`
            INSERT INTO player_category_progress (player_id, category_id, highest_completed_stage, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(player_id, category_id) DO UPDATE SET
              highest_completed_stage = MAX(player_category_progress.highest_completed_stage, excluded.highest_completed_stage),
              updated_at = excluded.updated_at
          `).bind(player.id, session.category_id, session.stage_number, completedAt).run();
        }
        if (completion.meta?.changes) {
          await env.DB.batch([
            env.DB.prepare(`UPDATE player_daily_quests SET progress = MIN(
              (SELECT target FROM daily_quest_definitions WHERE id = quest_id), progress + 1)
              WHERE player_id = ? AND quest_date = ?
                AND quest_id IN (SELECT id FROM daily_quest_definitions WHERE event_type = 'session_complete')
                AND EXISTS (SELECT 1 FROM game_sessions WHERE id = ? AND completed_at = ?)
            `).bind(player.id, today, sessionId, completedAt),
            env.DB.prepare(`INSERT OR IGNORE INTO player_achievements (player_id, achievement_id)
              SELECT ?, 'first_session' WHERE EXISTS
                (SELECT 1 FROM game_sessions WHERE id = ? AND completed_at = ?)
            `).bind(player.id, sessionId, completedAt),
          ]);
        }
      }
      const summary = await env.DB.prepare(
        "SELECT id, score, status, started_at, completed_at, stage_number, lives_remaining, correct_answers FROM game_sessions WHERE id = ? AND player_id = ?"
      ).bind(sessionId, player.id).first();
      return json({ session: summary, failed: summary?.status === "abandoned", stage_completed: summary?.status === "completed", stage_details: getStageDetails(session.category_slug, summary?.stage_number || session.stage_number), coins_awarded: summary?.status === "completed" ? (coinsAwarded || 0) : 0 });
    }
  }

  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/telegram/webhook" && request.method === "POST") {
      try { return await handleTelegramWebhook(request, env); }
      catch { return json({ ok: false }, 500); }
    }
    if (url.pathname.startsWith("/api/")) {
      try { return await handleApi(request, env, url); }
      catch { return json({ error: "internal_error" }, 500); }
    }
    if (url.pathname.startsWith("/telegram/")) return json({ error: "not_found" }, 404);
    return json({ error: "not_found" }, 404);
  },
};

export { verifyTelegramInitData, BROWSER_SESSION_COOKIE, BROWSER_SESSION_TTL_SECONDS, browserSessionCookie, getCookie, hashBrowserSessionToken };
