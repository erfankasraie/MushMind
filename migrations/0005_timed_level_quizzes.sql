-- Timed, level-based quiz rounds and per-session question assignment.
ALTER TABLE game_sessions ADD COLUMN question_limit INTEGER NOT NULL DEFAULT 5 CHECK (question_limit BETWEEN 1 AND 20);
ALTER TABLE game_sessions ADD COLUMN time_limit_seconds INTEGER NOT NULL DEFAULT 20 CHECK (time_limit_seconds BETWEEN 5 AND 120);
ALTER TABLE game_sessions ADD COLUMN player_level INTEGER NOT NULL DEFAULT 1 CHECK (player_level >= 1);

CREATE TABLE IF NOT EXISTS session_questions (
  session_id TEXT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id),
  question_number INTEGER NOT NULL CHECK (question_number > 0),
  assigned_at TEXT NOT NULL,
  deadline_at TEXT NOT NULL,
  PRIMARY KEY (session_id, question_id),
  UNIQUE (session_id, question_number)
);
CREATE INDEX IF NOT EXISTS idx_session_questions_order
  ON session_questions(session_id, question_number);
CREATE INDEX IF NOT EXISTS idx_game_sessions_player_started
  ON game_sessions(player_id, started_at DESC);
