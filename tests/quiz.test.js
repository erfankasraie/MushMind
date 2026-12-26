import test from "node:test";
import assert from "node:assert/strict";
import { getQuizConfig } from "../src/quiz.js";

test("beginner rounds use five easy questions and twenty seconds", () => {
  assert.deepEqual(getQuizConfig(1, 30), { level: 1, question_limit: 5, time_limit_seconds: 20, difficulties: ["easy"] });
  assert.equal(getQuizConfig(2, 30).question_limit, 5);
});
test("intermediate rounds scale to seven questions and eighteen seconds", () => {
  assert.equal(getQuizConfig(3, 30).question_limit, 7);
  assert.equal(getQuizConfig(5, 30).time_limit_seconds, 18);
  assert.deepEqual(getQuizConfig(4, 30).difficulties, ["easy", "normal"]);
});
test("advanced rounds scale to ten questions and fifteen seconds", () => {
  assert.equal(getQuizConfig(6, 30).question_limit, 10);
  assert.equal(getQuizConfig(99, 30).time_limit_seconds, 15);
  assert.deepEqual(getQuizConfig(10, 30).difficulties, ["normal", "hard"]);
});
test("round length is capped by available eligible questions", () => {
  assert.equal(getQuizConfig(1, 3).question_limit, 3);
  assert.equal(getQuizConfig(6, 0).question_limit, 0);
});
