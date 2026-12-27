extends Node2D
## Code-drawn placeholder art keeps the first prototype self-contained.
## Final biome art and tile assets will replace these primitives.


func _draw() -> void:
	# Sky and distant landscape.
	draw_rect(Rect2(-2000, -2000, 6000, 2460), Color("#86c7c3"))
	draw_circle(Vector2(930, 105), 34.0, Color("#ffe4a0"))

	draw_colored_polygon(
		PackedVector2Array([
			Vector2(-600, 390), Vector2(-260, 185), Vector2(20, 365),
			Vector2(300, 210), Vector2(650, 390), Vector2(930, 230),
			Vector2(1280, 390), Vector2(1600, 215), Vector2(2050, 390),
			Vector2(2600, 390), Vector2(2600, 470), Vector2(-600, 470)
		]),
		Color("#a4c99b")
	)
	draw_colored_polygon(
		PackedVector2Array([
			Vector2(-600, 430), Vector2(-280, 310), Vector2(120, 425),
			Vector2(480, 300), Vector2(850, 430), Vector2(1220, 320),
			Vector2(1600, 430), Vector2(2050, 315), Vector2(2600, 430),
			Vector2(2600, 470), Vector2(-600, 470)
		]),
		Color("#75ad78")
	)

	# Blocky clouds.
	_draw_cloud(Vector2(180, 115))
	_draw_cloud(Vector2(610, 155))
	_draw_cloud(Vector2(1320, 105))

	# Main ground and 24px tile grid.
	draw_rect(Rect2(-600, 460, 3600, 100), Color("#8a6045"))
	draw_rect(Rect2(-600, 460, 3600, 8), Color("#78ad62"))
	for x in range(-600, 3000, 24):
		draw_line(Vector2(x, 468), Vector2(x, 560), Color("#674b3d"), 1.0)
	for y in range(484, 560, 24):
		draw_line(Vector2(-600, y), Vector2(3000, y), Color("#76513f"), 1.0)

	# Visuals for the two collision platforms in territory.tscn.
	_draw_platform(Rect2(350, 380, 180, 20))
	_draw_platform(Rect2(690, 300, 140, 20))

	# Small decorative mushrooms.
	_draw_mushroom(Vector2(265, 460), Color("#d95f59"))
	_draw_mushroom(Vector2(600, 460), Color("#e0a84f"))
	_draw_mushroom(Vector2(1030, 460), Color("#d95f59"))


func _draw_cloud(origin: Vector2) -> void:
	var cloud := Color("#f5f0d8")
	draw_rect(Rect2(origin.x, origin.y, 52, 16), cloud)
	draw_rect(Rect2(origin.x + 12, origin.y - 10, 26, 12), cloud)
	draw_rect(Rect2(origin.x + 42, origin.y + 5, 20, 11), cloud)


func _draw_platform(rect: Rect2) -> void:
	draw_rect(rect, Color("#78533e"))
	draw_rect(Rect2(rect.position.x, rect.position.y, rect.size.x, 6), Color("#85b96b"))
	draw_line(
		Vector2(rect.position.x, rect.position.y + rect.size.y),
		Vector2(rect.end.x, rect.position.y + rect.size.y),
		Color("#4e453c"),
		2.0
	)


func _draw_mushroom(origin: Vector2, cap_color: Color) -> void:
	draw_rect(Rect2(origin.x - 4, origin.y - 13, 8, 13), Color("#f0dfc0"))
	draw_rect(Rect2(origin.x - 11, origin.y - 19, 22, 8), cap_color)
	draw_rect(Rect2(origin.x - 5, origin.y - 17, 3, 3), Color("#fff1d2"))
	draw_rect(Rect2(origin.x + 4, origin.y - 15, 3, 3), Color("#fff1d2"))
