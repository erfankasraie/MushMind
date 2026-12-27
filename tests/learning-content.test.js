import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const migrationsDir = new URL("../migrations/", import.meta.url);
const migrationNames = (await readdir(migrationsDir)).filter((name) => /^0013_unique_stage_questions(?:_|\.sql)/.test(name)).sort();
const migration = async () => (await Promise.all(migrationNames.map((name) => readFile(new URL(name, migrationsDir), "utf8")))).join("\n");

test("every published topic stage has eight unique, stage-owned questions", async () => {
  const sql = await migration();
  const rows = [...sql.matchAll(/\('cat-(database|it|computer)',(\d+),(\d+),'(mm-[^']+)',(\d+)\)/g)]
    .map(([, category, chapter, stage, questionId, slot]) => ({
      category, chapter: Number(chapter), stage: Number(stage), questionId, slot: Number(slot),
    }));
  assert.equal(rows.length, 480);
  const pools = new Map();
  for (const row of rows) {
    const key = `${row.category}:${row.stage}`;
    if (!pools.has(key)) pools.set(key, []);
    pools.get(key).push(row);
  }
  assert.equal(pools.size, 60);
  for (const [key, pool] of pools) {
    assert.equal(pool.length, 8, `${key} must have eight questions`);
    assert.deepEqual(pool.map((row) => row.slot).sort((a, b) => a - b), [1,2,3,4,5,6,7,8]);
    assert.equal(new Set(pool.map((row) => row.questionId)).size, 8);
  }
  assert.equal(new Set(rows.map((row) => row.questionId)).size, 480);
});

test("all stage mappings point to seeded question rows exactly once", async () => {
  const sql = await migration();
  const inserted = [...sql.matchAll(/\('(mm-[^']+)','cat-(database|it|computer)'/g)].map(([, id]) => id);
  const mapped = [...sql.matchAll(/\('cat-(database|it|computer)',\d+,\d+,'(mm-[^']+)',\d+\)/g)].map(([, , id]) => id);
  assert.equal(inserted.length, 480);
  assert.equal(new Set(inserted).size, 480);
  assert.equal(mapped.length, 480);
  assert.deepEqual(new Set(mapped), new Set(inserted));
});

test("each stage question belongs to its own topic, chapter, and stage", async () => {
  const sql = await migration();
  const rows = [...sql.matchAll(/\('cat-(database|it|computer)',(\d+),(\d+),'(mm-[^']+)',(\d+)\)/g)];
  for (const [, category, chapter, stage, questionId] of rows) {
    assert.match(questionId, new RegExp(`^mm-${category}-c${chapter}-s${stage}-q[1-8]$`));
  }
});

test("question seed inserts are idempotent and preserve the existing question bank", async () => {
  const sql = await migration();
  assert.match(sql, /INSERT OR IGNORE INTO questions/);
  assert.match(sql, /DELETE FROM learning_stage_questions/);
  assert.doesNotMatch(sql, /^\s*(?:DELETE FROM questions|DROP TABLE|DELETE FROM players|UPDATE players)\b/im);
});


test("question migrations are split into small, ordered, idempotent batches", async () => {
  assert.equal(migrationNames.length, 29);
  for (const name of migrationNames) {
    const sql = await readFile(new URL(name, migrationsDir), "utf8");
    assert.ok(Buffer.byteLength(sql, "utf8") < 11000, name + " must stay below 11 KB");
    if (name.includes("_replace_stage_mappings")) assert.match(sql, /DELETE FROM learning_stage_questions/);
    else assert.match(sql, /INSERT OR IGNORE/);
  }
});

test("legacy chapter bodies are cleared after repository Markdown cutover", async () => {
  const cleanup = await readFile(new URL("../migrations/0014_clear_legacy_lesson_text.sql", import.meta.url), "utf8");
  assert.match(cleanup, /UPDATE learning_chapters SET lesson_text = ''/);
});


test("Vite deployment build includes all Markdown chapter books", async () => {
  const config = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");
  assert.match(config, /cpSync\(resolve\("public\/books"\), resolve\((?:dist, "books"|"dist\/books")\), \{ recursive: true \}\)/);
  for (const topic of ["database", "it", "computer"]) {
    for (const chapter of ["01", "02"]) {
      const markdown = await readFile(new URL(`../public/books/${topic}/chapter-${chapter}.md`, import.meta.url), "utf8");
      assert.ok(markdown.trim().length > 0, `${topic} chapter ${chapter} must not be empty`);
    }
  }
});
