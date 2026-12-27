# MushMind Web App Asset Audit

> Scope: the MushMind web application (learning reader, forest/topic navigation, profile, achievements, quests and UI). This audit does **not** select assets for the separate 2D sandbox game.

## Snapshot

- Audited repository commit: `2ccfbf70cc1cb7270bb8938ed7c9cbf7b2b07666` (`lots of game assets`).
- Source archive: `public/assets/game-assets/inbox/`.
- 18 CraftPix packages, approximately 6,300 files including source projects, exports, license/coupon files and macOS metadata.
- Original inbox is an archive: do not delete, rename, or move files from it during selection.
- This pass is a structural/file-name audit. Individual sprites have **not** yet received visual approval; final selection requires contact sheets and browser inspection.

## Existing web-app integration

The web app is currently a vanilla JavaScript frontend (`public/main.js`, `public/styles.css`), not a React component tree. The learning path already has a page-based reader:

- `renderForestPath()` builds each chapter card and a `.learning-book` / `.learning-book-page` reader.
- Markdown is fetched from each chapter's `lesson_url`, split into pages, and users navigate with previous/next controls.
- The chapter is marked as read only after all pages have been visited.
- Locked chapters explain that they unlock after the preceding boss stage.

Therefore, the strongest use of the animated-book pack is as the **visual shell and interaction layer** around real HTML-rendered Markdown. Do not bake lesson copy into spritesheets: Persian text must remain selectable, accessible, responsive and searchable.

## Package triage

Priority below reflects likely web-app utility from package contents and names, not a visual quality verdict.

| Package | Files | Web-app use | Triage |
|---|---:|---|---|
| `craftpix-net-809047-free-animated-magic-book-pixel-art-asset-pack` | 211 | Book closed/open states, page turns, bookmarks, reader decoration | **P0 — inspect first** |
| `craftpix-net-715454-free-50-rpg-book-icons` | 103 | Book covers, topic/chapter cards, book collection | **P0 — inspect first** |
| `craftpix-net-994534-free-basic-pixel-art-fantasy-icons-16x16-for-ui` | 532 | Navigation, controls, status, inventory-like UI and small decorative icons | **P0 — inspect first** |
| `craftpix-net-505052-free-forest-objects-top-down-pixel-art` | 86 | Mushroom/forest decoration, topic cards, empty states | **P1** |
| `craftpix-net-168228-free-tree-pixel-art-asset-pack` | 75 | Forest/topic identity and background decoration | **P1** |
| `craftpix-net-801184-free-clouds-pixel-art-asset-pack` | 130 | Sky/ambient backgrounds and decorative layers | **P1** |
| `craftpix-net-459799-free-low-level-monsters-pixel-icons-32x32` | 112 | Small challenge/creature badges; inspect transparent exports | **P1 — selective** |
| `craftpix-net-160005-free-ruined-temple-top-down-location-pixel-art` | 807 | Topic/quest illustrations, location cards, decorative scenes | **P2 — selective** |
| `craftpix-net-189780-free-top-down-pixel-art-guild-hall-asset-pack` | 534 | Social/community or hub illustrations, NPC portraits | **P2 — selective** |
| `craftpix-net-266622-free-top-down-pixel-art-cave-objects` | 107 | Cave/technology topic illustrations and cards | **P2 — selective** |
| `craftpix-net-218281-free-pixel-art-dungeon-objects-asset-pack` | 55 | Challenge and quest decorations | **P2 — selective** |
| `craftpix-net-639143-free-rocky-area-objects-pixel-art` | 86 | Background and environment decoration | **P2 — selective** |
| `craftpix-net-712113-free-world-tree-roots-2d-platformer-tileset` | 321 | World-tree themed backgrounds or decorative section dividers | **P2 — selective** |
| `craftpix-net-159039-free-pirate-stuff-pixel-art-icons` | 101 | A few generic treasure/map icons may be reusable | **P3 — only if visually compatible** |
| `craftpix-net-419402-free-base-4-direction-female-character-pixel-art` | 483 | Optional avatar/NPC portrait only; likely not a general UI set | **P3 — optional** |
| `craftpix-net-208004-free-vampire-4-direction-pixel-character-sprite-pack` | 627 | Optional themed NPC/character portrait, not default MushMind identity | **P3 — optional** |
| `craftpix-net-363992-free-top-down-orc-game-character-pixel-art` | 972 | Optional themed NPC/character portrait, not default MushMind identity | **P3 — optional** |
| `craftpix-net-695666-free-undead-tileset-top-down-pixel-art` | 275 | Dark/undead-themed illustrations only if a future web section needs them | **P3 — optional** |

