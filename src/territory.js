const BLOCKS = new Set(["dirt", "grass", "stone", "wood", "leaves"]);
const CHUNK_SIZE = 32;
const MAX_EDITS = 64;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

async function ensureTerritory(env, player) {
  const territoryId = `territory:${player.id}`;
  const seed = Number.parseInt(player.id.replace(/\D/g, "").slice(-9) || "1", 10) || 1;
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO territories (id, player_id, world_seed) VALUES (?, ?, ?)`)
      .bind(territoryId, player.id, seed),
    env.DB.prepare(`INSERT OR IGNORE INTO player_inventory (player_id, item_id, quantity)
      VALUES (?, 'dirt', 40), (?, 'wood', 20), (?, 'stone', 12)`)
      .bind(player.id, player.id, player.id),
    env.DB.prepare(`INSERT OR IGNORE INTO territory_chest_instances
      (id, territory_id, definition_id, tile_x, tile_y)
      SELECT 'chest:' || ?, ?, id, 22, 8 FROM territory_chest_definitions
      WHERE id = 'starter-knowledge-chest' AND is_active = 1`)
      .bind(player.id, territoryId),
    env.DB.prepare(`INSERT OR IGNORE INTO territory_chest_instances
      (id, territory_id, definition_id, tile_x, tile_y)
      SELECT 'chest:deep:' || ?, ?, id, 44, 8 FROM territory_chest_definitions
      WHERE id = 'deep-knowledge-chest' AND is_active = 1`)
      .bind(player.id, territoryId),
    env.DB.prepare(`INSERT OR IGNORE INTO territory_chest_instances
      (id, territory_id, definition_id, tile_x, tile_y)
      SELECT 'chest:ancient:' || ?, ?, id, 68, 8 FROM territory_chest_definitions
      WHERE id = 'ancient-knowledge-chest' AND is_active = 1`)
      .bind(player.id, territoryId),
  ]);
  return env.DB.prepare("SELECT * FROM territories WHERE player_id = ?").bind(player.id).first();
}

async function territorySnapshot(env, player, territory) {
  const [chunks, inventory, chests] = await Promise.all([
    env.DB.prepare("SELECT chunk_x, chunk_y, revision, tiles_json FROM territory_chunks WHERE territory_id = ? ORDER BY chunk_y, chunk_x")
      .bind(territory.id).all(),
    env.DB.prepare("SELECT item_id, quantity FROM player_inventory WHERE player_id = ? ORDER BY item_id")
      .bind(player.id).all(),
    env.DB.prepare(`SELECT c.id, c.tile_x, c.tile_y, c.state, d.title_fa, d.tier
      FROM territory_chest_instances c JOIN territory_chest_definitions d ON d.id = c.definition_id
      WHERE c.territory_id = ? ORDER BY c.tile_x`).bind(territory.id).all(),
  ]);
  return {
    territory: { id: territory.id, world_seed: territory.world_seed, world_format_version: territory.world_format_version,
      spawn: { x: territory.spawn_x, y: territory.spawn_y }, revision: territory.revision },
    chunks: chunks.results || [],
    inventory: inventory.results || [],
    chests: chests.results || [],
    chunk_size: CHUNK_SIZE,
  };
}

export async function handleTerritoryApi(request, env, url, player) {
  if (!url.pathname.startsWith("/api/territory")) return null;
  const territory = await ensureTerritory(env, player);

  if (request.method === "GET" && url.pathname === "/api/territory") {
    return json(await territorySnapshot(env, player, territory));
  }

  const chunkMatch = url.pathname.match(/^\/api\/territory\/chunks\/(-?\d+)\/(-?\d+)$/);
  if (chunkMatch && request.method === "PUT") {
    const chunkX = Number(chunkMatch[1]), chunkY = Number(chunkMatch[2]);
    if (!Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY) ||
        Math.abs(chunkX) > 16 || Math.abs(chunkY) > 16) return json({ error: "chunk_out_of_bounds" }, 400);
    const body = await request.json().catch(() => null);
    if (!body || !Number.isSafeInteger(body.revision) || !Array.isArray(body.edits) ||
        body.edits.length < 1 || body.edits.length > MAX_EDITS) return json({ error: "invalid_chunk_payload" }, 400);

    const existing = await env.DB.prepare(`SELECT id, revision, tiles_json FROM territory_chunks
      WHERE territory_id = ? AND chunk_x = ? AND chunk_y = ?`)
      .bind(territory.id, chunkX, chunkY).first();
    const currentRevision = Number(existing?.revision || 0);
    if (body.revision !== currentRevision) return json({ error: "revision_conflict", revision: currentRevision }, 409);

    let tiles;
    try { tiles = JSON.parse(existing?.tiles_json || "{}"); } catch { return json({ error: "corrupt_chunk" }, 500); }
    for (const edit of body.edits) {
      if (!edit || !Number.isInteger(edit.x) || !Number.isInteger(edit.y) ||
          edit.x < 0 || edit.x >= CHUNK_SIZE || edit.y < 0 || edit.y >= CHUNK_SIZE ||
          !["set", "remove"].includes(edit.action)) return json({ error: "invalid_tile_edit" }, 400);
      const key = `${edit.x},${edit.y}`;
      if (edit.action === "remove") delete tiles[key];
      else {
        if (!BLOCKS.has(edit.block)) return json({ error: "invalid_block" }, 400);
        tiles[key] = edit.block;
      }
    }
    const nextRevision = currentRevision + 1;
    const chunkId = `${territory.id}:${chunkX}:${chunkY}`;
    const result = await env.DB.prepare(`INSERT INTO territory_chunks
      (id, territory_id, chunk_x, chunk_y, revision, tiles_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ON CONFLICT(territory_id, chunk_x, chunk_y) DO UPDATE SET
        revision = excluded.revision, tiles_json = excluded.tiles_json,
        updated_at = excluded.updated_at
      WHERE territory_chunks.revision = ?`)
      .bind(chunkId, territory.id, chunkX, chunkY, nextRevision, JSON.stringify(tiles), currentRevision).run();
    if (!result.meta?.changes) return json({ error: "revision_conflict" }, 409);
    await env.DB.prepare("UPDATE territories SET revision = revision + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
      .bind(territory.id).run();
    return json({ ok: true, chunk: { chunk_x: chunkX, chunk_y: chunkY, revision: nextRevision, tiles } });
  }

  const openMatch = url.pathname.match(/^\/api\/territory\/chests\/([A-Za-z0-9:_-]+)\/open$/);
  if (openMatch && request.method === "POST") {
    const chest = await env.DB.prepare(`SELECT c.id, c.state, d.tier, d.title_fa
      FROM territory_chest_instances c JOIN territory_chest_definitions d ON d.id = c.definition_id
      WHERE c.id = ? AND c.territory_id = ? AND d.is_active = 1`)
      .bind(openMatch[1], territory.id).first();
    if (!chest) return json({ error: "chest_not_found" }, 404);
    if (chest.state === "unlocked") return json({ error: "chest_already_unlocked" }, 409);
    const question = await env.DB.prepare(`SELECT id, prompt, options_json, difficulty
      FROM questions WHERE is_active = 1 AND difficulty = ? ORDER BY RANDOM() LIMIT 1`)
      .bind(chest.tier).first();
    if (!question) return json({ error: "chest_questions_unavailable" }, 503);
    let options;
    try { options = JSON.parse(question.options_json); } catch { return json({ error: "invalid_question_data" }, 500); }
    if (!Array.isArray(options) || options.length !== 4 || options.some((v) => typeof v !== "string")) {
      return json({ error: "invalid_question_data" }, 500);
    }
    const attemptId = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO knowledge_chest_attempts (id, chest_id, player_id, question_id)
      VALUES (?, ?, ?, ?)`).bind(attemptId, chest.id, player.id, question.id).run();
    return json({ attempt_id: attemptId, chest: { id: chest.id, title_fa: chest.title_fa, tier: chest.tier },
      question: { id: question.id, prompt: question.prompt, options } }, 201);
  }

  const answerMatch = url.pathname.match(/^\/api\/territory\/chests\/([A-Za-z0-9:_-]+)\/answer$/);
  if (answerMatch && request.method === "POST") {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.attempt_id !== "string" ||
        !Number.isInteger(body.selected_option) || body.selected_option < 0 || body.selected_option > 3) {
      return json({ error: "invalid_answer" }, 400);
    }
    const attempt = await env.DB.prepare(`SELECT a.id, a.question_id, a.status, c.id AS chest_id,
        c.state AS chest_state, d.reward_item_id, d.reward_quantity, d.reward_xp, d.reward_coins
      FROM knowledge_chest_attempts a
      JOIN territory_chest_instances c ON c.id = a.chest_id
      JOIN territory_chest_definitions d ON d.id = c.definition_id
      WHERE a.id = ? AND a.player_id = ? AND c.id = ? AND c.territory_id = ?`)
      .bind(body.attempt_id, player.id, answerMatch[1], territory.id).first();
    if (!attempt) return json({ error: "attempt_not_found" }, 404);
    if (attempt.status !== "active") return json({ error: "attempt_already_answered" }, 409);
    if (attempt.chest_state === "unlocked") return json({ error: "chest_already_unlocked" }, 409);
    const question = await env.DB.prepare("SELECT correct_option, explanation FROM questions WHERE id = ? AND is_active = 1")
      .bind(attempt.question_id).first();
    if (!question) return json({ error: "question_not_found" }, 404);
    const correct = body.selected_option === Number(question.correct_option);
    const now = new Date().toISOString();
    if (!correct) {
      const result = await env.DB.prepare(`UPDATE knowledge_chest_attempts
        SET status = 'incorrect', selected_option = ?, is_correct = 0, answered_at = ?
        WHERE id = ? AND player_id = ? AND status = 'active'`)
        .bind(body.selected_option, now, attempt.id, player.id).run();
      if (!result.meta?.changes) return json({ error: "attempt_already_answered" }, 409);
      return json({ correct: false, explanation: question.explanation || null });
    }

    const rewardId = crypto.randomUUID();
    const result = await env.DB.batch([
      env.DB.prepare(`UPDATE knowledge_chest_attempts
        SET status = 'correct', selected_option = ?, is_correct = 1, answered_at = ?
        WHERE id = ? AND player_id = ? AND status = 'active'`)
        .bind(body.selected_option, now, attempt.id, player.id),
      env.DB.prepare(`UPDATE territory_chest_instances SET state = 'unlocked', unlocked_at = ?
        WHERE id = ? AND state = 'locked' AND EXISTS (
          SELECT 1 FROM knowledge_chest_attempts WHERE id = ? AND status = 'correct')`)
        .bind(now, attempt.chest_id, attempt.id),
      env.DB.prepare(`INSERT INTO player_inventory (player_id, item_id, quantity)
        SELECT ?, ?, ? WHERE EXISTS (
          SELECT 1 FROM territory_chest_instances WHERE id = ? AND state = 'unlocked' AND unlocked_at = ?)
        ON CONFLICT(player_id, item_id) DO UPDATE SET quantity = quantity + excluded.quantity,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`)
        .bind(player.id, attempt.reward_item_id, attempt.reward_quantity, attempt.chest_id, now),
      env.DB.prepare(`UPDATE players SET xp = xp + ?, coins = coins + ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ? AND EXISTS (
          SELECT 1 FROM territory_chest_instances WHERE id = ? AND state = 'unlocked' AND unlocked_at = ?)`)
        .bind(attempt.reward_xp, attempt.reward_coins, player.id, attempt.chest_id, now),
      env.DB.prepare(`INSERT OR IGNORE INTO reward_transactions
        (id, player_id, idempotency_key, source_type, source_id, currency, amount, created_at)
        SELECT ?, ?, ?, 'knowledge_chest', ?, 'xp', ?, ?
        WHERE EXISTS (SELECT 1 FROM territory_chest_instances WHERE id = ? AND state = 'unlocked' AND unlocked_at = ?)`)
        .bind(rewardId + ":xp", player.id, `chest:${attempt.chest_id}:xp`, attempt.chest_id, attempt.reward_xp, now, attempt.chest_id, now),
      env.DB.prepare(`INSERT OR IGNORE INTO reward_transactions
        (id, player_id, idempotency_key, source_type, source_id, currency, amount, created_at)
        SELECT ?, ?, ?, 'knowledge_chest', ?, 'coins', ?, ?
        WHERE EXISTS (SELECT 1 FROM territory_chest_instances WHERE id = ? AND state = 'unlocked' AND unlocked_at = ?)`)
        .bind(rewardId + ":coins", player.id, `chest:${attempt.chest_id}:coins`, attempt.chest_id, attempt.reward_coins, now, attempt.chest_id, now),
    ]);
    if (!result[0]?.meta?.changes || !result[1]?.meta?.changes) return json({ error: "chest_already_unlocked" }, 409);
    const inventory = await env.DB.prepare("SELECT item_id, quantity FROM player_inventory WHERE player_id = ? AND item_id = ?")
      .bind(player.id, attempt.reward_item_id).first();
    return json({ correct: true, unlocked: true, rewards: {
      item_id: attempt.reward_item_id, quantity: attempt.reward_quantity,
      xp: attempt.reward_xp, coins: attempt.reward_coins,
    }, inventory, explanation: question.explanation || null });
  }

  return json({ error: "not_found" }, 404);
}
