extends RefCounted
## Loads the hand-authored 24px SVG atlas and applies the active biome palette.

const ATLAS_PATH := "res://assets/pixel-art/mushroom_meadow_atlas.svg"
const ATLAS_RESOURCE = preload("res://assets/pixel-art/mushroom_meadow_atlas.svg")
const TILE := 24
const COLUMNS := 9
const VARIANTS := 4

static func create_atlas(palette_hex: Array) -> Image:
	var svg := FileAccess.get_file_as_string(ATLAS_RESOURCE.resource_path)
	if svg.is_empty():
		push_error("Missing hand-authored MushMind tile atlas: " + ATLAS_PATH)
		return Image.create(TILE * COLUMNS, TILE * VARIANTS, false, Image.FORMAT_RGBA8)
	for index in range(mini(palette_hex.size(), 9)):
		svg = svg.replace("@C%d@" % index, String(palette_hex[index]))
	var image := Image.new()
	var error := image.load_svg_from_string(svg, 1.0)
	if error != OK:
		push_error("Could not rasterize MushMind tile atlas: %s" % error_string(error))
		return Image.create(TILE * COLUMNS, TILE * VARIANTS, false, Image.FORMAT_RGBA8)
	return image
