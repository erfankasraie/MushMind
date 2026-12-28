# MushMind Web Game — Art Direction & Integration Plan

## Product direction

MushMind's web app is the playable browser-facing game client for Mushroomia. It should stop reading as a conventional dashboard/site with game-themed decoration and instead feel like a cohesive 2D pixel-art adventure hub. Existing routes, learning progression, authentication, API contracts, and player data remain authoritative; this initiative changes presentation and interaction framing without replacing those systems.

## Existing asset inventory (repository audit)

All packs below are already checked into `public/assets/game-assets/inbox/`. Preserve their source folders and license files; create optimized, curated runtime derivatives only when needed.

| Existing pack | Current contents observed | Best Web Game use |
|---|---|---|
| `159039-free-pirate-stuff-pixel-art-icons` | RPG/pirate item icons | Treasure, rewards, inventory accents where theme-compatible |
| `160005-free-ruined-temple-top-down-location-pixel-art` | Top-down ruins, characters, environment and Aseprite sources | Ancient ruins / late-game exploration destination |
| `168228-free-tree-pixel-art-asset-pack` | Tree sprites | Forest silhouettes, foreground/background layers |
| `189780-free-top-down-pixel-art-guild-hall-asset-pack` | Guild hall, citizens, top-down building and character animation sources | Player hub, guild/social area, NPC population |
| `208004-free-vampire-4-direction-pixel-character-sprite-pack` | Four-direction vampire animations | Existing vampire NPC family and future hostile/neutral encounters |
| `218281-free-pixel-art-dungeon-objects-asset-pack` | Dungeon props and traps | Challenge rooms, boss arenas, puzzle environments |
| `266622-free-top-down-pixel-art-cave-objects` | Cave props | Cave/Computer world and underground exploration |
| `363992-free-top-down-orc-game-character-pixel-art` | Four-direction Orc animations | Existing Orc NPC family and world inhabitants |
| `419402-free-base-4-direction-female-character-pixel-art` | Four-direction player character animations | Player avatar/character customization after sheet and license review |
| `459799-free-low-level-monsters-pixel-icons-32x32` | Monster icons | Enemy encyclopedia, encounter previews, collection |
| `505052-free-forest-objects-top-down-pixel-art` | Mushroom and forest props | Signature Mushroomia ground dressing, harvestables, forest scenes |
| `639143-free-rocky-area-objects-pixel-art` | Rocks, mushrooms and rocky-area props | Mining, cave entrances, rocky biome |
| `695666-free-undead-tileset-top-down-pixel-art` | Undead tiles and animation sheets | Haunted/undead biome and enemy spaces |
| `712113-free-world-tree-roots-2d-platformer-tileset` | Large world-tree roots, platformer tiles and layered backgrounds | Special 2D platform/cave set pieces; not the default top-down map |
| `715454-free-50-rpg-book-icons` | RPG book icons | Learning library, book selection and collectible codex |
| `801184-free-clouds-pixel-art-asset-pack` | Pixel cloud layers | Parallax sky and atmospheric depth |
| `809047-free-animated-magic-book-pixel-art-asset-pack` | Closed/open/turning-page book animation sources | Existing magical book reader; preserve current working reader flow |
| `994534-free-basic-pixel-art-fantasy-icons-16x16-for-ui` | Fantasy UI icons | Compact inventory, currency, equipment and status UI |

## Page-by-page art direction

### Home — Mushroomia hub
- Keep the existing landing artwork as the recognizable establishing shot.
- Add a small number of layered environmental props (trees, mushrooms, clouds) and NPC activity so the scene reads as a place, not a hero banner.
- Turn the main actions into diegetic destinations (world map, quests board, collection/codex, personal territory).
- Avoid putting decorative art behind text or controls where it harms readability.

### World selection — explorable biomes
- Replace the current stack of generic feature sections with a world-map presentation: connected destinations, biome-specific scene dressing, locked/discovered states and clear entry actions.
- Use forest props for Mushroomia/data forest, cave props for Computer/Circuit cave, and ruins/dungeon assets for later destinations.
- Existing category IDs and progression unlock logic must remain unchanged.

