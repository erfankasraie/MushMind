import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../migrations/0014_computer_engineering_curriculum.sql", import.meta.url), "utf8");
const doc = await readFile(new URL("../docs/COMPUTER_ENGINEERING_BSC_CURRICULUM_FA.md", import.meta.url), "utf8");

test("curriculum migration is additive and idempotent", () => {
  assert.match(sql, /CREATE TABLE IF NOT EXISTS curriculum_courses/);
  assert.match(sql, /INSERT OR IGNORE INTO curriculum_courses/);
  assert.doesNotMatch(sql, /^\s*(DROP|DELETE|UPDATE)\s+/im);
});

test("curriculum catalog covers all official credit groups and semesters", () => {
  for (const label of ["عمومی", "پایه", "تخصصی الزامی", "تخصصی انتخابی", "تخصصی اختیاری", "مهارتی و اشتغال‌پذیری", "پروژه کارشناسی"]) assert.ok(doc.includes(label));
  for (const units of ["۲۲", "۲۰", "۵۹", "۲۱", "۱۰", "۵", "۱۴۰"]) assert.ok(doc.includes(units));
  assert.ok(doc.includes("نیمسال ۱") && doc.includes("نیمسال ۸") && doc.includes("کارآموزی"));
});

test("elective catalog spans major computer engineering areas", () => {
  for (const topic of ["گرافیک کامپیوتری", "مبانی هوش محاسباتی", "زبان‌های توصیف سخت‌افزار", "مبانی رمزنگاری", "مقدمه‌ای بر رباتیک", "برنامه‌سازی وب", "آزمایشگاه سخت‌افزار"]) assert.ok(doc.includes(topic));
});
