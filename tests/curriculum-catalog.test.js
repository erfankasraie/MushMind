import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../migrations/0014_computer_engineering_curriculum.sql", import.meta.url), "utf8");
const doc = await readFile(new URL("../docs/COMPUTER_ENGINEERING_BSC_CURRICULUM_FA.md", import.meta.url), "utf8");
const courseRows = [...sql.matchAll(/\('([^']+)','([^']*)',([0-9.]+),'([^']+)',(\d+),(\d+),'([^']*)'\)/g)].map((m) => ({ code:m[1], units:Number(m[3]), group:m[4], semester:Number(m[5]), required:Number(m[6]), prerequisites:JSON.parse(m[7]) }));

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

test("seeded course groups meet credit totals and keep elective pools separate", () => {
  const sum = (group) => courseRows.filter((course) => course.group === group).reduce((total, course) => total + course.units, 0);
  assert.equal(sum("base"), 20);
  assert.equal(sum("core"), 59);
  assert.equal(sum("general"), 22);
  assert.equal(sum("skill"), 5);
  assert.equal(sum("project"), 3);
  assert.equal(sum("selected"), 42); // candidate pool; choose 21 credits
  assert.equal(sum("elective"), 87); // candidate pool; choose 10 credits
  assert.equal(sum("extra"), 5);
  assert.equal(courseRows.filter((course) => course.group === "core" && course.required === 1).length, 24);
});

test("prerequisites point to catalog courses or explicit non-course rules", () => {
  const codes = new Set(courseRows.map((course) => course.code));
  for (const course of courseRows) for (const prerequisite of course.prerequisites) assert.ok(codes.has(prerequisite) || prerequisite === "MIN100", "unknown prerequisite " + prerequisite + " for " + course.code);
});
