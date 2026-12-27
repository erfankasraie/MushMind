extends Node2D
## Temporary code-drawn character. Replace with authored sprite sheets later.


func _draw() -> void:
	var outline := Color("#283447")
	var skin := Color("#edbd86")
	var coat := Color("#628f68")
	var mushroom_red := Color("#d95f59")
	var cream := Color("#fff0cf")

	# Backpack and mushroom cap.
	draw_rect(Rect2(5, -2, 8, 12), outline)
	draw_rect(Rect2(6, -3, 7, 5), mushroom_red)
	draw_rect(Rect2(7, -2, 2, 2), cream)

	# Head, hair and body.
	draw_rect(Rect2(-7, -17, 14, 13), outline)
	draw_rect(Rect2(-5, -16, 11, 10), skin)
	draw_rect(Rect2(-7, -19, 14, 4), outline)
	draw_rect(Rect2(-6, -18, 12, 2), Color("#5b463c"))
	draw_rect(Rect2(1, -12, 2, 2), outline)

	draw_rect(Rect2(-8, -4, 16, 15), outline)
	draw_rect(Rect2(-6, -3, 12, 12), coat)
	draw_rect(Rect2(-10, -2, 3, 8), skin)
	draw_rect(Rect2(7, -2, 3, 8), skin)

	# Boots.
	draw_rect(Rect2(-7, 10, 6, 8), outline)
	draw_rect(Rect2(1, 10, 6, 8), outline)
	draw_rect(Rect2(-8, 15, 7, 3), Color("#4c4052"))
	draw_rect(Rect2(1, 15, 7, 3), Color("#4c4052"))
