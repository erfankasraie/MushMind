# MushMind 2D Sandbox Foundation

## Player-facing rule
The local gameplay region is a flat side-view 2D Pixel Art sandbox. No spherical curvature, spherical camera, or globe horizon is rendered in ordinary gameplay. The sphere exists in global geography, map discovery, and region travel only.

## Included in this milestone
- 192×64 starter local region, addressed as three 64×64 logical chunks.
- Deterministic grass, dirt, stone, and crystal terrain with collision, plus carved underground cave networks.
- Hold-to-mine with material-specific hardness and progress feedback.
- Visible floating block drops, proximity pickup, pickup notification, and inventory update.
- Break particles and placement flash.
- Build placement with a visible target preview and range/occupancy checks.
- Six-slot material hotbar and inventory HUD.\n- Crafting recipes for stone bricks and crystal lamps.\n- Three tiered knowledge chests; correct answers award materials and unlock states persist.
- Local JSON save/load for terrain edits, inventory, seed, and player position.
- A single end-to-end integration test for mine → drop → pickup → place → save → reload.

## Controls
- A/D or arrows: move
- Space/W/Up: jump
- Hold left mouse button: mine
- Right mouse button: place selected block
- 1–6: select grass/dirt/stone/crystal/brick/lamp\n- C: open/close crafting\n- E: answer a nearby knowledge chest
- F5: save
- F9: reload

## Explicit boundaries
This is a local playable foundation. It does not yet include chunk streaming beyond the starter region, multiplayer, Cloudflare/Worker/D1 sync, authoritative inventory/economy, NPCs, dynamic biome transitions, chunk streaming, or cloud sync. Those are subsequent milestones; the current branch does not alter production services or database state.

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
