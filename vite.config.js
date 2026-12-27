import { copyFileSync, cpSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: "public",
  publicDir: false,
  plugins: [{
    name: "cloudflare-static-headers",
    closeBundle() {
      copyFileSync(resolve("public/_headers"), resolve("dist/_headers"));
      cpSync(resolve("public/books"), resolve("dist/books"), { recursive: true });
      cpSync(
        resolve("public/assets/game-assets/inbox/craftpix-net-809047-free-animated-magic-book-pixel-art-asset-pack/PNG"),
        resolve("dist/assets/game-assets/inbox/craftpix-net-809047-free-animated-magic-book-pixel-art-asset-pack/PNG"),
        { recursive: true }
      );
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
