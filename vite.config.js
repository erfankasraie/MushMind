import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: "public",
  publicDir: false,
  plugins: [{
    name: "cloudflare-static-headers",
    closeBundle() {
      const dist = resolve("dist");
      mkdirSync(dist, { recursive: true });
      writeFileSync(resolve(dist, "_headers"), "/*\n  Cache-Control: public, max-age=31536000, immutable\n");
      cpSync(resolve("public/books"), resolve(dist, "books"), { recursive: true });
      const npcSpriteSource = resolve("public/npc-sprites");
      const npcSpriteOutput = resolve(dist, "npc-sprites");
      mkdirSync(npcSpriteOutput, { recursive: true });
      const npcSpriteFiles = readdirSync(npcSpriteSource).filter((file) => file.endsWith(".png.b64"));
      if (npcSpriteFiles.length !== 24) {
        throw new Error(`Expected 24 NPC sprite source files, found ${npcSpriteFiles.length}`);
      }
      for (const file of npcSpriteFiles) {
        const encoded = readFileSync(resolve(npcSpriteSource, file), "utf8").trim();
        const png = Buffer.from(encoded, "base64");
        if (png.length < 24 || png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
          throw new Error("Invalid NPC PNG sprite source: " + file);
        }
        writeFileSync(resolve(npcSpriteOutput, file.slice(0, -4)), png);
      }
      const bookAssetSource = resolve("public/assets/game-assets/inbox/craftpix-net-809047-free-animated-magic-book-pixel-art-asset-pack/PNG");
      const bookAssetOutput = resolve(dist, "book-assets");
      const animationOutput = resolve(bookAssetOutput, "Animation_packed_version");
      mkdirSync(animationOutput, { recursive: true });
      for (const file of ["Open_book.png", "Close_book.png"]) {
        copyFileSync(resolve(bookAssetSource, file), resolve(bookAssetOutput, file));
      }
      for (const file of ["Turning_pages_left.png", "Turning_pages_right.png"]) {
        copyFileSync(resolve(bookAssetSource, "Animation_packed_version", file), resolve(animationOutput, file));
      }
      for (const file of ["Open_book.png", "Close_book.png", "Animation_packed_version/Turning_pages_left.png", "Animation_packed_version/Turning_pages_right.png"]) {
        const output = resolve(bookAssetOutput, file);
        if (!existsSync(output) || statSync(output).size === 0) {
          throw new Error("Missing required published book sprite: " + output);
        }
      }
    }
  }],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    assetsDir: "assets",
    cssCodeSplit: false,
    sourcemap: false,
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]"
      }
    }
  }
});
