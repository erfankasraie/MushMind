# MushMind 24px Pixel Art Pipeline

## Art direction

- World grid: 24×24 source pixels per terrain tile; character frames use 24×48 cells.
- Local gameplay remains flat, side-view 2D. Global spherical geography is still shown only through the exploration map.
- Pixel edges use nearest-neighbour texture filtering. The project enables 2D transform pixel snapping to reduce subpixel shimmer.
- Character art uses 24×48 sprite frames assembled from a hand-authored multi-row SVG sheet. Nearest-neighbour filtering and pixel snapping preserve crisp edges.

## Hand-authored terrain and biome prop atlases

`assets/pixel-art/mushroom_meadow_atlas.svg` is the hand-authored terrain source atlas (216×96). It contains nine materials across four 24×24 variants. `systems/art/pixel_art_library.gd` loads the imported SVG texture and remaps its authored palette for each biome before creating the TileSet:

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

The same material identity changes tint across Meadow, Woods, Library, Caverns and Sky Islands without changing block IDs, mining, crafting or save data. `assets/pixel-art/biome_props_atlas.svg` adds six hand-authored 72×120 prop cells: meadow mushroom, fern/grass tuft, ancient oak, archive arch, crystal cluster and sky bloom. `sandbox_world.gd` places biome-specific prop combinations at deterministic surface coordinates. The distant backdrop uses stepped polygon ridges, pixel highlights and biome-specific silhouettes/cloud layers.

## Collectible material icons

`sandbox_world.gd` creates a dedicated 24×24 pixel icon for each of the nine material drops. The icons use per-material silhouettes and highlight/shadow clusters rather than a generic colored square. They are rendered as nearest-filtered Sprite2D nodes inside collectible Area2D drops, preserving the existing pickup collision and inventory flow. The integration test checks the icon dimensions and verifies that all nine material icon pixel buffers are distinct.

## Character appearance

`assets/pixel-art/adventurer_sprite_sheet.svg` is a hand-authored 120×288 sprite sheet: five motion poses across six appearance rows (three hairstyles × two hat silhouettes). It provides idle, two run frames, jump and fall. `pixel_character.gd` selects the matching 24×48 atlas row and remaps skin, hair, coat and hat palette colors at runtime. The first customization panel exposes four persistent palette choices and two shape choices:

- Skin tone: 4 options.
- Hair color: 5 options.
- Coat color: 5 options.
- Mushroom cap/headwear color: 4 options.
- Hair shape: 3 options.
- Headwear shape: 2 options.

The character controller drives idle, run, jump and fall animations. The appearance dictionary is stored in the existing local world save; older saves without this field retain the default appearance. Hair and hat shape selectors choose distinct hand-authored sprite-sheet rows, so those controls now change the actual silhouette as well as the saved appearance data.

## Mining tools and block damage

The local sandbox now has three automatically selected-by-player tools, cycled with **T** or the HUD button:

- **Pickaxe**: faster against stone, crystal, stone brick and crystal lamps.
- **Axe**: faster against wood, leaves and planks.
- **Shovel**: faster against grass and dirt.

Each tool has an original 24×24 pixel sprite generated from discrete pixel rectangles and is drawn in the adventurer's hand. Holding the mine button triggers a short swing animation at a steady cadence. Correct tools reduce the block's mining duration; mismatched tools remain usable but are slower. The selected tool is stored in the local save.

Mining progress also reveals three branches of pixel-crack lines over the targeted tile. The cracks appear in stages as the mining progress bar fills and disappear immediately when mining stops or the block breaks. Break effects now use material-shaped fragments: faceted diamonds for crystals, narrow splinters for wood, leaf-shaped chips for foliage and irregular stone/soil fragments. Soil and stone-family materials also emit a short dust puff. Effects are grouped under a temporary burst node and clean themselves up after their animation.

## In-game controls

- Press **T** or click **Change tool • T** to cycle Pickaxe, Axe and Shovel.
- Press **V** or click **CHARACTER • V** in the HUD to open customization.
- Select **Skin**, **Hair**, **Hair style**, **Coat**, **Hat** or **Hat style** to cycle its appearance.
- Changes are saved locally immediately.

## Ambient animation and parallax

The sandbox animates lightweight Polygon2D motes with deterministic starting positions and phase offsets. Woods, caverns and sky regions use distinct particle densities and colors. Tall biome props receive subtle sway; crystal props use a generated radial alpha texture for a pulsing glow. Distant landscape silhouettes are redrawn at a throttled cadence and use separate camera-relative movement factors for far, middle and near layers.

## Extending the art pipeline

1. Keep terrain tile source dimensions at 24×24.
2. Add new material IDs and matching atlas cells without changing existing IDs used by saves.
3. Add palette entries to each biome catalog when a new material needs biome-specific tinting.
4. Keep large props and character equipment on a 24px-aligned grid, but allow them to occupy multiple cells.
5. When external art is introduced, record its source and license in this document before shipping it.

## Current boundaries

This is an original hand-authored SVG art foundation, not yet a final production-quality game art pack. Terrain has four 24×24 variants per material and neighborhood-aware exposed-edge selection for grass and dirt. This is a lightweight edge-aware atlas selector, not a full 47/48-mask autotile set. Biome props now sway subtly; ambient motes drift and pulse; crystal props receive animated radial glow sprites. The distant mountain, tree, ruin and cloud layers now move at separate camera-relative rates, with the sun on a slower parallax track. More prop variants and frame animations, richer parallax artwork, complete tool-specific impact frames, equipment inventory and per-player cloud-synced appearance remain future work. The current appearance panel changes palettes, not body proportions or a complete wardrobe.


### Connected terrain edge selection

Grass and dirt now select atlas variants from the four-way neighborhood around each tile. Exposed grass caps keep a continuous top silhouette while ledges receive directional edge variants; dirt reacts to newly exposed left/right faces and open caps. The selector remains deterministic per world seed and cell, and block edits refresh the edited tile plus its four orthogonal neighbors so mining and building update seams immediately. This is a lightweight edge-transition pass over the existing four authored variants, not a full 47/48-mask autotile system.
