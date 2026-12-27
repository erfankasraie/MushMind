extends RefCounted
## Loads the hand-authored 24px SVG atlas and remaps its nine authored palette colors.

const ATLAS_RESOURCE = preload("res://assets/pixel-art/mushroom_meadow_atlas.svg")
const TILE := 24
const COLUMNS := 9
const VARIANTS := 4
const SOURCE_PALETTE := [
	"#75ad62", "#a87955", "#78828b", "#64d2df", "#9aa2a8",
	"#b5f7f1", "#95613d", "#5d9c58", "#c08a57"
]

static func create_atlas(palette_hex: Array) -> Image:
	var image: Image = ATLAS_RESOURCE.get_image().duplicate()
	if image.is_empty():
		push_error("Could not load the hand-authored MushMind tile atlas.")
		return Image.create(TILE * COLUMNS, TILE * VARIANTS, false, Image.FORMAT_RGBA8)
	var source_colors: Array[Color] = []
	var target_colors: Array[Color] = []
	for index in range(9):
		source_colors.append(Color(SOURCE_PALETTE[index]))
		target_colors.append(Color(String(palette_hex[index])) if index < palette_hex.size() else source_colors[index])
	for y in range(image.get_height()):
		for x in range(image.get_width()):
			var pixel: Color = image.get_pixel(x, y)
			for index in range(9):
				if pixel.is_equal_approx(source_colors[index]):
					image.set_pixel(x, y, target_colors[index])
					break
	return image
