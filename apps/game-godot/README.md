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

## World foundation in progress

- Local gameplay chunks start at **64×64 tiles**.
- A **128×128** chunk configuration is reserved as a future benchmark candidate, not an active default.
- `WorldChunkAddress` identifies a local chunk using an opaque global region ID, layer and integer chunk coordinates. It deliberately does not choose the planet's global spherical tessellation or projection.
- `DeterministicWorldSeed` derives repeatable independent seeds for terrain/decoration streams.
- `CubeSphereProjection` compares normalized-cube and spherified-cube mappings. The inverse prototype uses an analytic normalized-cube path and a numerical 2D solve for spherified-cube; no production projection is selected.
- `CubeSphereTopology` is an experimental face-edge traversal helper. It remaps out-of-face UV coordinates to adjacent faces, preferring the current face at exact edge ties.
- `SphericalParallelTransport` carries a tangent direction between sphere normals using the shortest normal rotation. It rejects antipodal normals (ambiguous path).
- `CubeSphereGeodesicStep` combines the projection inverse and parallel transport to advance a point along a great-circle step and return its new face/UV address. Angular distance is in radians on the unit sphere.
- These utilities are experimental groundwork only; they are not connected to the player controller, camera, streaming, persistence or multiplayer sync.

## Visualize spherical movement

Open `scenes/debug/cube_sphere_geodesic_debugger.tscn` in the Godot editor and press **F6** to run it as a standalone diagnostic scene. It draws the six projected cube-sphere faces, animates a point along a great-circle path, and shows the current face/UV address.

Controls:

- `1`: Normalized Cube projection
- `2`: Spherified Cube projection
- `Space`: Pause / resume
- `R`: Reset the path

This is a visual math/debug harness only. It does not change the game's main scene or connect the spherical movement to the player controller.

## Run local logic checks

From the repository root:

```bash
godot --headless --path apps/game-godot --script res://tests/test_local_inventory.gd
godot --headless --path apps/game-godot --script res://tests/test_world_chunk_address.gd
godot --headless --path apps/game-godot --script res://tests/test_cube_sphere_projection.gd
godot --headless --path apps/game-godot --script res://tests/test_cube_sphere_topology.gd
godot --headless --path apps/game-godot --script res://tests/test_spherical_parallel_transport.gd
godot --headless --path apps/game-godot --script res://tests/test_cube_sphere_geodesic_step.gd
```

## Current prototype boundaries

- This is a local-only 2D personal-territory prototype.
- The player, terrain, mining and inventory are client-side.
- The local test inventory starts with sample materials and resets when the game restarts.
- No account login, cloud sync, D1 writes, inventory persistence, XP, Coins, Spores, ownership or production rewards are connected.
- This is not yet a chunk-streamed world and is not the final art pipeline.

See [the client technical design](../../docs/godot-client/TECHNICAL_DESIGN.md), [the sandbox systems engineering plan](../../docs/godot-client/TERRARIA_INSPIRED_SYSTEMS.md), [the open-source reuse audit](../../docs/godot-client/REUSE_AUDIT.md) and [the spherical world architecture](../../docs/godot-client/SPHERICAL_WORLD_ARCHITECTURE.md).

## Spherical player + hybrid camera prototype

Run the standalone spherical navigation prototype (does not replace the personal 2D territory scene):

```bash
godot --path apps/game-godot res://scenes/debug/spherical_player_controller.tscn
```

Controls: WASD moves the 2D pixel avatar over the spherical surface; Q/E rotates the camera around the local surface normal; 1/2 switches Normalized Cube / Spherified Cube; R resets the player. The camera follows smoothly, keeps the local surface normal as its up direction, and transports its tangent heading as the player crosses Cube-Sphere face boundaries.

This is a navigation/camera prototype only. It does not yet include spherical terrain collision, chunk streaming, multiplayer, persistence, or server-authoritative gameplay. The existing 2D personal-territory sandbox remains separate.


## Spherical world — playable vertical slice

Run the integrated prototype:

```bash
godot --path apps/game-godot res://scenes/debug/spherical_world_vertical_slice.tscn
```

This milestone combines:
- Cube-Sphere movement with parallel-transported camera heading.
- A deterministic, editable 64×64 local surface chunk.
- Procedural grass, dirt, stone and crystal cells.
- Mining (`F`), building (`G`), material selection (`1/2/3`), camera orbit (`Q/E`), and projection switch (`V`).
- A visible knowledge chest landmark (`C` when nearby) with a three-choice geology question; correct answer grants local prototype crystals and spores.
- Local save/load of terrain edits, inventory, chest state and projection using `user://mushmind_vertical_slice.cfg` (`F5` saves).

Controls: `WASD` move, `Q/E` rotate camera, `F` mine the tile ahead, `G` place the selected block, `1/2/3` select grass/dirt/stone (or answer a chest question while it is open), `C` interact with the chest, `V` switch projection, `F5` save, `R` reset player position.

Run the milestone-level systems check:

```bash
godot --headless --path apps/game-godot --script res://tests/test_spherical_world_vertical_slice.gd
```

All rewards and saves in this vertical slice are local prototype data. The chunk is a spherical surface patch using a square 64×64 address space; full chunk streaming, collision/physics, authoritative backend sync, caves and production economy are not included yet.
