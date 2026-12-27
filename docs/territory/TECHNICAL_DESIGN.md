# MushMind Territory — Technical Design

## Current baseline audit
- Frontend: Vite static build rooted at public/; browser code is vanilla ES modules.
- Backend: Cloudflare Worker in src/index.js; authenticated player routes use Telegram initData/OIDC.
- Persistence: existing Cloudflare D1 binding DB, database mushdb.
- Existing progression: players, XP/coins, exploration, collectibles, achievements and quiz sessions.
- GET /api/world returns the current exploration region, nodes, discovery state and collection. It is not a tile-world API.
- Existing rewards use idempotent reward transactions. Sandbox actions must not bypass that system.
- Current territory view is a map-like presentation; there is no continuous simulation, tile collision, building, inventory or chunk persistence.

## Decisions
1. Build the first playable slice as a separate territory route/module. Do not replace current navigation or quiz loop during prototyping.
2. Use lightweight Canvas 2D first. Avoid a game-engine dependency until device profiling proves it necessary.
3. Use a side-view 2D tile world, 24 logical pixels per tile in the prototype, crisp pixel rendering and a camera following the player.
4. Keep simulation, rendering, input and persistence separate so an engine migration remains possible.
5. The first prototype is session-local and disposable. It must not pretend to save player progress or award real XP, Coins, Spores or items.
6. Production persistence must be server-authoritative. The browser sends intent, never authoritative inventory or reward totals.
7. Do not run migrations against production D1 during the prototype phase.

## Proposed production domain model (not migrated)
- territories: one record per player, world seed, world format version, spawn point, revision and timestamps.
- territory_chunks: compact chunk payloads keyed by territory and chunk coordinates, with revision and updated timestamp.
- territory_entities: placed structures, containers and interactable entities, with stable IDs and typed payloads.
- player_inventory: item quantities and equipment, with server-validated mutations.
- territory_chest_instances: chest instance, chest definition, state and unlock attempt metadata.
- knowledge_chest_attempts: server-issued challenge session, question IDs, answers and completion state.
- All ownership and reward writes must be transactional/idempotent. Exact schema follows after inventory/reward model audit.

## Chunk and world format
- Start with finite starter plots and deterministic seed generation; do not promise an infinite world in MVP.
- Candidate chunk size: 32×32 tiles. Benchmark serialization and D1 write size before fixing it.
- Store player edits/deltas against deterministic base terrain where possible.
- Include world_format_version and compatibility handling for generated terrain.
- Bound request payload sizes, edit counts and coordinates. Reject out-of-bounds and impossible edits.
- Batch edits and use optimistic revision checks to prevent stale writes overwriting newer edits.

## Security and integrity
- Authenticate using the existing Telegram auth path.
- Verify mining/building reach, tool requirements, block definitions, ownership and inventory server-side.
- Never accept client-supplied rewards, rarity, item prices or correct answers.
- Chest question selection and answer validation remain on the Worker.
- Chest rewards must use the existing idempotent reward transaction pattern or a carefully reviewed extension.
- Visiting another player's territory is read-only by default; edit permissions are a later feature.

## Rendering and Telegram integration
- Canvas scales to viewport and device pixel ratio while preserving pixel edges.
- Touch controls are first-class; keyboard controls are for desktop development only.
- Respect Telegram safe areas, BackButton and haptics without blocking gameplay.
- Pause simulation on page visibility loss and when the Mini App is inactive.
- Reduced-motion and low-power modes must remain usable.

## Prototype acceptance
- Separate route loads without affecting existing pages.
- Player can move, jump, collide with terrain, mine and place a basic block.
- Camera follows player; rendering remains crisp on mobile and desktop.
- Touch and keyboard controls both work.
- Prototype clearly states edits are temporary and no account data or rewards are saved.
- No production D1 migration or reward write occurs.


## Backend slice (implemented in branch; migration not applied remotely)
- Additive migration `0010_territory_persistence.sql` introduces player-owned territories, revisioned chunk deltas, inventory, chest definitions/instances and server-validated chest attempts.
- Authenticated API:
  - `GET /api/territory`: initializes/returns the player's starter territory, persisted chunks, inventory and chest instances.
  - `PUT /api/territory/chunks/:chunkX/:chunkY`: accepts up to 64 bounded tile edits with optimistic revision checking. Chunk coordinates are bounded to -16..16 and tiles to 32×32.
  - `POST /api/territory/chests/:chestId/open`: issues a server-selected question matching the chest tier; correct answers are never sent to the client.
  - `POST /api/territory/chests/:chestId/answer`: validates the selected option against the stored question and grants the chest reward once.
- Chest rewards update inventory and player XP/coins in a D1 batch, with a unique reward idempotency key and a one-time chest state transition.
- The initial starter territory contains three tiered knowledge chests and starter material quantities. Chest question availability depends on active questions existing for the matching difficulty.
- This is the first persistence slice, not yet a full Terraria simulation: player movement/position authority, mining tool rules, inventory-cost validation for placed blocks, chunk generation and multiplayer permissions remain follow-up work.
- CI validates the migration locally; production D1 migration and Worker deployment are separate release steps and have not been performed by this branch.
