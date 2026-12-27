# MushMind Godot — Open-Source Reuse Audit

**Audit date:** 2026-12-27  
**Target:** Godot 4.8 Standard / GDScript  
**Scope:** Code and asset reuse candidates for the original MushMind 2D territory sandbox.  
**Decision:** No third-party code or assets are imported by this audit.

## 1. Executive decision

The best direct reference found in this pass is:

- Repository: [Souvlaki42/2d-sandbox](https://github.com/Souvlaki42/2d-sandbox)
- Reviewed revision: `13da8eead5ae593bc20460c9e2ffd6bc02651327`
- Engine declared by its project: Godot 4.7+
- Language: GDScript
- Repository license file: Unlicense (public-domain dedication)

**Recommendation: conditional code-only reuse candidate; do not copy the full project.**

Its terrain generation, biome resources, tile definitions and interaction-range checks are useful design references and potentially reusable code. However, the current project is a whole-world prototype rather than a chunked, server-authoritative game. It does not provide an inventory system: the tile-drop pickup script frees the drop and leaves an inventory TODO. Its README references external Kenney and Pixel Boy asset packs, but the repository does not provide a per-asset provenance/license manifest. Therefore, no art, audio, icons, imported textures or other assets are approved for reuse from this repository.

The safest path is to port selected algorithms into MushMind's existing architecture after a file-level review, not merge or vendor the upstream project wholesale.

## 2. Candidate review

### 2.1 Souvlaki42/2d-sandbox

| Area | Finding | Decision |
|---|---|---|
| Code license | Repository contains an Unlicense dedication | Potentially reusable code; preserve audit trail and license copy |
| Engine | README says Godot 4.7+; project feature metadata says 4.7 | Likely close to Godot 4.8, but must be imported and tested before port |
| Language | GDScript | Good fit |
| Terrain | Perlin/FastNoiseLite-based terrain, caves, ore and biome resources | Useful algorithm reference |
| Tiles | Uses TileMapLayer and TileSet resources | Relevant to current Godot version |
| Mining | Removes a tile, updates pathfinding obstacle state and spawns a tile drop | Useful prototype reference, not production-ready |
| Inventory | Pickup currently destroys the drop; inventory is explicitly TODO | Not reusable as a complete system |
| World persistence | No durable server sync or chunk revision protocol in reviewed scripts | Must be designed independently |
| World streaming | Generates a full rectangular world in a nested loop | Not appropriate as-is for large/mobile worlds |
| Art/audio | README names external asset packs; no per-file asset license/provenance inventory found | Do not import assets |
| Automated tests | No test suite or CI evidence was identified in the reviewed tree | Must create MushMind-owned tests |

### 2.2 Specific implementation observations

Reviewed files at the pinned revision:

- `scripts/terrain/terrain.gd`
- `scripts/terrain/tile.gd`
- `scripts/terrain/tile_drop.gd`
- `scripts/terrain/atlas.gd`
- `scripts/terrain/biome.gd`
- `scripts/terrain/ore.gd`
- `scripts/noise.gd`
- `scripts/player/player.gd`
- `scenes/world.tscn`
- `project.godot`

Useful ideas:
- Static block and biome definitions are Godot Resources.
- TileMapLayer is used for foreground, middle-ground and background.
- FastNoiseLite is wrapped to provide a normalized noise helper.
- The player uses AStarGrid2D for a basic reachability/path check.
- Terrain generation and tile placement are conceptually separate operations.

Reasons not to transplant it unchanged:
1. Terrain generation loops across the entire `world_size × world_size` grid at startup. This is not chunk streaming and is a poor fit for a large shared world or modest Android hardware.
2. The world model stores a single `WorldTile` entry per coordinate while multiple TileMapLayers are used. MushMind should explicitly model independent foreground/background layers and per-cell state rather than inheriting this data structure.
3. Tile drops currently disappear on pickup; the inventory connection is unfinished.
4. The project uses `randomize()` and seeded global RNG for generation. MushMind should use explicit, versioned deterministic seeds and independent RNG streams so decoration changes do not silently alter terrain or saved chunk identity.
5. The reviewed generation script contains tightly coupled terrain generation, rendering, collision/pathfinding updates and entity spawning. MushMind should split pure generation data from scene presentation and persistence.
6. The player script reads input, performs interaction and mutates the world directly. MushMind should route actions through a local intent layer and then server validation for durable edits.
7. The upstream task notes mention serious memory concerns with large worlds. This reinforces that its full-world approach must not be used as the basis for MushMind's scale strategy.

### 2.3 License boundary

The repository's root `LICENSE` contains the Unlicense public-domain dedication for the software. That does not establish that every bundled or referenced art/audio file is owned by the code author or covered by that dedication. The README itself points to separate Kenney and Pixel Boy packs.

Before any actual code port:
- pin the exact upstream revision in this audit;
- retain the Unlicense text in the third-party notices/archive;
- record each adapted file and its MushMind destination;
- review any embedded code comments, attribution headers and dependencies;
- do not copy asset folders or imported resources without independent asset-license verification;
- prefer rewriting small algorithms where that gives cleaner provenance and architecture.

This is an engineering provenance review, not a legal opinion.

## 3. Other candidate classes considered

| Candidate type | Relevance | Decision |
|---|---|---|
| Full Terraria decompilations | Proprietary game code and content | Prohibited from MushMind codebase; clean-room implementation only |
| Generic Godot 2D platformer starter kits | Useful for controller feel, jump buffering, camera and tests | Consider only if code license and art/audio licenses are independently verified |
| General Godot sandbox projects under AGPL | Potentially strong systems, but network copyleft and often different 3D/physics model | Not selected for this phase; obtain legal review before considering |
| Godot official examples/docs | API and architecture guidance | Preferred reference for engine behavior; follow the documentation's license/attribution requirements |

No external project is approved as a drop-in framework.

## 4. What MushMind should reuse conceptually

The following patterns can be independently implemented in MushMind:

1. **Biome resources:** stable biome ID, surface profile, underground profile, prop table and generation parameters.
2. **Block definitions:** stable block ID, layer, solidity, hardness, required tool, drop table and placement tags.
3. **Noise utilities:** deterministic seeded terrain fields using FastNoiseLite.
4. **Tile interaction:** coordinate conversion, reach checks, target highlighting and clear mining feedback.
5. **Tile layers:** separate terrain, background wall, decoration and entity presentation layers.

The implementation must be MushMind-native and must not inherit upstream assumptions about player authority, world dimensions, inventory or persistence.

## 5. MushMind implementation decisions

### 5.1 Chunk-first terrain

- Start with a small finite personal territory.
- Use a logical chunk size as a benchmark, not a hard product promise.
- Generate base terrain from `world_seed + generator_version + chunk_coordinate`.
- Use independent deterministic RNG streams for terrain, ore, vegetation and decorative props.
- Store sparse edits and meaningful entities, not every unchanged tile.
- Keep separate cell layers in the data model.
- Rebuild only the affected TileMapLayer/collision region after an edit.
- Do not instantiate a Node for each ordinary tile.

### 5.2 Block and item identity

- Use stable string IDs, not atlas coordinates, as gameplay identity.
- Atlas coordinates are client presentation metadata.
- Keep block definitions and item definitions separate even when mining a block drops an item with a similar appearance.
- Server allowlists determine which block/item IDs are valid.
- Never let client-generated drops directly grant durable inventory.

### 5.3 Mining and placement

The Godot client sends an intent with operation ID, chunk coordinate, cell coordinate, tool ID and expected revision. The Worker validates ownership, reach, tool requirements, bounds, cooldown and inventory. The server returns the canonical edit and inventory delta. Duplicate operation IDs must not duplicate rewards.

### 5.4 Art direction

Do not reuse the candidate's external art packs. Create MushMind-owned pixel art with a consistent tile scale, palette, character silhouette, animation frame grid and biome identity. Any future purchased or open asset pack needs a separate asset-license record.

## 6. Phase 0 exit checklist

- [x] Inspect the existing MushMind Godot 4.8 scaffold.
- [x] Inspect one directly relevant Godot sandbox project at a pinned revision.
- [x] Read its root license and README asset references.
- [x] Review terrain, tile, biome, noise, drop and player scripts.
- [x] Identify code patterns worth reimplementing.
- [x] Identify architecture and performance reasons not to transplant the full project.
- [x] Record that no third-party code/assets were imported.
- [ ] Import the candidate into a disposable local folder using Godot 4.8 and run headless/editor validation (optional verification only; not a dependency decision).
- [ ] If adapting code, create file-level provenance notes and third-party notices before the first copied line.

## 7. Next implementation slice

Proceed with MushMind-owned code in the existing Godot project:

1. Replace the code-drawn static ground with a small TileMapLayer-based finite test territory.
2. Introduce stable BlockDefinition resources and a separate world-cell data model.
3. Add a local-only mining interaction with a highlighted target and range validation.
4. Add local-only pickup collection into a minimal hotbar/inventory model.
5. Add local-only placement using selected inventory items.
6. Add tests for coordinate conversion, bounds, layer separation, block allowlist and inventory deltas.
7. Keep server sync behind an interface until the territory Worker routes and backend PR are reviewed and merged.

This slice is deliberately local-only. It must not mint production XP, Coins, Spores, ownership or durable rewards.
