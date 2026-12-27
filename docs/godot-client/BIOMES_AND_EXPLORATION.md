# MushMind Biomes & Exploration — Godot milestone

## Player experience

Local play remains a huge-feeling, flat side-view 2D sandbox. The spherical world is represented only by the global discovery map and the idea of travel between separate regions. Each biome is its own locally flat region; no curved terrain or spherical camera is used.

## Biome set

| Biome | Identity | Terrain profile | Discovery chain |
|---|---|---|---|
| Mushroom Meadow | Starter grassland | Green surface, shallow soil, caves and trees | Mushroom Ring, Whispering Stone, Cave Entrance |
| Whispering Woods | Ancient forest | Dark forest palette, deeper caves and harvestable trees | Ancient Oak, Lost Trail |
| Forgotten Library | Buried archive | Dusty stone palette, archive-like terrain | Archive Door, Star Chart |
| Crystal Caverns | Deep mineral region | Dense crystal generation and deep cave profile | Crystal Heart |
| Sky Islands | High suspended plateaus | Separate floating landmasses with deliberate gaps | Cloud Observatory |

Each region has its own deterministic seed, palette, terrain profile, crystal frequency, landmark set, local edits and saved player position. Sky Islands are represented by separated landmasses in the current vertical slice.

## Discovery and unlocking

- Landmarks are discovered by physically reaching them in the local region.
- The first two Meadow discoveries unlock Whispering Woods.
- All three Meadow discoveries unlock Forgotten Library.
- Finding the Cave Entrance unlocks Crystal Caverns.
- Visiting Woods, Library and Caverns unlocks Sky Islands.
- Discovery and visit state is saved locally and does not award production XP, Coins or backend rewards.
- The map distinguishes the current region, unlocked regions and regions that remain undiscovered.

## Global map

Press **M** or use the **WORLD MAP** button in the HUD. The map is a stylized globe with latitude/longitude guides and schematic region connections. Select an unlocked region node to travel. The current node is highlighted; locked regions remain muted.

The node positions and links are currently presentation-level placeholders. They are not yet bound to the Cube Sphere cell-addressing/projection system. The map does not claim to show real geographic distances or exact spherical coordinates.

## Persistence and compatibility

Save format version 2 adds:
- current biome ID;
- independent sparse terrain edits for each biome;
- last player position per biome;
- discovered landmark IDs;
- unlocked biome IDs and visit counts.

Version 1 Meadow saves remain loadable. Existing inventory and knowledge chest progress remain shared across local regions; the five knowledge chests are only visible and interactable in Mushroom Meadow.

## Validation

From the repository root:

```bash
godot --headless --path apps/game-godot --editor --quit
godot --headless --path apps/game-godot --script res://tests/test_2d_sandbox_integration.gd
godot --headless --path apps/game-godot --script res://tests/test_biome_exploration.gd
godot --path apps/game-godot
```

In the playable scene, discover Meadow landmarks, open the global map, visit each unlocked region, build or mine in multiple regions, return to verify edits, then save and restart.

## Deliberate scope limits

This milestone is a local Godot prototype. It does not yet include Cube Sphere coordinate binding, cross-region geodesic routing, multiplayer, Cloudflare synchronization, server-authoritative discovery/rewards, region streaming from the network, biome-specific NPCs, or combat. The global map's globe is a visual orientation aid, not a finished planetary map implementation.
