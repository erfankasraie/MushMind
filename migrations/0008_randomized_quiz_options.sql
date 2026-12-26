-- Persist the randomized option order for each assigned quiz question.
-- Existing assignments retain their original order for backward compatibility.
ALTER TABLE session_questions
  ADD COLUMN options_order_json TEXT NOT NULL DEFAULT '[0,1,2,3]'
  CHECK (json_valid(options_order_json));
