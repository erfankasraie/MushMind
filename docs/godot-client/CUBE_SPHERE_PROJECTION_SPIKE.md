# Cube-sphere projection spike

Status: experimental comparison only. No production projection has been selected.

## Confirmed product architecture

MushMind uses a global cube-sphere address space and separate square local gameplay patches. Local gameplay remains 2D TileMap/Pixel Art. The mapping between these layers must preserve stable region IDs and continuous travel across face boundaries.

## Candidates

### Normalized cube

Construct a point on one cube face from face-local coordinates (u, v), then normalize it onto the sphere.

Advantages: simple, inexpensive, straightforward to debug.

Trade-offs: angular and area distortion vary across each face; local patch scale changes with position unless compensated.

### Spherified cube

Apply a nonlinear cube-to-sphere transform before normalization. The experimental implementation uses a common spherified-cube formula.

Advantages: generally more even surface-area distribution than naïve cube normalization.

Trade-offs: more complex inverse mapping and neighbor calculations; still requires measured distortion and continuity checks; does not eliminate distortion inside local square patches.

## Implemented in this spike

- Forward mapping for all six cube faces.
- Two candidate projection modes.
- Headless checks for unit-length output, face-center orientation and repeatability.

## Deliberately not implemented

- Production global cell IDs.
- Inverse direction-to-face/UV mapping.
- Cross-face neighbor traversal.
- Tangent-frame continuity and camera orientation.
- Mapping a local 64x64 gameplay chunk onto the global surface.
- Persistence schema or server APIs.

## Next validation

Run on Godot 4.8:

```bash
godot --headless --path apps/game-godot --script res://tests/test_cube_sphere_projection.gd
```

Then measure face-area distribution, local scale distortion, all 12 edge transitions, tangent-frame rotation and inverse mapping round-trip error.

Only after these measurements should a production projection be selected.