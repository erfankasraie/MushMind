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


## Visual review — animated magic-book package

The primary PNG exports were fetched and visually inspected. This moves the package from a name-only candidate to a **visually confirmed animation source**, with a separate product-design caveat:

- The art is a blue-and-gold fantasy spellbook with a crystal-like cover emblem and the baked-in English words `Magic book`. It is not mushroom-themed and should not be adopted unchanged as the final MushMind book identity.
- The open pages are clean, warm ivory and visually readable as a book surface. This is the most reusable part: keep Persian lesson content as live HTML above the page art.
- The book cover, spine, page stack and turning-page silhouettes have a coherent perspective and matching palette. The asset can provide motion reference/animation mechanics while a MushMind-specific cover treatment is designed.
- The sheet backgrounds render transparent; preserve alpha when optimizing/exporting.

### Confirmed source exports and dimensions

| File | Dimensions | Observed layout / role |
|---|---:|---|
| `PNG/Close_book.png` | 1088×816 | 4×3 grid of book closing/cover poses |
| `PNG/Open_book.png` | 1088×816 | 4×3 grid progressing from closed cover to fully open book |
| `PNG/Turning_pages_left.png` | 1088×1088 | 4×4 grid of leftward page-turn poses |
| `PNG/Turning_pages_right.png` | 1088×1088 | 4×4 grid of rightward page-turn poses |
| `PNG/book_content.png` | 336×448 | Decorative UI symbols, elemental-looking emblems and corner flourishes; not lesson text |
| `PNG/Close_book_boolmarks.png` | 384×144 | Small bookmark/icon animation sheet |
| `PNG/Open_book_bookmarks1.png` | 384×144 | Bookmark/icon animation sheet |
| `PNG/Open_book_bookmarks2.png` | 384×144 | Bookmark/icon animation sheet |

Aseprite source projects exist for close/open, bookmark variants, left/right page turns and page appearance/disappearance. PSD and Tiled exports are also present. The PNG exports are the best starting point for web runtime; inspect the Aseprite timeline/frame durations before choosing playback speed. Do not assume every grid cell is a uniform frame until frame boundaries are checked against the source project.

### Recommendation for MushMind

- **Reuse as a prototype/reference:** open/close motion, left/right page-turn sequence, page stack and blank page surface.
- **Redesign before production:** cover art, emblem, typography, decorative symbols and any visual lock/seal. Replace the crystal/English cover identity with a MushMind mushroom/mycelium identity.
- **Do not use as page content:** `Text1.png`, `Text2.png` or any baked-in text-like artwork. Keep all educational text in Markdown/HTML.
- **Do not directly copy the entire pack into the app:** crop/pack only the selected transparent frames and optimize them after a browser prototype confirms the visual quality and performance.

The included `readme.txt` only identifies a font used in the pack's preview; `License.txt` points to CraftPix's license page. Verify the current license terms before production distribution.

### Additional visual exports checked

- `PNG/Icons.png` is a compact atlas of elemental effects/icons: fire/orange, earth/green (including clover-like motifs), water/ice/blue, plus wind/wave-like effects. Some individual symbols could work as tiny status/achievement accents, but the atlas is strongly elemental and should not become the main MushMind UI icon language without a broader style check.
- `PNG/pages_apper.png` and `PNG/pages_desappear-Sheet.png` contain four blank parchment-page poses each. These may be useful for page reveal transitions, but they are visually plain and should be tested at mobile scale before use.
- `PNG/bookmarks.png` contains small colored bookmark icons. They can inform chapter markers, but their color coding currently reads as elemental categories, not MushMind curriculum topics.

This confirms the strongest value of this package is its book mechanics and page-turn motion, rather than its complete visual identity or generic UI icon set.


## Visual review — RPG book icons and fantasy UI icons

The next two P0 packages were inspected from their PNG exports. This is a representative visual pass across the book series (files 1, 5, 10, 15, 20, 25, 30, 35, 40, 45 and 50 in `PNG/without background/`) plus the main fantasy UI icon atlas (`PNG/Gui_icons2.png`). It is not a pixel-by-pixel approval of every individual icon.

### 50 RPG book icons

