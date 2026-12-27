-- Opaque browser sessions. Only SHA-256 token hashes are stored; raw tokens live in HttpOnly cookies.
CREATE TABLE IF NOT EXISTS browser_sessions (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_browser_sessions_player
  ON browser_sessions(player_id, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_browser_sessions_expiry
  ON browser_sessions(expires_at);
