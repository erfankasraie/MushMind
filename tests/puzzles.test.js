import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSequenceAnswer } from "../src/puzzles.js";

const items = ["دریافت پاسخ", "برقراری اتصال", "تبدیل دامنه", "ارسال درخواست"];
const expected = [2, 1, 3, 0];

test("accepts a correctly ordered sequence", () => {
  const result = evaluateSequenceAnswer(items, expected, [
    "تبدیل دامنه", "برقراری اتصال", "ارسال درخواست", "دریافت پاسخ",
  ]);
  assert.equal(result.valid, true);
  assert.equal(result.correct, true);
  assert.deepEqual(result.submittedOrder, expected);
});

test("rejects a valid but incorrectly ordered sequence", () => {
  const result = evaluateSequenceAnswer(items, expected, items);
  assert.equal(result.valid, true);
  assert.equal(result.correct, false);
});

test("rejects missing, duplicate, or foreign items", () => {
  assert.equal(evaluateSequenceAnswer(items, expected, items.slice(1)).valid, false);
  assert.equal(evaluateSequenceAnswer(items, expected, [items[0], items[0], items[2], items[3]]).valid, false);
  assert.equal(evaluateSequenceAnswer(items, expected, [items[0], items[1], items[2], "نامعتبر"]).valid, false);
});

test("rejects malformed answer keys", () => {
  assert.equal(evaluateSequenceAnswer(items, [0, 0, 2, 3], items).valid, false);
  assert.equal(evaluateSequenceAnswer(items, [0, 1], items).valid, false);
});
