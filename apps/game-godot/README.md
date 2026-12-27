# MushMind — Godot game client

Standalone game client built with Godot 4.8 Standard and GDScript.

## Open the project

Open Godot Project Manager, choose **Import**, and select this file:

`apps/game-godot/project.godot`

Or launch the editor from the repository root:

```bash
godot --editor apps/game-godot/project.godot
```

If your executable is named `godot4`, use that command instead.

## Run

Press **F6** to run the current scene or **F5** to run the project.

## Controls

- Move: A / D or Left / Right arrows
- Jump: Space, W, Up arrow, or Enter

The starter platforms and ground use collision shapes. The character and environment are drawn with simple pixel-style primitives so the project runs without external art assets.

## Current prototype boundaries

- This is the first local 2D personal-territory scene.
- Movement, jumping, collision and camera follow are client-side.
- No account login, cloud sync, D1 writes, inventory persistence, XP, coins or rewards are connected yet.
- Progress is temporary and resets when the game restarts.

See [the client technical design](../../docs/godot-client/TECHNICAL_DESIGN.md) for the planned web/Godot/backend split, and [the sandbox systems engineering plan](../../docs/godot-client/TERRARIA_INSPIRED_SYSTEMS.md) for the original gameplay systems, vertical slice and implementation milestones.
