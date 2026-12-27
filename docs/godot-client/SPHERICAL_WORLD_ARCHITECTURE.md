# MushMind Shared Spherical World — Architecture Proposal

**Status:** Architecture proposal based on product decisions confirmed on 2026-12-27.  
**Target client:** Godot 4.8 Standard / GDScript; Android and desktop first.  
**Backend direction:** Existing Cloudflare Workers + D1; R2 and Durable Objects only when justified.  
**Scope:** Design and proof-of-concept plan. No production API, D1 migration, Worker deployment, or gameplay implementation is included.

## 1. Confirmed product decisions

The following are user-confirmed decisions, not implementation assumptions:

- Shared world shape: spherical.
- World expansion: hybrid (frontier expansion plus remote regions/islands).
- Capacity basis: registered users.
- Expansion changes the amount of activated/accessible surface, not the visible radius of the planet.
- Shared-world movement: hybrid — free movement over the spherical surface, local platform-style movement/jumping, and connected underground/cave layers.
- Camera: hybrid — player-controlled rotation plus automatic adjustment while moving.
- Terrain generation: hybrid — authored biome/major structure rules plus deterministic procedural local terrain and decoration.
- The installable Godot client performs rendering and local simulation; web/Telegram remains a lightweight companion client.
- Global geography uses a hybrid mapping: a planet-level spherical address system maps to square local gameplay chunks.
- Cave model: staged hybrid — 2D side-view caves in the initial implementation, with architecture reserved for optional 3D special spaces later.
- Initial local gameplay chunk size: 64×64 tiles. A 128×128 size is a later optimization/alternative to benchmark, not a current requirement.
- The server is authoritative for durable world edits, ownership, inventory, progression, rewards and player identity.

## 2. Core architecture principle

**Deterministic client generation + server-authoritative mutable state.**

Every compatible client can reconstruct the immutable baseline of a region from the same world identity, generator version and region coordinates. The server distributes the canonical edits and dynamic state layered over that baseline.

The client is not a peer host and is never the authority for durable outcomes. Player A's phone must not be required to be online for Player B to load a region.

### Client responsibilities

- Render the world, sprites, camera, lighting, animation and effects.
- Generate deterministic baseline terrain and non-sensitive decoration.
- Run local movement, collision prediction and responsive input.
- Cache recently visited region data and art assets.
- Queue retryable player intents while temporarily offline.
- Reconcile local prediction with server revisions.

### Server responsibilities

- Authenticate the account and authorize actions.
- Define the canonical world seed/version and region identity.
- Validate edits, mining, placement, ownership, inventory costs and rewards.
- Persist durable edits and dynamic entities.
- Resolve concurrent edits and publish canonical revisions.
- Track player presence/location and enforce movement/action constraints where needed.
- Protect hidden/rare resource placement from client-side prediction or seed exploitation.

## 3. Coordinate model: separate geography from local gameplay

Do not use a 2D TileMap coordinate as the canonical location of a player on the planet.

### Global geography

The canonical surface position should be represented by a stable spherical address. Candidate representations include:

1. Cube-sphere face + integer cell coordinates + resolution/level.
2. Icosphere/geodesic cell ID with hierarchical subdivision.

A global position can additionally be represented as a normalized 3D direction vector for geometric calculations. The stable cell address, not a floating-point vector alone, identifies persistent world content.

**Selected architecture: hybrid global geography + local square gameplay chunks.** The planet-level coordinate/address system remains independent from the local 2D gameplay grid. Each active surface region is projected into square, locally oriented chunks suitable for TileMap-based Pixel Art gameplay. Local chunk coordinates are never used as the canonical planet address; a stable mapping connects each local chunk to its global spherical region. This preserves a coherent spherical map while keeping mining, building, collision and rendering practical.\n\nThe global surface indexing/tessellation and projection rules between global regions and local square chunks remain the next major architecture gate. Validate seamless neighbor traversal, distortion limits, stable IDs and persistence; when alternatives materially affect gameplay or long-term compatibility, present them to the user before choosing.

### Local gameplay frame

For each active surface region, construct a local tangent frame:

- Up: surface normal, pointing away from the planet center.
- Down: local gravity direction, toward the planet center.
- Forward/right: tangent directions derived from the player's current heading and camera orientation.

The 2D character controller operates in this local frame. Its position is mapped back to the spherical surface after movement. The Sprite remains 2D; the world geography does not.