## Animated magic-book pack: files to inspect first

The archive contains editable Aseprite sources and PNG exports. Useful named exports include:

- `PNG/Close_book.png`
- `PNG/Close_book_boolmarks.png`
- `PNG/Open_book.png`
- `PNG/Open_book_bookmarks1.png`
- `PNG/Open_book_bookmarks2.png`
- `PNG/Turning_pages_left.png`
- `PNG/Turning_pages_right.png`
- `PNG/pages_apper.png`
- `PNG/pages_desappear-Sheet.png`
- `PNG/book_content.png`
- `PNG/Animation_packed_version/Close_book_boolmarks.png`
- `PNG/Animation_packed_version/Open_book_bookmarks1.png`
- `PNG/Animation_packed_version/Open_book_bookmarks2.png`
- `PNG/Animation_packed_version/Turning_pages_left.png`
- `PNG/Animation_packed_version/Turning_pages_right.png`

Editable animations are also present under `ASEPRITE/` for close/open, both page-turn directions, bookmark variants, and page appearance/disappearance. Prefer the PNG exports for browser runtime; retain Aseprite/PSD/Tiled source files in the inbox archive.

### Reader implementation guidance

1. Keep the chapter Markdown as the source of truth; never render text into a bitmap.
2. Place the book artwork behind/around the existing HTML page content.
3. Use page-turn sprite frames only for the transition; keep the actual page text in the DOM.
4. Respect the server's chapter unlock state. The final-page seal/lock is a presentation of the existing locked state, never a client-side source of truth.
5. Provide reduced-motion behavior and a non-animated fallback. Keep touch targets usable on mobile.
6. Do not ship PSD/Aseprite/Tiled project files to the public runtime. Copy only optimized, approved PNG/WebP exports into a curated runtime directory after review.

## Proposed curated runtime layout (not created in this audit)

```text
public/assets/web/
  book/
    closed.*
    open.*
    page-turn-left.*
    page-turn-right.*
    bookmark.*
    seal-locked.*
    seal-unlocked.*
  icons/
    navigation/
    topics/
    achievements/
  forests/
    database/
    technology/
    computer/
  characters/
    guide/
    bosses/
```

The exact filenames/extensions and which assets are copied here must be decided after visual review. Avoid duplicating large sprite sheets when a single packed sheet plus frame metadata is sufficient.

## Cleanup observations

- Several packages include `__MACOSX/`, `.DS_Store`, `._*`, coupon PDFs/PNGs, PSD/Aseprite source files, Tiled maps and other authoring artifacts. These are useful in the archive but should not be copied into the browser runtime.
- The `public/assets/bosses/README.md` currently describes the nine boss PNGs as mushroom bosses, but the filenames include dragon/serpent/spider/knight/ghost/titan concepts. Review the actual images and the README together before wiring them into the web app. Do not infer the image contents from filenames alone.
- Keep the existing boss image filenames stable until their visual contents and usage are confirmed.

## Next review batch

1. Build contact sheets for P0/P1 PNG exports (book, book icons, UI icons, forest objects, trees, clouds, monster icons).
2. Inspect dimensions, transparency, sprite-sheet frame layout and duplicate variants.
3. Select a cohesive palette/style subset and create a manifest mapping each selected file to its web-app role.
4. Only then copy optimized runtime assets and wire the book shell/visuals into the existing reader.
5. Verify the reader on mobile, including page-turn interaction, reduced motion, locked chapters and selectable Persian text.

## Licensing

Each package's included `License.txt` points to CraftPix's license page. Re-check the current terms for each selected package before production use. Do not expose source archives or provide raw-asset download/export functionality to end users.
