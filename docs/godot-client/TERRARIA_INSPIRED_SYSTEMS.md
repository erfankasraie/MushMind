# MushMind — Terraria-Inspired Systems Engineering Plan

**Status:** Proposed implementation specification  
**Engine target:** Godot 4.8 Standard / GDScript  
**First target:** Personal Territory vertical slice  
**Authority:** Cloudflare Worker + D1 for durable player/game state  
**Important:** This document describes original MushMind systems. It is not a plan to copy Terraria source code, proprietary assets, names, UI, maps, or other protected content.

## 1. Product and architecture decisions

MushMind will implement an original 2D pixel-art sandbox inspired by broad genre conventions: exploration, mining, construction, inventory, crafting, equipment, creatures, progression and knowledge-based treasure.

The game has two distinct spatial experiences:

1. **Personal Territory:** a side-view 2D building/sandbox space. This is the first Godot gameplay target.
2. **Shared Mushroomia:** a spherical shared planet with hybrid expansion based on registered-user capacity. Its geographic identity, navigation and fog-of-war are separate from the 2D territory simulation.

The installable Godot client is an additional client, not a replacement for the existing Telegram Mini App. Both clients use the same player identity and authoritative backend.

### Responsibility boundary

**Godot client**
- Rendering, animation, audio, particles and camera.
- Local input, character feel, collision prediction and presentation.
- Deterministic local terrain decoration and chunk rendering.
- Local cache, queued intents and offline read-only/limited play.
- UI for inventory, crafting, chests and territory editing.

**Cloudflare Worker / D1**
- Authentication, account identity and authorization.
- Ownership, inventory balances, equipment validity and currency.
- Validation of mining/building rules, reach, tool requirements and edit permissions.
- Chest question selection, answer validation, rewards and progression.
- Durable chunk revisions, idempotency, rate limits and audit records.

Never accept client-supplied XP, Coins, Spores, reward totals, item rarity, correct answers, ownership or final inventory balances as authoritative values. A client submits an intent; the server decides whether it is valid.

## 2. First playable vertical slice

Build one small, finite personal territory that demonstrates the complete core loop:

1. Enter a personal plot and spawn at a stable spawn point.
2. Move, jump and interact with keyboard/gamepad/touch input.
3. Aim at a nearby tile and mine it using a valid tool.
4. Receive a local predicted drop; server confirms the inventory change.
5. Place a block or simple object after server validation and inventory debit.
6. Open a tiered knowledge chest.
7. Receive a server-issued question whose difficulty matches the chest tier.
8. Submit an answer; server validates it and unlocks the chest at most once.
9. Receive item/XP/Coins through an idempotent server transaction.
10. Leave and re-enter; confirmed world edits and inventory are restored.

**MVP exclusions:** infinite worlds, public multiplayer building, PvP, complex wiring, liquids simulation, large boss encounters, user-authored scripts, trading and paid power advantages. These may be evaluated later, not assumed requirements.

## 3. Godot project structure

Grow the existing `apps/game-godot/` project incrementally. Do not create a parallel engine project.

```text
apps/game-godot/
  core/
    definitions/       # versioned item, block, tool and recipe resources
    events/            # typed local gameplay events
    state/             # local session state; never authoritative balances
  scenes/
    territory/
    player/
    blocks/
    creatures/
    interactables/
    ui/
  systems/
    input/
    camera/
    world/
    chunks/
    mining/
    building/
    inventory/
    crafting/
    equipment/
    creatures/
    chests/
    api/
    persistence/
    audio/
  assets/
    tilesets/
    characters/
    creatures/
    ui/
    audio/
  tests/
  docs/
```

Prefer small scenes and scripts with explicit contracts. Use Resources for static definitions, not as mutable shared player state. Keep rendering separate from world data and simulation rules.

### Suggested scene composition

- `TerritoryRoot (Node2D)`
  - `WorldStreamer`
  - `ChunkContainer`
  - `EntityContainer`
  - `Player`
  - `CameraRig`
  - `WorldLighting`
  - `HUD`

- `Player (CharacterBody2D)`
  - `CollisionShape2D`
  - `AnimatedSprite2D` or a sprite animation controller
  - `ToolAnchor`
  - `InteractionProbe`
  - `CameraTarget`

Use Godot 4.8 APIs and validate node/class names against the installed 4.8 editor. Prefer `TileMapLayer` for tile rendering/collision layers; do not introduce deprecated `TileMap` patterns in new code.