At face/cell boundaries, transform the local frame continuously. Do not reset the player's heading or camera simply because the underlying storage cell changed.

### Underground spaces

Caves and underground layers are connected spaces anchored to a stable surface entrance/region ID. They need their own local coordinate system and deterministic region identity. Entering a cave is a transition between connected spaces, not a teleport to an unrelated world.

**Confirmed cave direction:** implement 2D side-view caves first. Keep cave identity, entrances, persistence and space-transition interfaces independent of the renderer so selected special locations can support 3D spaces in a later phase without replacing the global world model.

## 4. Deterministic region generation

A proposed identity tuple:

```text
WORLD_ID
WORLD_SEED_ID
GENERATOR_VERSION
BIOME_RULESET_VERSION
REGION_ADDRESS
LAYER_ID
```

Derive independent deterministic random streams for separate concerns:

- major terrain profile;
- surface materials;
- cave layout;
- ore/resource candidates;
- vegetation and props;
- ambient decoration.

Changing a decorative prop algorithm must not silently regenerate terrain or invalidate saved edits. Each stream needs a stable derivation label and version.

### Determinism requirements

- Avoid relying on engine-global random state.
- Define integer/quantized rules for persistent terrain decisions where cross-platform floating-point differences could alter output.
- Keep generation independent of frame rate, load order and neighboring chunk load order.
- Version every generator/ruleset that can change persistent output.
- Keep golden test vectors: known region address + versions must produce known hashes and selected cell samples.
- Test the same vectors on Android and desktop exports, not just in the editor.

### Seed security

A public seed is suitable for reconstructing public baseline geometry, but it can expose predictable resource locations. Do not assume that a secret hidden in the game binary is secret.

Potential design: public deterministic seed for visible terrain, with server-authoritative hidden resource/loot data or server-derived secret streams for valuable discoveries. The final split between public and private generation data is an explicit design gate.

## 5. Chunk and streaming model

The client should load a small working set around the player:

1. Current region and immediate neighbors.
2. Nearby regions needed for camera rotation and movement.
3. A lower-detail preview ring.
4. Unload distant presentation nodes while retaining a bounded local cache.

A region payload should separate:

- immutable baseline identity (seed/version/address);
- sparse canonical edits;
- dynamic entities and their revisions;
- access/ownership metadata;
- optional compressed snapshot reference;
- current canonical revision.

Do not create one Godot Node per ordinary tile. Use batched TileMapLayer/mesh or other measured rendering structures. Rebuild only affected presentation/collision sections after edits.

**Initial chunk target:** 64×64 tiles per local gameplay chunk. Treat this as the first benchmark configuration, not a permanent invariant. A 128×128 configuration is reserved as a later alternative if profiling shows that fewer, larger chunks improve streaming or storage efficiency. Chunk size and streaming radius must be measured on representative low-end Android hardware.

## 6. Persistence and synchronization

### Proposed data flow

1. Client loads region identity and current revision.
2. Client deterministically generates baseline terrain.
3. Client fetches canonical edits/dynamic state since its cached revision.
4. Client applies edits and reconciles the displayed region.
5. Player performs an action; client sends an intent with a unique operation ID and expected revision.
6. Worker validates identity, bounds, permissions, reach, tool/cost rules and action limits.
7. Server commits the canonical edit and inventory/reward effects atomically or through an idempotent transaction design.
8. Server publishes the new revision to connected clients.
9. Reconnecting clients request changes since their last acknowledged revision.

### Conflict handling

Use optimistic concurrency with a region/chunk revision, plus stable operation IDs for retry idempotency. The exact conflict policy depends on action type:

- placing/removing the same cell needs a deterministic winner/rejection rule;
- inventory costs and rewards must never duplicate;
- ownership changes require stronger transactional checks;
- cosmetic effects can be transient and need not be persisted.

Do not use last-write-wins indiscriminately for economy or ownership.

### Storage roles (proposed)

- **D1:** account references, world metadata, player location, ownership, compact edit/event metadata, revisions and economy.
- **R2:** compressed region snapshots, large generated payloads or archival batches when size/throughput warrants it.
- **Durable Objects:** coordination and live WebSocket fan-out for active regions where contention/realtime requirements justify it.
- **Workers:** authenticated API, validation, routing, rate limits and durable orchestration.

