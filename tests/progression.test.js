import test from "node:test";
import assert from "node:assert/strict";
import { getLevelProgress, xpRequiredForLevel, utcDateKey } from "../src/progression.js";

test("level thresholds are cumulative and deterministic", () => {
  assert.equal(xpRequiredForLevel(1), 0);
  assert.equal(xpRequiredForLevel(2), 50);
  assert.equal(xpRequiredForLevel(3), 150);
  assert.equal(getLevelProgress(49).level, 1);
  assert.equal(getLevelProgress(50).level, 2);
  assert.equal(getLevelProgress(149).level, 2);
  assert.equal(getLevelProgress(150).level, 3);
});

test("level progress reports remaining XP within the current level", () => {
  assert.deepEqual(getLevelProgress(75), {
    level: 2, xp: 75, current_level_xp: 50, next_level_xp: 150,
    progress_xp: 25, required_xp: 100,
  });
});

test("negative or invalid XP safely resolves to zero", () => {
  assert.equal(getLevelProgress(-5).xp, 0);
  assert.equal(getLevelProgress(Number.NaN).level, 1);
});

test("daily quest date keys use UTC calendar dates", () => {
  assert.equal(utcDateKey(new Date("2026-12-27T23:30:00.000Z")), "2026-12-27");
});
