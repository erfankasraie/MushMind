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

## Current prototype boundaries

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