These are proposed responsibilities, not a claim that the current MushMind backend already implements them. No new VPS is required for the initial proof.

## 7. Expansion model

Registered-user count drives the amount of activated surface area, not the planet's visible radius.

Keep these concepts separate:

- registered population;
- world capacity/activated surface;
- discovered regions;
- claimed/owned territory;
- currently loaded/visited regions.

Registration should not automatically grant land ownership. Expansion jobs must be server-computed from canonical population counts and should be idempotent. Hybrid expansion can activate frontier cells and remote regions, but the ratio and placement policy are not selected here.

The population-to-area curve, maximum population assumption, expansion cadence and frontier/remote allocation remain explicit product decisions.

## 8. Multiplayer and offline behavior

- Two clients in the same region must converge on the same canonical revision.
- A disconnected client may explore cached baseline content, but cannot mint authoritative rewards or claim contested edits offline.
- Local pending intents must be clearly marked pending and safely replayed or rejected after reconnect.
- Presence and movement replication should be separated from durable terrain edits.
- Start with a two-client test; do not design for thousands of simultaneous players in one region before measuring real contention.

## 9. Performance and mobile constraints

Measure, do not guess:

- time to generate the first visible region;
- memory per loaded region;
- frame time during movement, camera rotation and region transition;
- CPU cost of collision rebuilds;
- download bytes per region and edit delta;
- battery/thermal behavior on a representative low-end Android device.

Use staged generation, bounded caches, pooled presentation objects, distance-based detail and strict budgets for active entities. The server should send compact edits, not full tile arrays on every visit.

## 10. Security and integrity

Treat all client-supplied values as untrusted:

- world coordinates and region IDs;
- claimed tool, block and item IDs;
- reach and movement speed;
- inventory quantity and currency;
- chest answers and reward claims;
- client-generated resource discoveries;
- client clock and timestamps.

The server validates canonical state transitions. Use rate limits, operation IDs, bounds checks, ownership checks, anti-replay protections and audit trails for valuable actions. Never ship bot tokens, Worker secrets or privileged keys in the game binary.

## 11. Proposed proof-of-concept sequence

Each milestone has a measurable exit condition. The user must be consulted before selecting a solution when a material architecture or product choice is encountered.

1. **Spherical coordinate prototype:** one small sphere, stable surface addresses, cross-boundary traversal and a 2D character with local gravity.
2. **Deterministic generation:** two separate clients generate the same baseline region and pass golden hash/sample tests.
3. **Region streaming:** load/unload neighboring regions without visible seams or unbounded memory growth.
4. **Canonical edits:** edit a cell, persist it, restart and reconstruct the same region.
5. **Two-client sync:** one client edits; another sees the canonical edit; reconnect recovers missed revisions.
6. **Underground transition:** surface entrance connects to a persistent cave space.
7. **Mobile profiling:** profile generation, rendering, memory, battery and thermal behavior on target Android devices.

Do not skip ahead to a full planet, large-scale multiplayer or production data migration before the previous proof is demonstrated.

## 12. Decision gates requiring the user's input

These are deliberately unresolved. Present options and trade-offs, then ask the user before committing to one:

1. **Global-to-local mapping:** choose and validate the global spherical address/indexing scheme and the projection rules that map it to local square gameplay chunks.
2. **Cave expansion:** the initial 2D cave implementation is confirmed; only ask again if a concrete 3D cave feature requires a product trade-off.
3. **Resource determinism/security:** public deterministic resource placement vs server-hidden rare-resource layer vs another model.
4. **Expansion policy:** frontier/remote-region allocation, cadence and population curve.
5. **Offline edit policy:** read-only exploration vs queued edits with later validation.
6. **Streaming radius and 128×128 adoption:** retain 64×64 initially; ask before making 128×128 the default or changing the gameplay/streaming model.

## 13. Current repository boundaries

- Existing Godot terrain/mining/inventory work is a local-only prototype and is not the spherical shared-world implementation.
- Existing territory backend PR is not assumed merged or production-ready.
- This proposal does not authorize merging open PRs, applying D1 migrations, changing deployed Workers, or provisioning infrastructure.
- Preserve the current Telegram Mini App and existing player data.
- The next code slice should be isolated from production. Continue with reversible technical groundwork; pause and ask the user only at material decision gates, not for routine implementation details.
