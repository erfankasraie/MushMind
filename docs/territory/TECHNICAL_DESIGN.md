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


## Spherical world navigation and Hybrid camera control

### Architectural decision
The persistent world coordinate system is spherical, while the first-person-facing play presentation remains a lightweight 2D scene. Do not introduce a full 3D character controller or require a 3D engine for this feature.

### Separate state domains
- **Player/world state:** stable spherical cell identifier (or equivalent hierarchical cell ID), local surface position, geographic heading and discovery state. This is authoritative gameplay state.
- **Camera/view state:** yaw/longitude offset, pitch/latitude offset where supported, zoom and projection parameters. This is presentation state and must not mutate player location.
- Persist durable player location and discovery on the server. Camera preferences may be kept client-side (and optionally synchronized as a preference); never treat camera orientation as proof of exploration.

### Hybrid input contract
1. Horizontal drag in a dedicated camera gesture region changes camera yaw/view orientation around the player's current world position.
2. Dragging the camera never changes the player's spherical cell, coordinates, travel history or discovery records.
3. The 2D character remains the controllable avatar. When movement input begins, the movement vector is transformed through the current camera orientation into a world-surface direction/tangent vector.
4. The movement simulation advances the player along the sphere and updates geographic heading/location through the authoritative movement/travel rules. Camera rotation alone does not.
5. Character movement, jump/action and camera drag use distinct touch hit regions or explicit gesture arbitration. Provide accessible on-screen rotate controls as a fallback.
6. Clamp/normalize camera parameters, damp abrupt rotation, and avoid discontinuities at longitude wrap and near projection singularities/poles. Projection changes must preserve stable world-cell identity.

### Rendering pipeline
- Keep the renderer 2D (Canvas 2D initially) and project a local neighborhood of spherical cells into the current camera view.
- Use a stable spherical cell hierarchy (for example, an icosphere-derived or other hierarchical tessellation) as the geographic identity layer; do not use screen x/y or camera yaw as persistent world coordinates.
- Generate terrain from deterministic seed + world format version. Load only nearby/visible cells and persist player edits as bounded chunk/cell deltas.
- Camera movement may reveal the shape/appearance of adjacent already-known terrain, but must not silently mark it as discovered. Discovery is a server-validated gameplay event (visit, scan or explicit exploration action).
- Maintain a separate discovery/fog-of-war layer keyed by player and stable cell ID. The client receives only the visibility/detail level authorized for that player.

### Suggested client state
```ts
type PlayerWorldState = {
  cellId: string;
  localPosition: { u: number; v: number };
  heading: number;
};

type CameraState = {
  yaw: number;
  pitch: number;
  zoom: number;
  projection: "local-tangent-2d";
};

type InputMode = "hybrid";
```

The exact coordinate encoding and cell hierarchy remain implementation choices to benchmark; the invariants above are mandatory.

### API and persistence implications
- World/location APIs read and write stable spherical cell IDs and validated surface movement, never screen coordinates.
- Discovery records are keyed by (player_id, cell_id) with discovery level and timestamp; queries are scoped to the authenticated player unless an explicit share permission exists.
- Camera orientation is not a trusted API input for movement, rewards, ownership or discovery.
- Map responses should be visibility-filtered server-side and bounded to the requested viewport/region.
- The previous flat side-view territory prototype remains a UI/physics experiment only. Its chunk coordinates must not be adopted as the canonical coordinate system for the shared spherical planet. Personal building plots can be represented as local surfaces/instances anchored to stable world cells.

### Testable acceptance criteria
- Horizontal camera drag changes the rendered view but leaves player cell/location and discovery records unchanged.
- Starting movement after rotating the camera moves the 2D character in the direction represented by the new view.
- Crossing a spherical cell boundary updates stable location without changing identity due to camera rotation or projection.
- Longitude wrap and high-latitude/pole-adjacent movement do not cause jumps or invalid coordinates.
- Unvisited cells remain under Fog of War even if camera rotation changes the viewport; only validated exploration updates discovery.
- Camera gesture does not steal movement/jump/action input; fallback rotate controls work on touch devices.
- Reduced-motion and low-power modes remain functional.

