-- Replace the previous stage mapping set for the three published topic forests.
-- Replace the initial overlapping sample mappings with the curated, unique pools.
DELETE FROM learning_stage_questions
WHERE stage_number BETWEEN 1 AND 20
  AND category_id IN ('cat-database','cat-it','cat-computer');
