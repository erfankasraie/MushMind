import test from "node:test";
import assert from "node:assert/strict";
import { PATH_RULES, evaluatePathProgress, getStageDetails, nextStageNumber } from "../src/path-progression.js";

test("a stage requires five correct answers", () => {
  assert.equal(evaluatePathProgress({ correct_answers: 4, wrong_answers: 0 }), "active");
  assert.equal(evaluatePathProgress({ correct_answers: 5, wrong_answers: 0 }), "completed");
});

test("three wrong answers fail the current stage", () => {
  assert.equal(evaluatePathProgress({ correct_answers: 2, wrong_answers: 2 }), "active");
  assert.equal(evaluatePathProgress({ correct_answers: 2, wrong_answers: 3 }), "failed");
});

test("path economy charges 50 coins and grants distinct normal and boss rewards", () => {
  assert.equal(PATH_RULES.startingCoins, 100);
  assert.equal(PATH_RULES.stageEntryCoins * 2, PATH_RULES.startingCoins);
  assert.equal(PATH_RULES.normalStageCompletionCoins, 65);
  assert.equal(PATH_RULES.bossStageCompletionCoins, 100);
  assert.equal(PATH_RULES.bossStageInterval, 10);
  assert.equal(PATH_RULES.dailyRefillCoins, 50);
  assert.equal(PATH_RULES.dailyRefillSeconds, 86400);
  assert.equal(getStageDetails("database", 9).reward_coins, 65);
  assert.equal(getStageDetails("database", 10).reward_coins, 100);
  assert.equal(getStageDetails("database", 20).reward_coins, 100);
});

test("every tenth stage is a themed boss stage with unique topic-specific identity", () => {
  const databaseBoss = getStageDetails("database", 10);
  const itBoss = getStageDetails("it", 10);
  const computerBoss = getStageDetails("computer", 10);
  assert.equal(databaseBoss.is_boss, true);
  assert.equal(itBoss.is_boss, true);
  assert.equal(computerBoss.is_boss, true);
  assert.notEqual(databaseBoss.boss.name, itBoss.boss.name);
  assert.notEqual(itBoss.boss.name, computerBoss.boss.name);
  assert.ok(databaseBoss.boss.appearance);
  assert.ok(databaseBoss.boss.story);
  for (const [slug, filename] of [
    ["database", "boss_database_table_dragon.png"],
    ["it", "boss_it_silent_network_ghost.png"],
    ["computer", "boss_computer_broken_circuit_titan.png"],
  ]) {
    const boss = getStageDetails(slug, 10).boss;
    assert.equal(boss.image_url, `/assets/bosses/${filename}`);
    assert.match(boss.appearance, /قارچ|قارچی/);
    assert.ok(boss.title);
  }
  assert.notEqual(getStageDetails("database", 10).boss.name, getStageDetails("database", 20).boss.name);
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