- The set contains 50 individually rendered book illustrations, with both `PNG/background/` and `PNG/without background/` variants.
- The covers vary widely: elemental/crystal emblems, leaf and nature motifs, arcane symbols, parchment, open pages, a gear/technology cover, and several saturated magical designs.
- The visual language is glossy, high-contrast, richly shaded fantasy illustration. It is not pixel art and does not visually match the animated-book pack's simpler pixel-art presentation.
- Some concepts are semantically useful for the web learning library: the green leaf/nature book (sample 20), the gear/technology book (sample 45), the open manuscript (sample 35), and restrained parchment/book forms. The set also contains many highly magical/crystal/weapon-like motifs that do not map naturally to MushMind's learning topics.
- The illustrations are large and visually dominant. They should not be used as tiny 16–32 px UI glyphs; they would need to be displayed as larger cover art with consistent crop, scale and framing.
- **Recommendation:** do not adopt the pack as the global book-cover system. Keep a small candidate subset for optional chapter/collection artwork only after a cohesive cover treatment is defined. The three forest/topic identities should remain custom and recognizable, rather than being assigned arbitrary fantasy books. Avoid mixing these glossy illustrations directly into the pixel-art page-turn animation without a deliberate art-direction bridge.

### Basic fantasy 16×16 UI icons

- `PNG/Gui_icons2.png` is a compact atlas of small pixel-art icons. The visible categories include navigation/utility symbols, locks and status marks, tools/weapons, armor, potions, gems, food/resources, and several creature-like or equipment icons.
- The small pixel scale is suitable for dense UI only when rendered at an integer scale (or with pixelated rendering); at native 16×16 it is too small for primary touch controls and should be paired with text labels or larger hit targets.
- Its palette is broad and saturated, with many game-combat and inventory semantics. A substantial portion is irrelevant to a learning web app, and weapon/armor imagery should not become the main navigation language.
- **Potential selective uses:** tiny secondary indicators, resource/collection decoration, locked/unlocked states only where the actual symbol is unambiguous, and occasional achievement accents. Prefer existing accessible text labels for actions and status.
- **Recommendation:** treat this as a source atlas, not a ready-made icon system. Select individual icons only after reviewing the separated exports and checking their meaning at actual mobile size. Do not copy the full atlas or replace semantic HTML controls with image-only icons.

### Cross-pack art-direction decision

The three P0 packs do not share one consistent rendering style: the animated book is pixel-art animation, the 50 RPG books are glossy painted illustrations, and the 16×16 UI atlas is pixel art. For the web reader, keep the animated-book mechanics as the interaction reference, use live HTML for all Persian text, and define one MushMind-specific cover/icon language before selecting any mixed-style artwork. No runtime files have been copied or modified as part of this visual review.


## Visual review — forest objects and tree pack

Inspected the forest-object source atlas and representative transparent PNG exports, plus representative trees from the separate 75-file tree pack. This is a visual suitability review for the **web learning app**, not an approval to use these files in the sandbox game or to copy the full packs into the reader.

### Forest objects (86-file package)

- The package has 40 named object variants, with shadow and no-shadow export folders, plus a source atlas. The visible categories include multiple mushroom clusters, unusual trees, luminous trees, a giant decorated tree, tree idols, tree-like characters, and a living gazebo.
- The mushroom clusters are the most immediately on-brand assets in this audit: the white/red mushroom groups and beige/green mushroom groups reinforce MushMind's identity without requiring new semantics.
- The giant tree and luminous tree are visually strong, but highly detailed and compositionally dense. They can work as occasional chapter/forest header illustrations, not as repeating tiny UI decorations.
- The living gazebo, tree idols, and anthropomorphic tree characters introduce a more specific fantasy-world narrative. They are not necessary for the learning reader and could distract from the educational content.
- **Recommendation:** strongest candidate of the two packs for selected web-app decorative accents. Shortlist mushroom clusters and possibly one restrained luminous-tree motif. Avoid using the mega tree as a persistent background behind text. Prefer `Assets_no_shadow` when the web layout already supplies its own shadow/elevation; retain shadowed variants only where the image sits directly on a flat surface.

### Tree pixel-art pack (75 files)

- The package contains several families: birch, fir, jungle, middle-lane/temperate trees, winter conifers and winter trees, with multiple visual variants per family.
- The trees have clean transparent backgrounds and readable pixel silhouettes. Their style is more conventional environmental pixel art than the ornate forest-object pack, though both are broadly compatible at the pixel-art level.
- Jungle and middle-lane trees have the most distinctive canopy shapes; birch and fir are recognizable but generic. Winter variants are season-specific and do not have a strong role in the current three learning-path identity system.
- **Recommendation:** keep as a secondary source for occasional small scene/section illustrations only. Do not build the book reader's main layout around tree silhouettes, and do not mix numerous tree families into one chapter header. If used, choose one coherent family and scale it consistently with pixelated rendering.

