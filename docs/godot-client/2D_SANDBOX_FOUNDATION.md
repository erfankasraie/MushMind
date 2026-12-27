# MushMind 2D Sandbox Foundation

## Player-facing rule
The local gameplay region is a flat side-view 2D Pixel Art sandbox. No spherical curvature, spherical camera, or globe horizon is rendered in ordinary gameplay. The sphere exists in global geography, map discovery, and region travel only.

## Included in this milestone
- 512×128 local region, addressed as a grid of 8×2 (16) logical 64×64 chunks.
- Real nearby-chunk streaming: only a moving window around the player is rendered/collidable; distant chunks unload while sparse edits remain in world data.
- Deterministic grass, dirt, stone, and crystal terrain with collision, carved underground cave networks, and harvestable trees with wood/leaf drops.
- Hold-to-mine with material-specific hardness and progress feedback.
- Visible floating block drops, proximity pickup, pickup notification, and inventory update.
- Break particles and placement flash.
- Build placement with a visible target preview and range/occupancy checks.
- Nine-slot clickable material hotbar and inventory HUD.
- Crafting recipes for stone bricks, crystal lamps, and wood planks.
- Five sequential knowledge chest tiers, from basic science through advanced mathematics and thermodynamics; correct answers award materials and unlock the next tier.
- Five distinct biome regions with deterministic terrain profiles, palettes and local landmark discovery.
- A stylized global globe map (M key / HUD button), fogged undiscovered regions, milestone-based biome unlocks and local region travel.
- Separate terrain edit journals and saved player positions per biome; discovery and unlock state persist in save format v2, with v1 Meadow-save compatibility.
- Sparse local JSON save/load for terrain edits, inventory, opened chests, seed, and player position, with 30-second autosave and save-on-desktop-close/mobile-pause; selected hotbar item is also restored.
- End-to-end integration test for chunk streaming, tree harvesting, mining, drops, crafting, knowledge progression, building, save and reload.

## Controls
- A/D or arrows: move
- Space/W/Up: jump
- Hold left mouse button: mine
- Right mouse button: place selected block
- 1–9 or click a hotbar slot: select grass/dirt/stone/crystal/brick/lamp/wood/leaves/planks
- C: open/close crafting
- E: answer a nearby knowledge chest
- M: open/close global discovery map
- F5: save
- F9: reload

## Explicit boundaries
This is a local playable foundation. It does not yet include network-backed region streaming, multiplayer, Cloudflare/Worker/D1 sync, authoritative inventory/economy, NPCs, Cube Sphere coordinate binding, or geodesic routes. The global map is schematic and its node positions are not yet real spherical coordinates. Those are subsequent milestones; the current branch does not alter production services or database state.

## Validation
Run the full import check and end-to-end test from the repository root:

```bash
godot --headless --path apps/game-godot --editor --quit
godot --headless --path apps/game-godot --script res://tests/test_2d_sandbox_integration.gd
```

Then run the playable scene:

```bash
godot --path apps/game-godot
```
