import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const indexHtml = readFileSync(resolve(root, "public/index.html"), "utf8");
const spriteDir = resolve(root, "public/npc-sprites");

test("home page does not embed NPC sprite sheets as Base64", () => {
  assert.doesNotMatch(indexHtml, /id="page-npc-sprites"/);
  assert.doesNotMatch(indexHtml, /data:image\/png;base64,/);
});

test("all NPC sprite source files are valid PNG payloads", () => {
  const files = readdirSync(spriteDir).filter((file) => file.endsWith(".png.b64"));
  assert.equal(files.length, 24);
  for (const file of files) {
    const png = Buffer.from(readFileSync(resolve(spriteDir, file), "utf8").trim(), "base64");
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", file);
  }
});

test("frontend build emits external NPC PNGs into Worker static assets", () => {
  const viteConfig = readFileSync(resolve(root, "vite.config.js"), "utf8");
  assert.match(viteConfig, /npcSpriteOutput/);
  assert.match(viteConfig, /Buffer\.from\(encoded, "base64"\)/);
  assert.match(viteConfig, /writeFileSync\(resolve\(npcSpriteOutput/);
});