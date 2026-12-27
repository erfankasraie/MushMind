-- MushMind v0.3: first playable exploration region and collectible journal.
CREATE TABLE IF NOT EXISTS world_regions (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  unlock_level INTEGER NOT NULL DEFAULT 1 CHECK (unlock_level >= 1),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS collectible_definitions (
  id TEXT PRIMARY KEY,
  title_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '🍄',
  rarity TEXT NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'uncommon', 'rare'))
);

CREATE TABLE IF NOT EXISTS exploration_nodes (
  id TEXT PRIMARY KEY,
  region_id TEXT NOT NULL REFERENCES world_regions(id),
  title_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '🌿',
  collectible_id TEXT NOT NULL REFERENCES collectible_definitions(id),
  reward_xp INTEGER NOT NULL DEFAULT 0 CHECK (reward_xp >= 0),
  reward_coins INTEGER NOT NULL DEFAULT 0 CHECK (reward_coins >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS player_discoveries (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES exploration_nodes(id),
  discovered_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, node_id)
);

CREATE INDEX IF NOT EXISTS idx_exploration_nodes_region
  ON exploration_nodes(region_id, is_active, sort_order);

CREATE TABLE IF NOT EXISTS player_collectibles (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  collectible_id TEXT NOT NULL REFERENCES collectible_definitions(id),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  first_obtained_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (player_id, collectible_id)
);

INSERT OR IGNORE INTO world_regions
  (id, slug, title_fa, description_fa, sort_order, unlock_level)
VALUES
  ('region-mushroom-meadow', 'mushroom-meadow', 'چمنزار قارچی',
   'نخستین زیست‌بوم ماشرومیا؛ هر گوشه‌اش را بگرد و قارچ‌های پنهان را پیدا کن.', 1, 1);

INSERT OR IGNORE INTO collectible_definitions (id, title_fa, description_fa, icon, rarity) VALUES
  ('mush-sun-cap', 'قارچ آفتاب', 'قارچی گرم و درخشان که کنار نور صبح رشد می‌کند.', '🍄', 'common'),
  ('mush-moon-bell', 'زنگوله ماه', 'قارچ کوچکی که زیر سایه درختان پیدا می‌شود.', '🔔', 'uncommon'),
  ('mush-star-spore', 'هاگ ستاره‌ای', 'یادگاری کمیاب از نخستین سفر اکتشافی تو.', '✨', 'rare');

INSERT OR IGNORE INTO exploration_nodes
  (id, region_id, title_fa, description_fa, icon, collectible_id, reward_xp, reward_coins, sort_order)
VALUES
  ('meadow-sunlit-clearing', 'region-mushroom-meadow', 'دشت آفتابی',
   'میان علف‌های شبنم‌زده، نشانه‌ای از یک قارچ درخشان دیده می‌شود.', '🌞', 'mush-sun-cap', 20, 12, 1),
  ('meadow-whispering-oak', 'region-mushroom-meadow', 'بلوط نجواگر',
   'درخت کهنسال را بررسی کن؛ صدای زنگوله‌ای از میان ریشه‌ها می‌آید.', '🌳', 'mush-moon-bell', 30, 18, 2),
  ('meadow-hidden-spring', 'region-mushroom-meadow', 'چشمه پنهان',
   'آب زلال چشمه، هاگ‌های نورانی را به سطح آورده است.', '💧', 'mush-star-spore', 45, 25, 3);