## 4. World, chunks and terrain

### 4.1 Finite first; extensible later

The first territory is a bounded starter plot. Do not promise infinite terrain or allocate a huge empty world in memory. Chunk streaming is an implementation boundary, not a claim that the MVP world is infinite.

Initial benchmark candidate: **32×32 tiles per chunk**, with a logical tile size selected for the art pipeline. The existing prototype uses 24px visual grid hints; that is not yet a locked production tile size. Benchmark draw calls, collision rebuild cost, serialized payload size and mobile memory before fixing either value.

### 4.2 Deterministic base terrain plus sparse edits

Represent a chunk as:
- stable territory ID;
- integer chunk coordinate within the personal plot;
- world-format version;
- deterministic generation seed;
- compact edit delta against generated base terrain;
- server revision and content hash.

Generate unchanged terrain locally from seed + generator version. Persist only edits and meaningful entities where possible. If generation rules change, increment the format/generator version and provide an explicit compatibility or regeneration policy.

### 4.3 Rendering layers

Use separate layers for:
- background/biome decoration;
- non-colliding foreground decoration;
- solid terrain;
- platforms;
- liquids (later);
- foreground cover/occlusion;
- interactable objects and entities.

Keep collision geometry aligned with gameplay tiles. Batch terrain updates and avoid one Node2D per ordinary block. Rebuild only affected chunk/layer collision when a confirmed edit changes solidity.

### 4.4 Block definitions

Each block definition should contain stable ID, display name/localization key, atlas/source coordinates, hardness, required tool category/power, drop table, collision/solidity, placement rules, tags and version. Static definitions are shipped with the client; the server validates stable IDs against its own allowlist.

Do not trust arbitrary tile IDs or client-supplied drop tables.

## 5. Player, input and camera

### 5.1 Movement

Use `CharacterBody2D` for the side-view character. Separate input sampling, movement tuning, animation state and interaction targeting. Movement should support:
- horizontal acceleration and friction;
- jump buffering and coyote time after basic movement is stable;
- collision-safe slopes/platform rules only if the level design needs them;
- facing direction and animation state;
- configurable keyboard, gamepad and touch mapping.

Touch controls need a left movement zone and distinct jump/action controls. A drag-to-aim region must not steal movement or camera gestures. Add accessibility settings for button size, opacity, sensitivity and reduced motion.

### 5.2 Tool interaction

Use a world-space interaction target derived from the active input device. Enforce a maximum reach and line-of-sight/occlusion rule consistently. The client may show a highlight and predicted animation, but the server rechecks range, tool, block state, ownership and inventory cost.

### 5.3 Shared-world camera is a different controller

Do not reuse the personal-territory side-view camera as the spherical world navigation model. Shared Mushroomia keeps stable spherical cell identity and player geographic position separate from camera orientation. Camera drag changes view only; validated movement changes location. See `docs/territory/TECHNICAL_DESIGN.md` for the accepted hybrid-camera invariants.

## 6. Mining and building

### Mining state flow

`idle → target selected → action requested → pending confirmation → confirmed / rejected`

- Client checks obvious local constraints for responsiveness.
- Request contains operation ID, territory ID, chunk coordinate, tile coordinate, expected chunk revision, selected tool ID and action type.
- Server authenticates the player and checks ownership/edit permission, bounds, reach, block definition, tool requirement, cooldown/rate limit and inventory/drop rules.
- Server applies the edit with optimistic concurrency and returns the canonical chunk revision plus authoritative inventory delta.
- Duplicate operation IDs return the original result rather than applying the action twice.
- On conflict, the client fetches the latest chunk and reconciles; it must not overwrite newer edits blindly.

### Building rules

Validate placement against:
- allowed block/entity definition;
- plot bounds and ownership;
- target cell occupancy and support rules;
- collision/overlap restrictions;
- required item quantity;
- server-side placement limits.

A placement debit and world edit must be committed atomically or through a recoverable idempotent operation. Never decrement a client-side balance as proof of purchase/ownership.

## 7. Inventory, tools and crafting

### Inventory

Model item identity separately from quantity. Support stack limits, item category, rarity metadata, equipment slots and versioned item definitions. UI may optimistically animate a pickup, but only confirmed server state is durable.

The first slice needs only a small hotbar and a basic inventory panel. Avoid building a complex drag/drop system before the underlying data contract is stable.

