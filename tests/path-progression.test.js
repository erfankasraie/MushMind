import test from "node:test";
import assert from "node:assert/strict";
import { PATH_RULES, evaluatePathProgress, nextStageNumber } from "../src/path-progression.js";

test("a stage requires five correct answers", () => {
  assert.equal(evaluatePathProgress({ correct_answers: 4, wrong_answers: 0 }), "active");
  assert.equal(evaluatePathProgress({ correct_answers: 5, wrong_answers: 0 }), "completed");
});

test("three wrong answers fail the current stage", () => {
  assert.equal(evaluatePathProgress({ correct_answers: 2, wrong_answers: 2 }), "active");
  assert.equal(evaluatePathProgress({ correct_answers: 2, wrong_answers: 3 }), "failed");
});

test("path economy starts with 100 coins and charges 50 per stage", () => {
  assert.equal(PATH_RULES.startingCoins, 100);
  assert.equal(PATH_RULES.stageEntryCoins * 2, PATH_RULES.startingCoins);
  assert.equal(PATH_RULES.stageCompletionCoins, 100);
  assert.equal(PATH_RULES.dailyRefillCoins, 50);
  assert.equal(PATH_RULES.dailyRefillSeconds, 86400);
});

test("each stage grants three lives and allows up to eight questions", () => {
  assert.equal(PATH_RULES.livesPerStage, 3);
  assert.equal(PATH_RULES.correctAnswersPerStage, 5);
  assert.equal(PATH_RULES.maxWrongAnswersPerStage, 3);
  assert.equal(PATH_RULES.maxQuestionsPerStage, 8);
});

test("failed attempts retry the next incomplete stage, without resetting completed stages", () => {
  assert.equal(nextStageNumber(0), 1);
  assert.equal(nextStageNumber(1), 2);
  assert.equal(nextStageNumber(7), 8);
});
