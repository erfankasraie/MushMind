import test from "node:test";
import assert from "node:assert/strict";
import {
  LEARNING_RULES,
  buildChapterStageStates,
  getChapterNumberForStage,
  getStageState,
  isChapterUnlocked,
} from "../src/learning-path.js";

test("every ten stages belong to one learning chapter", () => {
  assert.equal(LEARNING_RULES.stagesPerChapter, 10);
  assert.equal(getChapterNumberForStage(1), 1);
  assert.equal(getChapterNumberForStage(10), 1);
  assert.equal(getChapterNumberForStage(11), 2);
  assert.equal(getChapterNumberForStage(20), 2);
  assert.equal(getChapterNumberForStage(21), 3);
});

test("a new chapter unlocks only after the previous boss stage is completed", () => {
  assert.equal(isChapterUnlocked(1, 0), true);
  assert.equal(isChapterUnlocked(2, 9), false);
  assert.equal(isChapterUnlocked(2, 10), true);
  assert.equal(isChapterUnlocked(3, 19), false);
  assert.equal(isChapterUnlocked(3, 20), true);
});

test("completed stages cannot be replayed and only the next stage is current", () => {
  assert.equal(getStageState(1, 4), "completed");
  assert.equal(getStageState(4, 4), "completed");
  assert.equal(getStageState(5, 4), "current");
  assert.equal(getStageState(6, 4), "locked");
});

test("chapter stage map exposes ten numbered stages and gates the current stage on reading", () => {
  const unread = buildChapterStageStates(2, 10, false);
  assert.equal(unread.length, 10);
  assert.equal(unread[0].stage_number, 11);
  assert.equal(unread[0].state, "current");
  assert.equal(unread[0].playable, false);
  assert.equal(unread[9].stage_number, 20);
  assert.equal(unread[9].is_boss, true);
  const read = buildChapterStageStates(2, 10, true);
  assert.equal(read[0].playable, true);
  assert.equal(read[1].playable, false);
});
