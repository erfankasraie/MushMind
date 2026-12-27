-- Book content is now served from versioned Markdown files in public/books.
-- Keep chapter metadata and player read-state, but remove duplicated lesson bodies from D1.
UPDATE learning_chapters SET lesson_text = '';