### Tools and equipment

Tools have stable IDs, categories, power, durability (optional for MVP), animation profile and permitted target tags. Tool power and requirements are validated server-side. Avoid durability loss until it has a clear player-facing purpose.

### Crafting

A recipe defines input item IDs/quantities, output item ID/quantity, station requirement, unlock condition and recipe version. The client can preview whether the local cached inventory appears sufficient. The server atomically validates and consumes ingredients, then grants output. Recipe definitions must be versioned to prevent old clients crafting against stale rules.

## 8. Creatures, drops and progression

Introduce creatures only after movement, world collision, chunk persistence and inventory are reliable.

Creature definitions should separate:
- visual/animation resource;
- behavior profile and state machine;
- spawn biome/time/conditions;
- interaction/collection rules;
- combat parameters (later);
- server-relevant drop/reward table.

Start with passive ambient creatures and collectible companions before hostile AI. Any valuable drop, collection unlock or XP award must be server-authoritative and idempotent. Local simulation may animate and predict, but must not mint rewards.

Mushrooms and creatures should serve both collection/decorative roles and carefully bounded gameplay utility. No creature or item should create pay-to-win advantages.

## 9. Knowledge chests — signature MushMind mechanic

Chests connect exploration and building to the learning loop.

Each chest definition contains:
- stable chest ID and tier;
- visual/interaction presentation;
- server-side question difficulty mapping;
- reward definition (item, quantity, XP, Coins where appropriate);
- retry/cooldown policy;
- localization and explanation policy.

Flow:
1. Client requests to open a chest instance.
2. Server checks that the player owns/has access to the territory, chest exists and is locked, and no active/invalid attempt blocks the request.
3. Server selects a question from the correct tier and stores an attempt. It sends prompt/options only, never the correct option.
4. Client submits attempt ID and selected option.
5. Server validates attempt ownership, status, deadline/retry policy and answer.
6. Correct answer unlocks the chest and grants its configured rewards exactly once in a guarded transaction.
7. Incorrect answer returns an explanation and follows the published retry policy; it must not grant partial hidden rewards.

Question tier must match chest tier and item significance. The chest is a learning reward, not a random loot box. Avoid gambling-like random reward presentation; communicate the reward category and learning challenge clearly.

## 10. Backend contract and sync protocol

The current Worker/D1 implementation remains the authority. The open territory-backend PR is a proposal under review, not an already merged or production-deployed contract. Before wiring Godot to it, audit its migrations, authorization, concurrency, retry semantics, question selection, and atomic reward behavior.

Candidate API surface (final paths and DTOs must be aligned with the reviewed Worker implementation):
- `GET /api/territory` — current player's territory metadata and format/revision.
- `GET /api/territory/chunks/:x/:y` — bounded chunk snapshot and revision.
- `PUT /api/territory/chunks/:x/:y` — validated batch of edits with expected revision and operation ID.
- `POST /api/territory/chests/:id/open` — create a server-issued question attempt.
- `POST /api/territory/chests/:id/answer` — validate answer and grant one-time reward.

Do not implement guessed endpoints until they match the merged Worker route definitions.

### Request envelope

Every mutating request should include:
- `operation_id`: UUID generated once and reused for retries;
- `client_build` and supported world-format version;
- resource ID and expected revision where applicable;
- a small, bounded intent payload.

The authenticated player identity comes from the credential/session, not a player ID supplied in the body.

### Sync behavior

- Fetch authoritative metadata on login/territory entry.
- Load only nearby chunks; cache them locally with revision and format version.
- Queue safe intents while disconnected, but do not show unconfirmed rewards as final.
- On reconnect, replay using the same operation IDs.
- Treat revision conflicts as a fetch/reconcile event, not an automatic force overwrite.
- Do not queue sensitive chest-answer submissions indefinitely; expire attempts according to server policy.
- Keep a visible sync state: synced, pending, offline/read-only, conflict or rejected.

### Security and session storage

Never embed Telegram bot tokens, Cloudflare API tokens, Worker secrets or service credentials in the game binary. Use an explicit account-linking/login flow and short-lived scoped credentials. Platform-specific secure storage must be reviewed before shipping. The Mini App and standalone client must resolve to one player account, not duplicate profiles.

## 11. Performance and asset pipeline

