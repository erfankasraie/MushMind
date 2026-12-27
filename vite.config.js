import { copyFileSync, cpSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: "public",
  publicDir: false,
  plugins: [{
    name: "cloudflare-static-headers",
    closeBundle() {
      const headersSource = resolve("public/_headers");
      if (existsSync(headersSource)) {
        copyFileSync(headersSource, resolve("dist/_headers"));
      } else {
        writeFileSync(resolve("dist/_headers"), "/*\\n  Cache-Control: public, max-age=31536000, immutable\\n");
      }
      cpSync(resolve("public/books"), resolve("dist/books"), { recursive: true });
      const bookAssetSource = resolve("public/assets/game-assets/inbox/craftpix-net-809047-free-animated-magic-book-pixel-art-asset-pack/PNG");
      const bookAssetOutput = resolve("dist/book-assets");
      mkdirSync(resolve("dist/book-assets/Animation_packed_version"), { recursive: true });
      for (const file of ["Open_book.png", "Close_book.png"]) {
        copyFileSync(resolve(bookAssetSource, file), resolve(bookAssetOutput, file));
      }
      for (const file of ["Turning_pages_left.png", "Turning_pages_right.png"]) {
        copyFileSync(resolve(bookAssetSource, "Animation_packed_version", file), resolve(bookAssetOutput, "Animation_packed_version", file));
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
