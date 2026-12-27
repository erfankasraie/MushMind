extends Node2D
## Hand-authored 24x48 adventurer sprite sheet with palette-remapped customization.

const CHARACTER_ATLAS = preload("res://assets/pixel-art/adventurer_sprite_sheet.svg")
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
const SOURCE_SKIN := Color("#edbd86")
const SOURCE_HAIR := Color("#49352f")
const SOURCE_COAT := Color("#628f68")
const SOURCE_HAT := Color("#d95f59")

var appearance := {"skin": 0, "hair": 0, "coat": 0, "hat": 0, "hair_style": 0, "hat_style": 0}
var motion_state := "idle"
var _animated_sprite: AnimatedSprite2D


func _ready() -> void:
	_animated_sprite = AnimatedSprite2D.new()
	_animated_sprite.name = "AdventurerSprite"
	_animated_sprite.position = Vector2(0, -6)
	_animated_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	add_child(_animated_sprite)
	_refresh_sprite_sheet()


func set_motion_state(state: String) -> void:
	if not ["idle", "run", "jump", "fall"].has(state):
		state = "idle"
	if motion_state == state:
		return
	motion_state = state
	if is_instance_valid(_animated_sprite) and _animated_sprite.sprite_frames.has_animation(state):
		_animated_sprite.play(state)


func set_appearance(part: String, index: int) -> void:
	if not PART_LABELS.has(part):
		return
	var choices: Array = PART_LABELS[part]
	appearance[part] = posmod(index, choices.size())
	if is_instance_valid(_animated_sprite):
		_refresh_sprite_sheet()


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
			appearance[part] = posmod(int(data[part]), PART_LABELS[part].size())
	if is_instance_valid(_animated_sprite):
		_refresh_sprite_sheet()


func _refresh_sprite_sheet() -> void:
	var image: Image = CHARACTER_ATLAS.get_image().duplicate()
	if image.is_empty():
		push_error("Could not load the hand-authored adventurer sprite sheet.")
		return
	var replacements := [
		{"source": SOURCE_SKIN, "target": SKIN_TONES[int(appearance.skin)]},
		{"source": SOURCE_HAIR, "target": HAIR_COLORS[int(appearance.hair)]},
		{"source": SOURCE_COAT, "target": COAT_COLORS[int(appearance.coat)]},
		{"source": SOURCE_HAT, "target": HAT_COLORS[int(appearance.hat)]}
	]
	for y in range(image.get_height()):
		for x in range(image.get_width()):
			var pixel: Color = image.get_pixel(x, y)
			for replacement in replacements:
				if pixel.is_equal_approx(replacement.source):
					image.set_pixel(x, y, replacement.target)
					break
	var sheet_texture := ImageTexture.create_from_image(image)
	var frames := SpriteFrames.new()
	frames.remove_animation("default")
	for animation in ["idle", "run", "jump", "fall"]:
		frames.add_animation(animation)
	frames.set_animation_speed("idle", 1.0)
	frames.set_animation_speed("run", 9.0)
	frames.set_animation_speed("jump", 1.0)
	frames.set_animation_speed("fall", 1.0)
	frames.set_animation_loop("idle", true)
	frames.set_animation_loop("run", true)
	frames.set_animation_loop("jump", false)
	frames.set_animation_loop("fall", true)
	var style_row := int(appearance.hair_style) * 2 + int(appearance.hat_style)
	_add_frame(frames, "idle", sheet_texture, 0, style_row)
	_add_frame(frames, "run", sheet_texture, 1, style_row)
	_add_frame(frames, "run", sheet_texture, 2, style_row)
	_add_frame(frames, "jump", sheet_texture, 3, style_row)
	_add_frame(frames, "fall", sheet_texture, 4, style_row)
	_animated_sprite.sprite_frames = frames
	_animated_sprite.play(motion_state)


func _add_frame(frames: SpriteFrames, animation: String, texture: Texture2D, index: int, style_row: int) -> void:
	var frame_texture := AtlasTexture.new()
	frame_texture.atlas = texture
	frame_texture.region = Rect2(index * 24, style_row * 48, 24, 48)
	frames.add_frame(animation, frame_texture)
