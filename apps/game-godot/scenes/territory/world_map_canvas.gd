extends Control
class_name WorldMapCanvas

signal biome_pressed(biome_id: StringName)

const NODE_POSITIONS := {
	"mushroom_meadow": Vector2(0.23, 0.55),
	"whispering_woods": Vector2(0.43, 0.31),
	"forgotten_library": Vector2(0.67, 0.47),
	"crystal_caverns": Vector2(0.47, 0.76),
	"sky_islands": Vector2(0.80, 0.22)
}
const NODE_NAMES := {
	"mushroom_meadow":"Mushroom Meadow",
	"whispering_woods":"Whispering Woods",
	"forgotten_library":"Forgotten Library",
	"crystal_caverns":"Crystal Caverns",
	"sky_islands":"Sky Islands"
}
var unlocked: Dictionary = {"mushroom_meadow":true}
var discovered: Dictionary = {}
var current_biome := "mushroom_meadow"
var node_hitboxes: Dictionary = {}

func set_world_state(unlocked_biomes: Dictionary, discovered_points: Dictionary, current_id: StringName) -> void:
	unlocked = unlocked_biomes.duplicate(true)
	discovered = discovered_points.duplicate(true)
	current_biome = String(current_id)
	queue_redraw()

func _draw() -> void:
	node_hitboxes.clear()
	var center := size * 0.5
	var radius := minf(size.x * 0.43, size.y * 0.43)
	draw_circle(center, radius, Color("#142b38"))
	draw_arc(center, radius, 0.0, TAU, 96, Color("#9fc9bd"), 2.0, true)
	for ratio in [0.35, 0.68]:
		draw_arc(center, radius * ratio, 0.0, TAU, 96, Color(0.57,0.78,0.74,0.24), 1.0, true)
	var longitude_a := PackedVector2Array()
	var longitude_b := PackedVector2Array()
	for step in range(49):
		var angle := TAU * float(step) / 48.0
		longitude_a.append(center + Vector2(cos(angle) * radius * 0.42, sin(angle) * radius))
		longitude_b.append(center + Vector2(cos(angle + PI) * radius * 0.42, sin(angle) * radius))
	draw_polyline(longitude_a, Color(0.57,0.78,0.74,0.28), 1.0, true)
	draw_polyline(longitude_b, Color(0.57,0.78,0.74,0.28), 1.0, true)
	var ids := ["mushroom_meadow","whispering_woods","forgotten_library","crystal_caverns","sky_islands"]
	for pair in [["mushroom_meadow","whispering_woods"],["whispering_woods","forgotten_library"],["mushroom_meadow","crystal_caverns"],["forgotten_library","sky_islands"],["crystal_caverns","sky_islands"]]:
		var a: Vector2 = center + Vector2((NODE_POSITIONS[pair[0]].x-0.5)*radius*2.0,(NODE_POSITIONS[pair[0]].y-0.5)*radius*2.0)
		var b: Vector2 = center + Vector2((NODE_POSITIONS[pair[1]].x-0.5)*radius*2.0,(NODE_POSITIONS[pair[1]].y-0.5)*radius*2.0)
		draw_line(a,b,Color(0.72,0.82,0.75,0.30),2.0,true)
	for id in ids:
		var normalized: Vector2 = NODE_POSITIONS[id]
		var point := center + Vector2((normalized.x-0.5)*radius*2.0,(normalized.y-0.5)*radius*2.0)
		var is_unlocked := unlocked.has(id)
		var is_current: bool = current_biome == id
		var point_count := 0
		for discovered_id in discovered:
			if String(discovered[discovered_id]) == id:
				point_count += 1
		var color := Color("#e8c77d") if is_current else (Color("#75c7a1") if is_unlocked else Color("#52636b"))
		draw_circle(point, 11.0 if is_current else 8.0, color)
		draw_arc(point, 13.0 if is_current else 10.0, 0, TAU, 32, Color("#f3f0d7") if is_unlocked else Color("#65747a"), 1.5)
		var label: String = String(NODE_NAMES[id]) if is_unlocked else "Undiscovered"
		draw_string(ThemeDB.fallback_font, point + Vector2(14,-8), label, HORIZONTAL_ALIGNMENT_LEFT, 145, 12, Color("#edf4e9") if is_unlocked else Color("#7d8b8d"))
		if point_count > 0:
			draw_string(ThemeDB.fallback_font, point + Vector2(14,8), "%d discoveries" % point_count, HORIZONTAL_ALIGNMENT_LEFT, 130, 10, Color("#a9cdb7"))
		node_hitboxes[id] = Rect2(point - Vector2(16,16), Vector2(32,32))

func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		for id in node_hitboxes:
			if node_hitboxes[id].has_point(event.position) and unlocked.has(id):
				biome_pressed.emit(StringName(id))
				accept_event()
				return
