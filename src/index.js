const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function constantTimeEqual(a = "", b = "") {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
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
    INSERT INTO players (id, telegram_id, username, first_name, last_name, language_code)
    VALUES (?, ?, ?, ?, ?, ?)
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/api/health") {
      try {
        await env.DB.prepare("SELECT 1").first();
        return json({ ok: true, service: "mushmind-api", database: "connected" });
      } catch {
        return json({ ok: false, service: "mushmind-api", database: "unavailable" }, 503);
      }
    }
    if (request.method === "POST" && url.pathname === "/telegram/webhook") {
      try {
        return await handleTelegramWebhook(request, env);
      } catch {
        return json({ ok: false }, 500);
      }
    }
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/telegram/")) {
      return json({ error: "Not found" }, 404);
    }
    return env.ASSETS.fetch(request);
  },
};
