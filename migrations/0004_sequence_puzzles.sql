-- First interactive puzzle type: order a shuffled sequence of steps.
ALTER TABLE questions ADD COLUMN challenge_type TEXT NOT NULL DEFAULT 'quiz'
  CHECK (challenge_type IN ('quiz', 'sequence'));
ALTER TABLE questions ADD COLUMN puzzle_items_json TEXT
  CHECK (puzzle_items_json IS NULL OR json_valid(puzzle_items_json));
ALTER TABLE questions ADD COLUMN correct_order_json TEXT
  CHECK (correct_order_json IS NULL OR json_valid(correct_order_json));
ALTER TABLE answers ADD COLUMN answer_payload_json TEXT
  CHECK (answer_payload_json IS NULL OR json_valid(answer_payload_json));

INSERT OR IGNORE INTO questions
  (id, category_id, prompt, options_json, correct_option, explanation, difficulty,
   challenge_type, puzzle_items_json, correct_order_json)
VALUES
  ('p-db-sequence-001', 'cat-database',
   'مراحل اجرای یک درخواست وب را به ترتیب درست مرتب کن.',
   '[]', 0,
   'ابتدا نام دامنه به IP تبدیل می‌شود، سپس اتصال امن برقرار می‌شود، درخواست HTTP ارسال می‌شود و در پایان پاسخ دریافت می‌شود.',
   'normal', 'sequence',
   '["دریافت پاسخ از سرور","برقراری اتصال امن","تبدیل نام دامنه به IP","ارسال درخواست HTTP"]',
   '[2,1,3,0]');
