-- MushMind v0.2 progression: preserve legacy points/coins and add XP, quests, achievements.
ALTER TABLE players ADD COLUMN xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0);

CREATE TABLE IF NOT EXISTS daily_quest_definitions (
  id TEXT PRIMARY KEY,
  title_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  target INTEGER NOT NULL CHECK (target > 0),
  reward_xp INTEGER NOT NULL DEFAULT 0 CHECK (reward_xp >= 0),
  reward_coins INTEGER NOT NULL DEFAULT 0 CHECK (reward_coins >= 0),
  event_type TEXT NOT NULL CHECK (event_type IN ('answer', 'correct_answer', 'session_complete')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS player_daily_quests (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  quest_id TEXT NOT NULL REFERENCES daily_quest_definitions(id),
  quest_date TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0),
  claimed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, quest_id, quest_date)
);

CREATE INDEX IF NOT EXISTS idx_player_daily_quests_date
  ON player_daily_quests(player_id, quest_date);

CREATE TABLE IF NOT EXISTS achievement_definitions (
  id TEXT PRIMARY KEY,
  title_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '🏅',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS player_achievements (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL REFERENCES achievement_definitions(id),
  unlocked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS reward_transactions (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL UNIQUE,
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('xp', 'coins')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_reward_transactions_player
  ON reward_transactions(player_id, created_at DESC);

INSERT OR IGNORE INTO daily_quest_definitions
  (id, title_fa, description_fa, target, reward_xp, reward_coins, event_type)
VALUES
  ('daily_answer_5', 'ذهن کنجکاو', 'به ۵ پرسش پاسخ بده.', 5, 25, 15, 'answer'),
  ('daily_correct_3', 'قارچ‌شناس دقیق', '۳ پاسخ درست ثبت کن.', 3, 30, 20, 'correct_answer'),
  ('daily_session_1', 'ماجراجوی روز', 'یک دور بازی را کامل کن.', 1, 20, 10, 'session_complete');

INSERT OR IGNORE INTO achievement_definitions (id, title_fa, description_fa, icon) VALUES
  ('first_answer', 'اولین قدم', 'اولین پاسخ خود را ثبت کردی.', '🌱'),
  ('first_correct', 'ذهن درخشان', 'اولین پاسخ درست را ثبت کردی.', '✨'),
  ('first_session', 'ماجراجوی تازه‌وارد', 'اولین دور بازی را به پایان رساندی.', '🍄');
