# MushMind 24px Pixel Art Pipeline

## Art direction

- World grid: 24×24 source pixels per terrain tile.
- Local gameplay remains flat, side-view 2D. Global spherical geography is still shown only through the exploration map.
- Pixel edges use nearest-neighbour texture filtering. The project enables 2D transform pixel snapping to reduce subpixel shimmer.
- Character sprites use a 24px-grid silhouette and are drawn as layered pixel clusters so appearance parts can be recolored without duplicating complete spritesheets.

## Original runtime material atlas

`assets/pixel-art/mushroom_meadow_atlas.svg` is the hand-authored source atlas (216×96). It contains nine materials across four 24×24 variants. `systems/art/pixel_art_library.gd` rasterizes it and substitutes the active biome palette before creating the TileSet:

| Tile ID | Material | Visual treatment |
|---:|---|---|
| 1 | Grass | Green turf cap, soil transition and small grass pixels |
| 2 | Dirt | Earth base with clustered mineral flecks |
| 3 | Stone | Cool rock with fractured highlights |
| 4 | Crystal | Faceted mineral shard over a dark backing |
| 5 | Stone brick | Staggered mortar joints and lit brick faces |
| 6 | Crystal lamp | Luminous crystal mounted on a stone base |
| 7 | Wood | Vertical bark grain |
| 8 | Leaves | Clustered foliage with transparent gaps |
| 9 | Wood planks | Horizontal boards, seams and knots |

The atlas is generated from each biome's existing nine-color palette. The same material identity therefore changes tint across Meadow, Woods, Library, Caverns and Sky Islands without changing block IDs, mining, crafting or save data. A separate grid-aligned backdrop pass adds distant ridge layers and biome-specific silhouettes: forest canopies, archive ruins, cavern crystals and Sky Islands cloud banks.

## Character appearance

The player is drawn as separate visual layers: backpack, face/skin, hair, headwear, coat, arms and boots. The first customization panel exposes four persistent palette choices and two shape choices:

- Skin tone: 4 options.
- Hair color: 5 options.
- Coat color: 5 options.
- Mushroom cap/headwear color: 4 options.
- Hair shape: 3 options.
- Headwear shape: 2 options.

The character controller drives idle, run, jump and fall visual states. Running uses a two-frame pixel-step animation. The appearance dictionary is stored in the existing local world save; older saves without this field retain the default appearance. A dedicated hand-authored character sprite sheet remains a follow-up art milestone.

## In-game controls

- Press **V** or click **CHARACTER • V** in the HUD to open customization.
- Select **Skin**, **Hair**, **Hair style**, **Coat**, **Hat** or **Hat style** to cycle its appearance.
- Changes are saved locally immediately.

## Extending the art pipeline

1. Keep terrain tile source dimensions at 24×24.
2. Add new material IDs and matching atlas cells without changing existing IDs used by saves.
3. Add palette entries to each biome catalog when a new material needs biome-specific tinting.
4. Keep large props and character equipment on a 24px-aligned grid, but allow them to occupy multiple cells.
5. When external art is introduced, record its source and license in this document before shipping it.

## Current boundaries

This is an original hand-authored SVG tile-atlas foundation, not yet a final production-quality game art pack. It currently has four 24×24 variants per material and simple neighborhood-aware selection; a full 47/48-mask autotile set, richer hand-painted biome props/backgrounds, animated character sprite sheets, equipment inventory and per-player cloud-synced appearance remain future work. The current appearance panel changes palettes, not body proportions or a complete wardrobe.
