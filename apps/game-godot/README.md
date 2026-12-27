# MushMind — Godot game client

Standalone game client built with Godot 4.8 Standard and GDScript.

## Open the project

Open Godot Project Manager, choose **Import**, and select:

`apps/game-godot/project.godot`

Or launch the editor from the repository root:

```bash
godot --editor --path apps/game-godot
```

If your executable is named `godot4`, use that command instead.

## Run

Press **F6** to run the current scene or **F5** to run the project.

## Controls

- Move: A / D or Left / Right arrows
- Jump: Space, W, Up arrow, or Enter
- Mine targeted block: left mouse button or F
- Place selected block: right mouse button or G
- Select block: 1 Grass, 2 Dirt, 3 Stone

The territory generates a finite 24px TileMapLayer at runtime. Blocks use a small original procedural pixel atlas and TileSet collision polygons. The target cell is highlighted when it is within interaction range.

## Current playable 2D sandbox\n\nThe default game scene is now a flat side-view Pixel Art sandbox. The local world is addressed in square 64×64 logical chunks; spherical geography is reserved for the global map and region discovery, never rendered as curved local terrain.\n\nRun the default game with `godot --path apps/game-godot`. Controls: A/D or arrows to move, Space/W/Up to jump, hold left mouse to mine, right mouse to place, 1–6 to select materials, C to craft, E to answer a nearby knowledge chest, F5 to save and F9 to reload. Underground cave networks, two crafting recipes and three tiered knowledge chests are included; chest unlocks and crafted inventory persist locally. Mining creates visible floating drops, pickup updates the hotbar inventory, and building places a visible tile with a placement effect.\n\nRun the milestone end-to-end check: `godot --headless --path apps/game-godot --script res://tests/test_2d_sandbox_integration.gd`. See [2D Sandbox Foundation](../../docs/godot-client/2D_SANDBOX_FOUNDATION.md).\n\n## Current prototype boundaries

- This is a local-only 2D personal-territory prototype.
- The player, terrain, mining, placement and inventory are client-side.
- The local test inventory starts with sample materials and resets when the game restarts.
- No account login, cloud sync, D1 writes, inventory persistence, XP, Coins, Spores, ownership or production rewards are connected.
- This is not yet a chunk-streamed world and is not the final art pipeline.

## Run the inventory logic check

From the repository root:

```bash
godot --headless --path apps/game-godot --script res://tests/test_local_inventory.gd
```

See [the client technical design](../../docs/godot-client/TECHNICAL_DESIGN.md), [the sandbox systems engineering plan](../../docs/godot-client/TERRARIA_INSPIRED_SYSTEMS.md) and [the open-source reuse audit](../../docs/godot-client/REUSE_AUDIT.md).
