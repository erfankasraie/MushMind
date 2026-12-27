# MushMind Godot Client — Technical Design

## Product direction

MushMind has a lightweight web/Telegram Mini App and a separate installable game client. Both clients use the same player identity and authoritative backend. The Godot project is an additional client, not a replacement for the existing web application or Cloudflare Worker.

## Client responsibilities

Godot runs on the player's device and owns:
- Rendering, animation, audio and local effects.
- Local 2D physics and responsive input.
- Camera presentation and client-side procedural decoration.
- Asset caching and temporary offline presentation.
- A retryable queue for future sync operations.

The client does not own authoritative:
- Player identity or account permissions.
- XP, Coins, Spores, inventory balances or reward eligibility.
- Quiz/chest answers and reward calculation.
- Territory ownership, edit permissions or durable world state.

The Cloudflare Worker remains authoritative; D1 remains the source of truth for player progression and compact durable game state. Larger downloadable assets or world payloads may use object storage/CDN later. No new VPS is required for this client architecture.

## Two distinct world experiences

1. **Personal Territory:** a free 2D Pixel Art sandbox with Terraria-like movement and building. This is the first Godot vertical slice.
2. **Shared Mushroomia:** a spherical shared planet with hybrid expansion and registered-account capacity. Its explorer camera/navigation is a separate feature and must not be conflated with the local side-view territory controller.

For the shared-world Hybrid camera, horizontal camera drag changes the view/orientation but does not itself move the player's geographic position. Movement is resolved against the current view orientation. Fog-of-war and private discoveries remain player-specific.

## Repository layout

- `apps/game-godot/`: standalone Godot project.
- `apps/web/`: reserved for a future extraction if/when the current static/Telegram app is split; existing web files remain where they are today.
- `src/` and `migrations/`: existing Cloudflare Worker and D1 backend; unchanged by the first client scaffold.
- `docs/`: product and technical decisions.

## Sync contract (planned, not implemented)

- Reuse the existing account identity and approved authentication flow; do not create a second player profile for the Godot client.
- Use short-lived access credentials and platform-appropriate secure storage. Never embed BOT_TOKEN, Worker secrets or privileged credentials in the client.
- Send player intents/edits with stable operation IDs so retries are idempotent.
- Server validates ownership, coordinates, edit rules, inventory costs, chest questions and rewards.
- Maintain a local cache for presentation/offline continuity, then reconcile with server revisions on reconnect.
- Define explicit API DTOs shared conceptually by web and Godot clients; avoid trusting client-supplied XP, currency or reward totals.

## First vertical slice

The initial scene is a local-only 2D territory sandbox:
- CharacterBody2D player with keyboard movement and jump.
- Static ground/platform collision.
- Camera2D follow with smoothing.
- Procedurally drawn pixel-style starter environment and character placeholder.
- Compatibility renderer for broad 2D device support.

This scaffold intentionally does not include network calls, persistence, real assets, touch controls, account authentication or rewards. These will be added in separate, testable milestones.

## Next milestones

1. Run and profile the first scene on the developer's Ubuntu machine.
2. Replace primitive art with a consistent sprite sheet, animations and tile set.
3. Add touch/gamepad input and accessibility settings.
4. Implement a versioned API client and account linking without duplicating player identity.
5. Add server-authoritative territory loading and chunk/edit synchronization.
6. Build the spherical shared-world explorer as a separate scene and navigation model.
7. Configure Android and desktop export presets and establish release signing outside the repository.

## Safety and release rules

- No production D1 migration or Worker deployment is part of the local Godot prototype.
- Never put Telegram bot tokens or Cloudflare secrets in project files or exported binaries.
- Do not award real progression from local-only actions.
- Keep generated editor cache under `.godot/` out of Git.