### Learning forest and stages — adventure route
- Present books/chapters as locations or structures along a path.
- Represent sequential stages as nodes with completed/current/locked states; preserve the existing sequential progression and boss every tenth stage.
- Boss encounters should use the existing boss art and arena framing; do not invent or alter question/result rules.
- Keep Markdown book content and the current magic-book reader source of truth intact.

### Quests — notice board
- Give daily quests a board/mission-log identity with compact reward icons and readable progress.
- Preserve claim actions, server state, daily reset logic and existing API calls.

### Collection / exploration — field journal
- Use mushroom/forest/rock props to frame discovered places and collection entries.
- Make the map feel like a small explorable region with landmarks and discovery markers, not a generic card grid.
- Preserve discovery and collection data flows.

### Territory — playable sandbox
- This is already the most game-like page and should remain the visual benchmark.
- Reuse the top-down props and NPC assets where compatible; keep the existing canvas gameplay, controls, resource counts and save behavior.
- Do not mix the 2D platformer world-tree tileset into the default top-down scene.

### Profile — adventurer sheet
- Reframe stats, achievements and identity as a character/adventurer sheet.
- Use icon assets consistently; keep privacy and profile data behavior unchanged.

### Quiz / boss modal
- Treat the modal as a challenge encounter rather than a generic form.
- Preserve timer, question count, answer feedback, progression, boss unlock and result handling.
- Use boss imagery and restrained arena framing; maintain accessibility and mobile readability.

## Visual and technical rules

1. **One coherent pixel-art language:** consistent pixel scaling, crisp edges, restrained palette, and shared environmental lighting.
2. **Scene first, UI second:** backgrounds, props, landmarks and characters create the world; UI sits legibly above them.
3. **No asset dumping:** do not load entire source packs at runtime. Select only required files, optimize dimensions/formats, and create a manifest for curated assets.
4. **No broken asset paths:** every referenced runtime asset must exist in the build output and pass a URL smoke test.
5. **No regressions:** preserve NPC movement/placement, RTL layout, responsive behavior, Telegram safe areas, book page-turn behavior, auth, APIs, D1 progression and territory controls.
6. **Respect licenses:** review each pack's included license before distributing or modifying assets; retain attribution/notice requirements where applicable.
7. **Performance:** lazy-load non-critical scenes, use responsive image sizing, avoid large uncompressed sprite sheets on first paint, and honor reduced-motion preferences.

## Delivery sequence

### Stage A — Inventory and runtime manifest
- Audit actual PNG/WebP dimensions, sprite sheets, animation frame layouts and license files.
- Select a small curated set for the first pass.
- Build a central asset manifest and verify that Vite/Cloudflare serves every selected asset.

### Stage B — Shared game shell
- Establish shared scene layers, pixel-art rendering rules, HUD treatment, navigation transitions and mobile safe-area behavior.
- Keep page-specific NPC hosts and their current movement logic intact.

### Stage C — First playable-feeling pass
- Home hub + world map + learning route receive the first integrated art treatment.
- Use real environmental sprites and landmarks, not emoji substitutes where suitable assets exist.

### Stage D — Remaining pages
- Quests board, collection journal, adventurer profile, and quiz/boss encounter.
- Territory gets only compatible polish; preserve its gameplay implementation.

### Stage E — Verification
- Build and run all existing tests.
- Add asset-manifest integrity checks and route-level smoke tests.
- Verify desktop and mobile layouts, RTL, NPC visibility/layering, book flow, auth, and core progression.
- Deploy only after the deploy pipeline is confirmed and the new asset URLs pass live smoke tests.

## First implementation boundary

The first code change should be a shared asset manifest and reusable scene-layer primitives, followed by Home and World. Do not do a broad HTML/CSS rewrite before the selected sprites, layer order, dimensions and paths have been verified.