### Implications for the three learning paths

- **Data Grove / بیشه داده‌ها:** green/moss palette, small mushroom groups, organic branching or root motifs. The beige/green mushroom cluster is a better accent than a large tree.
- **Technology Woodland / جنگل فناوری:** use a restrained luminous or structured-tree motif only as a subtle supporting illustration; avoid turning the page into a fantasy inventory or implying that generic gear icons define the topic.
- **Circuit Cavern / غار مدارها:** neither of these two packs provides a convincing cavern/circuit identity. Do not force tree art into this path; source a separate cave/mineral/fungal visual language in a later audit.

These are art-direction mappings, not final approved cover designs. Keep the three path identities legible through a consistent cover template, color accents and custom MushMind symbols.

### Licensing and runtime status

Both package `License.txt` files point only to CraftPix's general file-license page; the repository copy does not include package-specific license terms. Verify the applicable license and attribution requirements before production use. No assets were copied, converted, optimized or added to the web runtime during this audit.


## Visual review — clouds and low-level monster icons

Inspected representative exports from both packs, including multiple cloud color variants and a broad sample of the 32×32 monster icon set. Scope remains the MushMind **web learning app**.

### Clouds (130-file package)

- The package separates white, gray and black cloud families into eight shape groups, with five size/variation exports per shape, plus a small lightning set.
- The white cloud sprites are soft, bright pixel-art forms with strong cyan/blue highlights. They can support a light, airy decorative treatment, but their palette is cooler and more saturated than the warm parchment book pages.
- Gray and black variants are substantially darker and read as storm/weather effects. Lightning is a separate accent, not a suitable default page decoration.
- **Recommendation:** optional, very restrained use on forest/collection landing headers or as a faint outer-page atmosphere. Do not place cloud sprites behind lesson text, inside the page text column, or across the page-turn animation. Avoid motion/parallax in the reading surface until readability and performance are proven. If used, prefer one white-cloud family and keep the page itself calm and high-contrast.

### Low-level monster pixel icons (112-file package)

- The package exports small 32×32 pixel-art creature portraits in transparent and background variants.
- The reviewed sample contains a mix of mushroom-like creatures, insects, slimes, plant creatures, and other fantasy monsters. Importantly, several of the inspected icons (including Icon2–Icon4, Icon7, Icon9, and Icon23) have clear fungal/mushroom visual language; others are generic creatures and should not be assumed to fit MushMind.
- The 32×32 scale is useful for compact badges, small chapter markers or achievement thumbnails when enlarged with nearest-neighbor/pixelated rendering. It is not detailed enough to serve as a large hero illustration without looking visibly upscaled.
- **Recommendation:** this is a stronger thematic match than the generic monster pack name suggests. Shortlist only the mushroom/fungal and perhaps plant-like icons for optional learning achievement accents. Do not use the generic insect/slime/fantasy creatures as substitutes for the established Mushroom Boss characters or their portraits. Keep achievements semantically tied to learning progress, not combat or coin purchasing.
- Prefer transparent exports over baked backgrounds where the UI supplies its own badge frame. Keep the 32×32 source pixels crisp and provide text labels/accessibility names; never rely on the tiny image alone to communicate achievement meaning.

### Combined web-app art direction after this pass

- **Book reader:** parchment page with live HTML/Markdown text, strong contrast and generous line spacing. No cloud, tree or creature texture behind paragraphs.
- **Path/forest headers:** selected mushroom clusters and one restrained tree or cloud accent, with each path using a controlled palette.
- **Achievements:** selected fungal/plant 32×32 portraits inside a consistent MushMind-designed badge frame; the frame, typography and status system remain shared across all achievements.
- **Boss identity:** retain the already-established unique mushroom boss art and names. The low-level icon pack is only a possible secondary icon source, not a replacement boss roster.
- **Circuit Cavern:** cloud and monster packs do not solve the cavern's visual identity; continue to source cave/mineral/crystal/fungal assets separately.

### Licensing and runtime status

Both package `License.txt` files point only to CraftPix's general license page; package-specific terms and attribution requirements are not included in the repository copy. Verify the applicable license before production use. This pass did not copy, convert, optimize or add any assets to the web runtime.
