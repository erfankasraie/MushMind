extends Node2D
## Layered 24px-grid pixel character with runtime appearance customization.

const SKIN_TONES := [Color("#edbd86"), Color("#f5d5b5"), Color("#b97850"), Color("#70452f")]
const HAIR_COLORS := [Color("#49352f"), Color("#d8a34e"), Color("#a94f43"), Color("#343b50"), Color("#d7d0b8")]
const COAT_COLORS := [Color("#628f68"), Color("#527fa5"), Color("#b85f63"), Color("#8b6aab"), Color("#d19a4c")]
const HAT_COLORS := [Color("#d95f59"), Color("#4b9b83"), Color("#6688bd"), Color("#d7a94c")]
const PART_LABELS := {
	"skin": ["Warm", "Light", "Copper", "Deep"],
	"hair": ["Chestnut", "Golden", "Rust", "Midnight", "Silver"],
	"coat": ["Meadow", "Ocean", "Berry", "Violet", "Amber"],
	"hat": ["Mushroom red", "Fern", "Sky", "Honey"],
	"hair_style": ["Short", "Side swept", "Long"],
	"hat_style": ["Mushroom cap", "Trail hat"]
}

var appearance := {"skin": 0, "hair": 0, "coat": 0, "hat": 0, "hair_style": 0, "hat_style": 0}
var motion_state := "idle"
var _animation_time := 0.0
var _walk_frame := 0


func _process(delta: float) -> void:
	if motion_state == "run":
		_animation_time += delta
		var next_frame := int(floor(_animation_time / 0.14)) % 2
		if next_frame != _walk_frame:
			_walk_frame = next_frame
			queue_redraw()
	else:
		_animation_time = 0.0
		if _walk_frame != 0:
			_walk_frame = 0
			queue_redraw()


func set_motion_state(state: String) -> void:
	if motion_state != state:
		motion_state = state
		queue_redraw()


func set_appearance(part: String, index: int) -> void:
	if not PART_LABELS.has(part):
		return
	var choices: Array = PART_LABELS[part]
	appearance[part] = posmod(index, choices.size())
	queue_redraw()


func cycle_appearance(part: String) -> void:
	if not PART_LABELS.has(part):
		return
	set_appearance(part, int(appearance.get(part, 0)) + 1)


func appearance_label(part: String) -> String:
	if not PART_LABELS.has(part):
		return part.capitalize()
	var choices: Array = PART_LABELS[part]
	return String(choices[int(appearance.get(part, 0))])


func get_appearance_data() -> Dictionary:
	return appearance.duplicate(true)


func apply_appearance_data(data: Dictionary) -> void:
	for part in PART_LABELS:
		if data.has(part):
			set_appearance(part, int(data[part]))


func _draw() -> void:
	var outline := Color("#283447")
	var skin: Color = SKIN_TONES[int(appearance.skin)]
	var hair: Color = HAIR_COLORS[int(appearance.hair)]
	var coat: Color = COAT_COLORS[int(appearance.coat)]
	var hat: Color = HAT_COLORS[int(appearance.hat)]
	var boot := Color("#4c4052")
	var step := -1 if _walk_frame == 0 else 1
	var left_leg := step * 2 if motion_state == "run" else 0
	var right_leg := -step * 2 if motion_state == "run" else 0
	if motion_state == "jump":
		left_leg = -2
		right_leg = 2
	elif motion_state == "fall":
		left_leg = 2
		right_leg = 2

	# Backpack, visible behind the body.
	draw_rect(Rect2(5, -5, 8, 14), outline)
	draw_rect(Rect2(6, -4, 6, 11), Color("#95613d"))
	draw_rect(Rect2(7, -3, 4, 2), Color("#c08a57"))

	# Head silhouette, face and hair.
	draw_rect(Rect2(-8, -22, 16, 16), outline)
	draw_rect(Rect2(-6, -20, 12, 12), skin)
	draw_rect(Rect2(-6, -21, 12, 3), hair)
	draw_rect(Rect2(-7, -18, 3, 5), hair)
	if int(appearance.hair_style) == 1:
		draw_rect(Rect2(-7, -23, 14, 3), hair)
		draw_rect(Rect2(4, -18, 3, 5), hair)
	elif int(appearance.hair_style) == 2:
		draw_rect(Rect2(-7, -22, 14, 4), hair)
		draw_rect(Rect2(-8, -19, 4, 7), hair)
	draw_rect(Rect2(2, -14, 2, 2), outline)
	draw_rect(Rect2(1, -10, 3, 1), Color("#b96d66"))

	# Mushroom cap / headwear with four selectable palettes.
	if int(appearance.hat_style) == 0:
		draw_rect(Rect2(-10, -25, 20, 4), outline)
		draw_rect(Rect2(-8, -29, 16, 5), outline)
		draw_rect(Rect2(-8, -28, 16, 4), hat)
		draw_rect(Rect2(-4, -27, 3, 2), Color("#fff0cf"))
		draw_rect(Rect2(4, -27, 2, 2), Color("#fff0cf"))
	else:
		draw_rect(Rect2(-9, -25, 18, 4), outline)
		draw_rect(Rect2(-6, -29, 12, 5), hat)
		draw_rect(Rect2(-2, -30, 4, 2), hat.lightened(0.2))

	# Coat, collar and arms.
	draw_rect(Rect2(-9, -7, 18, 16), outline)
	draw_rect(Rect2(-7, -6, 14, 13), coat)
	draw_rect(Rect2(-2, -6, 4, 4), coat.lightened(0.22))
	draw_rect(Rect2(-11, -5, 4, 10), outline)
	draw_rect(Rect2(-10, -4, 2, 8), skin)
	draw_rect(Rect2(7, -5, 4, 10), outline)
	draw_rect(Rect2(8, -4, 2, 8), skin)
	draw_rect(Rect2(2, -1, 2, 2), Color("#f4d48a"))

	# Boots animate in two crisp pixel steps.
	draw_rect(Rect2(-7 + left_leg, 8, 6, 9), outline)
	draw_rect(Rect2(1 + right_leg, 8, 6, 9), outline)
	draw_rect(Rect2(-8 + left_leg, 14, 7, 3), boot)
	draw_rect(Rect2(right_leg, 14, 7, 3), boot)