- Pixel art should use consistent palette, tile scale, sprite pivot and animation timing.
- Use nearest-neighbor filtering where appropriate and test integer/non-integer scaling on target displays.
- Atlas ordinary terrain; avoid a node per tile.
- Stream nearby chunks and release distant presentation nodes.
- Keep chunk payloads bounded and compress only after measuring CPU/network trade-offs.
- Use background resource loading for larger assets/scenes where appropriate.
- Profile on a modest Android device before adding lighting, particles or large animated populations.
- Provide low-power settings: fewer particles, reduced animation, limited view distance and reduced background simulation.

## 12. Open-source reuse and clean-room policy

We may reuse code only after checking the exact repository revision and every applicable license/dependency. A project being public on GitHub does not mean it is free of restrictions.

Required review record for each candidate:
- repository URL and pinned commit/tag;
- license file and copyright/attribution requirements;
- dependency licenses and bundled assets;
- Godot version and GDScript/C# compatibility;
- code quality, security and performance review;
- exact files/functions proposed for adaptation;
- required notices under `LICENSES/THIRD_PARTY_NOTICES.md`.

**Do not import or commit decompiled Terraria source, proprietary Terraria assets, extracted game data, or code copied from a proprietary distribution.** A private repository does not grant permission to copy protected code. Use Terraria only as a high-level gameplay reference and write original MushMind implementations. Community modding tools are not a substitute for permission to reuse the original game's source/assets.

Candidate open-source projects previously identified are review leads only, not approved dependencies. Re-check license, provenance, dependencies and compatibility at the exact revision before any code is copied or adapted. Prefer permissive licenses (MIT, BSD, Apache-2.0, Unlicense) when their terms fit the project; preserve required notices and do not assume an asset pack shares the code license.

## 13. Implementation phases and exit criteria

| Phase | Deliverable | Exit criteria |
|---|---|---|
| 0. Source and architecture audit | Candidate reuse matrix and dependency/license record | No unreviewed code/assets enter the project |
| 1. Player feel | Animated player, input abstraction, camera, touch/gamepad | Keyboard + touch/gamepad work; stable collision and responsive movement |
| 2. Terrain | TileSet, TileMapLayer layers, finite chunks, deterministic seed | Enter/reload same plot; mine/place locally with bounds |
| 3. Inventory | Hotbar, stack rules, item definitions, tool selection | Valid pickups and item use; no client-authoritative balances |
| 4. Knowledge loop | Tiered chest, question UI, answer feedback | Server chooses question and grants one-time reward |
| 5. Persistence | Reviewed API client, chunk sync, revisions, retry queue | Re-enter from another device and see confirmed edits/inventory |
| 6. World content | Biomes, passive creatures, collectibles, quests | Content uses versioned definitions and server-validated rewards |
| 7. Shared planet | Separate spherical explorer and hybrid camera | Stable cell IDs, fog-of-war privacy and camera/location separation |
| 8. Release | Android/Desktop export, signing, crash/performance checks | Reproducible builds, no embedded secrets, device test matrix |

### First engineering milestone — definition of done

- [ ] Existing Godot 4.8 project imports without parse/resource errors.
- [ ] Player has authored idle/run/jump animations and controllable facing.
- [ ] Keyboard and touch input use one action abstraction.
- [ ] A small finite terrain chunk renders with collision.
- [ ] Mining and placement work in a local sandbox without granting real rewards.
- [ ] Inventory UI can display test data without pretending it is persisted.
- [ ] Tests cover tile coordinate bounds, block allowlist, chunk serialization/version and edit conflict handling.
- [ ] No proprietary Terraria source, assets or extracted data are present.
- [ ] No D1 production migration or Worker deployment is part of this milestone.

## 14. Godot 4.8 implementation references

Use version-pinned official documentation while implementing:
- [2D movement and CharacterBody2D](https://docs.godotengine.org/en/4.8/tutorials/2d/2d_movement.html)
- [TileSets and TileMapLayer](https://docs.godotengine.org/en/4.8/tutorials/2d/using_tilesets.html)
- [HTTP requests](https://docs.godotengine.org/en/4.8/tutorials/networking/http_request_class.html)
- [Background resource loading](https://docs.godotengine.org/en/4.8/tutorials/io/background_loading.html)

HTTP is appropriate for login, lobby/profile data, chunk snapshots and batched edits. It is not the right transport for high-frequency real-time multiplayer movement updates; if real-time shared play is introduced, evaluate a separate realtime transport and authoritative simulation design.
