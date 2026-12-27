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

## Current playable 2D sandbox

The default game scene is a flat side-view Pixel Art sandbox. The local region is 512×128 tiles across a grid of 8×2 (16) logical 64×64 chunks. Only nearby chunks are rendered and collidable; distant chunks unload while their sparse edits remain saved. Spherical geography is reserved for the global map and region discovery, never rendered as curved local terrain.

Mining creates visible floating drops, pickup updates the hotbar, and building places a visible tile with a placement effect. Underground caves contain crystal deposits; procedural trees provide harvestable wood and leaves. The crafting panel provides stone-brick, crystal-lamp and wood-plank recipes. Five sequential knowledge chests use increasingly difficult questions in underground treasure rooms; each correct answer unlocks the next tier and grants materials.

## Controls

- Move: A / D or Left / Right arrows
- Jump: Space, W, Up arrow, or Enter
- Mine: hold left mouse button
- Place selected block: right mouse button
- Select material: 1–9 or click a hotbar slot
- Cycle mining tool: T or click **Change tool • T** (Pickaxe, Axe, Shovel)
- Crafting: C
- Interact with nearby knowledge chest: E
- Save: F5
- Reload: F9

Run the milestone integration check:

```bash
godot --headless --path apps/game-godot --script res://tests/test_2d_sandbox_integration.gd
```

See [2D Sandbox Foundation](../../docs/godot-client/2D_SANDBOX_FOUNDATION.md).

## Current prototype boundaries

- This is a local-only 2D personal-territory prototype.
- The player, terrain, mining, placement and inventory are client-side.
- The local inventory and sparse terrain edits persist in a JSON save; nearby chunks stream in and out around the player.
- Autosave runs every 30 seconds, on desktop close, and when the app is paused.
- No account login, cloud sync, D1 writes, server-authoritative inventory, XP, Coins, Spores, ownership or production rewards are connected.
- This is not yet an infinite or globally synchronized world and is not the final art pipeline.

## Run the inventory logic check

From the repository root:

```bash
godot --headless --path apps/game-godot --script res://tests/test_local_inventory.gd
```

See [the client technical design](../../docs/godot-client/TECHNICAL_DESIGN.md), [the sandbox systems engineering plan](../../docs/godot-client/TERRARIA_INSPIRED_SYSTEMS.md) and [the open-source reuse audit](../../docs/godot-client/REUSE_AUDIT.md).


## Biomes & exploration prototype

Five separate flat 2D regions are available: Mushroom Meadow, Whispering Woods, Forgotten Library, Crystal Caverns and Sky Islands. Discover local landmarks to unlock routes, press **M** to open the stylized global globe map, and select an unlocked region to travel. Terrain edits and player positions are stored independently per biome. See [Biomes & Exploration](../../docs/godot-client/BIOMES_AND_EXPLORATION.md) for unlock rules, save format and limitations.

## 24px Pixel Art pipeline

Mining now has three tool specializations (pickaxe, axe and shovel), 24px held-tool sprites with swing animation, tool-dependent mining speeds, and staged crack overlays while a block is being mined. The selected tool persists in the local save. The visual pass now includes a hand-authored 216×96 terrain atlas (nine materials × four 24px variants), a six-prop biome atlas, and a 120×288 adventurer sprite sheet with five motion poses and six hairstyle/headwear combinations. Terrain selects exposed grass/dirt edges; biome palettes recolor the terrain and character. Biome props are placed deterministically, ambient motes and crystal glows animate, and distant scenery uses layered camera-relative parallax. A Godot 4.8 GitHub Actions workflow imports the project and runs the sandbox, biome and art integration tests. Press **V** to cycle skin, hair, coat and hat palettes; the appearance is saved with the local world. See [Pixel Art Pipeline](../../docs/godot-client/PIXEL_ART_PIPELINE.md). Run the art integration check with:

```bash
godot --headless --path apps/game-godot --script res://tests/test_pixel_art_system.gd
```
