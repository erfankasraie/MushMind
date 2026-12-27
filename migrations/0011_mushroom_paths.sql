-- Category forests, five-correct stage progression, three lives, and daily coin recovery.
ALTER TABLE game_sessions ADD COLUMN stage_number INTEGER NOT NULL DEFAULT 1 CHECK (stage_number >= 1);
ALTER TABLE game_sessions ADD COLUMN lives_remaining INTEGER NOT NULL DEFAULT 3 CHECK (lives_remaining BETWEEN 0 AND 3);
ALTER TABLE game_sessions ADD COLUMN correct_answers INTEGER NOT NULL DEFAULT 0 CHECK (correct_answers BETWEEN 0 AND 5);
ALTER TABLE game_sessions ADD COLUMN wrong_answers INTEGER NOT NULL DEFAULT 0 CHECK (wrong_answers BETWEEN 0 AND 3);

CREATE TABLE IF NOT EXISTS category_forests (
  category_id TEXT PRIMARY KEY REFERENCES quiz_categories(id) ON DELETE CASCADE,
  biome_slug TEXT NOT NULL UNIQUE,
  title_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#70b88a',
  hero_icon TEXT NOT NULL DEFAULT '🍄',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

INSERT OR IGNORE INTO category_forests
  (category_id, biome_slug, title_fa, description_fa, accent_color, hero_icon)
SELECT id,
  CASE slug WHEN 'database' THEN 'data-grove' WHEN 'it' THEN 'tech-woodland' WHEN 'computer' THEN 'circuit-cavern' ELSE slug || '-forest' END,
  CASE slug WHEN 'database' THEN 'بیشه داده‌ها' WHEN 'it' THEN 'جنگل فناوری' WHEN 'computer' THEN 'غار مدارها' ELSE title_fa || '؛ جنگل دانش' END,
  CASE slug WHEN 'database' THEN 'در میان درختان داده، جدول‌ها و رازهای SQL را کشف کن.'
    WHEN 'it' THEN 'از مسیرهای شبکه تا قارچ‌های امنیت، جهان فناوری را بشناس.'
    WHEN 'computer' THEN 'در غار مدارها، سخت‌افزار و نرم‌افزار را کنار هم کشف کن.'
    ELSE 'در این جنگل، دانش تازه‌ای در انتظار توست.' END,
  CASE slug WHEN 'database' THEN '#70b88a' WHEN 'it' THEN '#7a9ce8' WHEN 'computer' THEN '#c59be8' ELSE '#70b88a' END,
  CASE slug WHEN 'database' THEN '🌳' WHEN 'it' THEN '⚡' WHEN 'computer' THEN '💻' ELSE '🍄' END
FROM quiz_categories;

CREATE TABLE IF NOT EXISTS player_category_progress (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES quiz_categories(id) ON DELETE CASCADE,
  highest_completed_stage INTEGER NOT NULL DEFAULT 0 CHECK (highest_completed_stage >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, category_id)
);

CREATE TABLE IF NOT EXISTS player_coin_refills (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  last_refill_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_player_category_stage
  ON game_sessions(player_id, category_id, stage_number, started_at DESC);

-- Coins are a paid/limited progression currency, not an arbitrary answer reward.
UPDATE daily_quest_definitions SET reward_coins = 0;
UPDATE exploration_nodes SET reward_coins = 0;
