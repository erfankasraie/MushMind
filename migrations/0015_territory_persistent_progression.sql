-- Persist territory discoveries and glowcap collection as account progression.
CREATE TABLE IF NOT EXISTS territory_object_definitions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('glowcap', 'landmark')),
  title_fa TEXT NOT NULL,
  world_x INTEGER NOT NULL CHECK (world_x >= 0),
  collectible_id TEXT REFERENCES collectible_definitions(id),
  reward_xp INTEGER NOT NULL DEFAULT 0 CHECK (reward_xp >= 0),
  reward_coins INTEGER NOT NULL DEFAULT 0 CHECK (reward_coins >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS player_territory_interactions (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  object_id TEXT NOT NULL REFERENCES territory_object_definitions(id),
  interaction_key TEXT NOT NULL UNIQUE,
  interacted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, object_id)
);

CREATE INDEX IF NOT EXISTS idx_player_territory_interactions_player
  ON player_territory_interactions(player_id, interacted_at DESC);

INSERT OR IGNORE INTO territory_object_definitions
  (id, kind, title_fa, world_x, collectible_id, reward_xp, reward_coins)
VALUES
  ('territory-glowcap-27', 'glowcap', 'قارچ شب‌تاب چمنزار', 27, 'mush-sun-cap', 5, 3),
  ('territory-glowcap-44', 'glowcap', 'قارچ شب‌تاب کنار درختان', 44, 'mush-sun-cap', 5, 3),
  ('territory-glowcap-61', 'glowcap', 'قارچ شب‌تاب دره', 61, 'mush-sun-cap', 5, 3),
  ('territory-glowcap-78', 'glowcap', 'قارچ شب‌تاب بیشه', 78, 'mush-sun-cap', 5, 3),
  ('territory-glowcap-95', 'glowcap', 'قارچ شب‌تاب دوردست', 95, 'mush-sun-cap', 5, 3),
  ('territory-landmark-46', 'landmark', 'سنگ‌نشان کهن', 46, NULL, 15, 10),
  ('territory-landmark-77', 'landmark', 'فانوس قارچی', 77, NULL, 15, 10),
  ('territory-landmark-108', 'landmark', 'درخت نگهبان', 108, NULL, 15, 10);
