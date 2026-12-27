extends RefCounted
## Original 24x24 pixel-art atlas generator for MushMind.
## Each material gets a hand-authored pixel pattern tinted by the active biome palette.

const TILE := 24

static func create_atlas(palette_hex: Array, biome_id: StringName) -> Image:
	var image := Image.create(TILE * 9, TILE, false, Image.FORMAT_RGBA8)
	image.fill(Color.TRANSPARENT)
	var palette: Array[Color] = []
	for value in palette_hex:
		palette.append(Color(String(value)))
	for material_id in range(1, 10):
		var origin := Vector2i((material_id - 1) * TILE, 0)
		_draw_material(image, origin, material_id, palette, biome_id)
	return image


static func _draw_material(image: Image, origin: Vector2i, material_id: int, palette: Array[Color], biome_id: StringName) -> void:
	var base: Color = palette[material_id - 1]
	var shadow := base.darkened(0.28)
	var mid := base.darkened(0.10)
	var light := base.lightened(0.22)
	var accent := Color("#fff0cf")
	if material_id == 1:
		_paint_rect(image, origin, Vector2i(0, 0), Vector2i(24, 24), palette[1])
		_paint_rect(image, origin, Vector2i(0, 0), Vector2i(24, 5), shadow)
		_paint_rect(image, origin, Vector2i(0, 1), Vector2i(24, 3), base)
		for x in [2, 7, 13, 19, 22]:
			_paint_rect(image, origin, Vector2i(x, 0), Vector2i(1, 2 + (x % 3)), light)
		for x in [4, 10, 16, 21]:
			_paint_rect(image, origin, Vector2i(x, 8 + (x % 3) * 3), Vector2i(2, 1), shadow)
		_paint_rect(image, origin, Vector2i(3, 16), Vector2i(2, 2), mid)
		_paint_rect(image, origin, Vector2i(17, 20), Vector2i(3, 1), mid)
	elif material_id == 2:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), base)
		for i in range(18):
			var x := (i * 11 + 3) % 22 + 1
			var y := (i * 7 + 5) % 21 + 2
			_paint_rect(image, origin, Vector2i(x, y), Vector2i(1 + i % 3, 1 + i % 2), light if i % 3 == 0 else shadow)
		_paint_rect(image, origin, Vector2i(2, 4), Vector2i(3, 1), mid)
		_paint_rect(image, origin, Vector2i(15, 17), Vector2i(4, 1), mid)
	elif material_id == 3:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), base)
		for i in range(10):
			var x := (i * 13 + 2) % 20 + 1
			var y := (i * 9 + 3) % 20 + 2
			_paint_rect(image, origin, Vector2i(x, y), Vector2i(2 + i % 2, 1 + i % 3), light if i % 2 == 0 else shadow)
		_paint_rect(image, origin, Vector2i(4, 5), Vector2i(5, 1), shadow)
		_paint_rect(image, origin, Vector2i(8, 6), Vector2i(1, 3), shadow)
		_paint_rect(image, origin, Vector2i(15, 15), Vector2i(4, 1), shadow)
	elif material_id == 4:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), shadow)
		_paint_rect(image, origin, Vector2i(3, 16), Vector2i(18, 5), mid)
		_paint_rect(image, origin, Vector2i(7, 8), Vector2i(3, 10), base)
		_paint_rect(image, origin, Vector2i(9, 4), Vector2i(4, 12), light)
		_paint_rect(image, origin, Vector2i(13, 9), Vector2i(4, 9), base)
		_paint_rect(image, origin, Vector2i(10, 4), Vector2i(2, 8), accent)
		_paint_rect(image, origin, Vector2i(15, 11), Vector2i(1, 5), light)
	elif material_id == 5:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), base)
		for y in [0, 11, 23]:
			_paint_rect(image, origin, Vector2i(0, y), Vector2i(24, 1), shadow)
		for x in [0, 12, 23]:
			_paint_rect(image, origin, Vector2i(x, 0), Vector2i(1, 11), shadow)
		_paint_rect(image, origin, Vector2i(5, 3), Vector2i(5, 1), light)
		_paint_rect(image, origin, Vector2i(16, 14), Vector2i(5, 1), light)
		_paint_rect(image, origin, Vector2i(2, 18), Vector2i(3, 1), mid)
	elif material_id == 6:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), shadow)
		_paint_rect(image, origin, Vector2i(4, 17), Vector2i(16, 4), mid)
		_paint_rect(image, origin, Vector2i(8, 7), Vector2i(8, 11), base)
		_paint_rect(image, origin, Vector2i(10, 3), Vector2i(4, 13), light)
		_paint_rect(image, origin, Vector2i(11, 4), Vector2i(2, 7), accent)
		_paint_rect(image, origin, Vector2i(3, 21), Vector2i(18, 1), light)
	elif material_id == 7:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), base)
		for x in [3, 9, 16, 21]:
			_paint_rect(image, origin, Vector2i(x, 0), Vector2i(1, 24), shadow)
		_paint_rect(image, origin, Vector2i(5, 3), Vector2i(2, 17), light)
		_paint_rect(image, origin, Vector2i(13, 8), Vector2i(2, 12), mid)
		_paint_rect(image, origin, Vector2i(18, 4), Vector2i(1, 7), light)
	elif material_id == 8:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), Color.TRANSPARENT)
		for i in range(24):
			var x := (i * 7 + 2) % 21 + 1
			var y := (i * 11 + 3) % 20 + 2
			_paint_rect(image, origin, Vector2i(x, y), Vector2i(2 + i % 3, 2), light if i % 4 == 0 else base)
		_paint_rect(image, origin, Vector2i(7, 8), Vector2i(8, 7), mid)
		_paint_rect(image, origin, Vector2i(10, 9), Vector2i(3, 2), light)
	elif material_id == 9:
		image.fill_rect(Rect2i(origin, Vector2i(24, 24)), base)
		for y in [0, 8, 16, 23]:
			_paint_rect(image, origin, Vector2i(0, y), Vector2i(24, 1), shadow)
		for x in [6, 18]:
			_paint_rect(image, origin, Vector2i(x, 1), Vector2i(1, 6), mid)
		for x in [11, 22]:
			_paint_rect(image, origin, Vector2i(x, 9), Vector2i(1, 6), mid)
		_paint_rect(image, origin, Vector2i(3, 3), Vector2i(2, 1), light)
		_paint_rect(image, origin, Vector2i(14, 11), Vector2i(2, 1), light)


static func _paint_rect(image: Image, origin: Vector2i, offset: Vector2i, size: Vector2i, color: Color) -> void:
	var start := origin + offset
	for y in range(size.y):
		for x in range(size.x):
			var point := start + Vector2i(x, y)
			if point.x >= 0 and point.y >= 0 and point.x < image.get_width() and point.y < image.get_height():
				image.set_pixel(point.x, point.y, color)
