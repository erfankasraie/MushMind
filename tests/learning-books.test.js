import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const books = ["database/chapter-01.md","database/chapter-02.md","it/chapter-01.md","it/chapter-02.md","computer/chapter-01.md","computer/chapter-02.md"];
test("every published chapter has a structured Markdown book", async () => {
  for (const path of books) {
    const content = await readFile(new URL("../public/books/" + path, import.meta.url), "utf8");
    assert.match(content, /^# /m, path + " needs a title");
    assert.match(content, /^## /m, path + " needs section headings");
    assert.match(content, /\*\*.+\*\*/, path + " needs emphasized concepts");
    assert.match(content, /^> /m, path + " needs a learning objective or callout");
    assert.match(content, /خودت را بسنج/, path + " needs retrieval-practice questions");
    assert.match(content, /جمع‌بندی سریع/, path + " needs a recap");
  }
});
