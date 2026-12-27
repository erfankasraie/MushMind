-- MushMind territory persistence and knowledge chests (additive; no existing data is changed).
CREATE TABLE IF NOT EXISTS territories (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
  world_seed INTEGER NOT NULL,
  world_format_version INTEGER NOT NULL DEFAULT 1 CHECK (world_format_version >= 1),
  spawn_x INTEGER NOT NULL DEFAULT 8,
  spawn_y INTEGER NOT NULL DEFAULT 8,
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS territory_chunks (
  id TEXT PRIMARY KEY,
  territory_id TEXT NOT NULL REFERENCES territories(id) ON DELETE CASCADE,
  chunk_x INTEGER NOT NULL,
  chunk_y INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  tiles_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(tiles_json)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (territory_id, chunk_x, chunk_y)
);

CREATE TABLE IF NOT EXISTS player_inventory (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, item_id)
);

CREATE TABLE IF NOT EXISTS territory_chest_definitions (
  id TEXT PRIMARY KEY,
  title_fa TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('easy', 'normal', 'hard')),
  reward_item_id TEXT NOT NULL,
  reward_quantity INTEGER NOT NULL CHECK (reward_quantity > 0),
  reward_xp INTEGER NOT NULL DEFAULT 0 CHECK (reward_xp >= 0),
  reward_coins INTEGER NOT NULL DEFAULT 0 CHECK (reward_coins >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS territory_chest_instances (
  id TEXT PRIMARY KEY,
  territory_id TEXT NOT NULL REFERENCES territories(id) ON DELETE CASCADE,
  definition_id TEXT NOT NULL REFERENCES territory_chest_definitions(id),
  tile_x INTEGER NOT NULL,
  tile_y INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'locked' CHECK (state IN ('locked', 'unlocked')),
  unlocked_at TEXT,
  UNIQUE (territory_id, definition_id)
);

CREATE TABLE IF NOT EXISTS knowledge_chest_attempts (
  id TEXT PRIMARY KEY,
  chest_id TEXT NOT NULL REFERENCES territory_chest_instances(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'correct', 'incorrect', 'expired')),
  selected_option INTEGER CHECK (selected_option BETWEEN 0 AND 3),
  is_correct INTEGER CHECK (is_correct IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  answered_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_territory_chunks_parent
  ON territory_chunks(territory_id, chunk_y, chunk_x);
CREATE INDEX IF NOT EXISTS idx_chest_attempts_player
  ON knowledge_chest_attempts(player_id, chest_id, created_at DESC);

INSERT OR IGNORE INTO territory_chest_definitions
  (id, title_fa, tier, reward_item_id, reward_quantity, reward_xp, reward_coins)
VALUES
  ('starter-knowledge-chest', 'صندوق دانایی', 'easy', 'glowing_spore', 3, 25, 10),
  ('deep-knowledge-chest', 'صندوق خرد', 'normal', 'crystal_shard', 2, 60, 25),
  ('ancient-knowledge-chest', 'صندوق باستانی', 'hard', 'ancient_seed', 1, 120, 50);
