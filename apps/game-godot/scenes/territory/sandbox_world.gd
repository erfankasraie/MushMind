extends Node2D
## Flat, side-view 2D sandbox. Global spherical geography is intentionally outside this scene.
## Local region coordinates are square; the starter region streams in 64x64 logical chunks.

const InventoryScript = preload("res://systems/inventory/local_inventory.gd")
const PlayerScene = preload("res://scenes/player/player.tscn")
const BiomeCatalogScript = preload("res://systems/world/biome_catalog.gd")
const ExplorationStateScript = preload("res://systems/world/exploration_state.gd")
const WorldMapCanvasScript = preload("res://scenes/territory/world_map_canvas.gd")
const PixelArtLibraryScript = preload("res://systems/art/pixel_art_library.gd")
const BIOME_PROP_ATLAS = preload("res://assets/pixel-art/biome_props_atlas.svg")

const TILE_SIZE := 24
const CHUNK_SIZE := 64
const CHUNK_COUNT_X := 8
const CHUNK_COUNT_Y := 2
const WORLD_WIDTH := CHUNK_SIZE * CHUNK_COUNT_X
const WORLD_HEIGHT := CHUNK_SIZE * CHUNK_COUNT_Y
const ATLAS_SOURCE_ID := 0
const SAVE_PATH := "user://mushmind_sandbox_save.json"

const AIR := 0
const GRASS := 1
const DIRT := 2
const STONE := 3
const CRYSTAL := 4
const STONE_BRICK := 5
const CRYSTAL_LAMP := 6
const WOOD := 7
const LEAVES := 8
const WOOD_PLANK := 9
const TOOL_DEFINITIONS := [
	{"id": &"pickaxe", "label": "Pickaxe", "hint": "Stone / crystal", "color": Color("#aeb9c3")},
	{"id": &"axe", "label": "Axe", "hint": "Wood / leaves", "color": Color("#d18a50")},
	{"id": &"shovel", "label": "Shovel", "hint": "Grass / dirt", "color": Color("#c4a16b")}
]

const BLOCKS := {
	"grass": {"tile": GRASS, "color": Color("#75ad62"), "hardness": 0.35},
	"dirt": {"tile": DIRT, "color": Color("#a87955"), "hardness": 0.45},
	"stone": {"tile": STONE, "color": Color("#78828b"), "hardness": 1.1},
	"crystal": {"tile": CRYSTAL, "color": Color("#64d2df"), "hardness": 1.5},
	"stone_brick": {"tile": STONE_BRICK, "color": Color("#9aa2a8"), "hardness": 1.25},
	"crystal_lamp": {"tile": CRYSTAL_LAMP, "color": Color("#b5f7f1"), "hardness": 0.8},
	"wood": {"tile": WOOD, "color": Color("#95613d"), "hardness": 0.65},
	"leaves": {"tile": LEAVES, "color": Color("#5d9c58"), "hardness": 0.25},
	"wood_plank": {"tile": WOOD_PLANK, "color": Color("#c08a57"), "hardness": 0.5}
}
const TILE_TO_ITEM := {
	GRASS: &"grass", DIRT: &"dirt", STONE: &"stone", CRYSTAL: &"crystal",
	STONE_BRICK: &"stone_brick", CRYSTAL_LAMP: &"crystal_lamp",
	WOOD: &"wood", LEAVES: &"leaves", WOOD_PLANK: &"wood_plank"
}
const RECIPES := {
	"stone_brick": {"cost": {&"stone": 2}, "output": &"stone_brick", "amount": 1, "label": "Stone brick"},
	"crystal_lamp": {"cost": {&"crystal": 3, &"stone": 1}, "output": &"crystal_lamp", "amount": 1, "label": "Crystal lamp"},
	"wood_plank": {"cost": {&"wood": 2}, "output": &"wood_plank", "amount": 2, "label": "Wood planks"}
}
const CHEST_DATA := [
	{"id": "meadow_chest", "x": 28, "tier": 1, "question": "Which process converts atmospheric nitrogen into forms plants can use?", "options": ["Nitrogen fixation", "Photosynthesis", "Transpiration"], "answer": 0, "reward": &"crystal", "amount": 2},
	{"id": "deep_chest", "x": 94, "depth": 18, "tier": 2, "question": "A radioactive isotope has a half-life of 10 years. What fraction remains after 20 years?", "options": ["One half", "One quarter", "One eighth"], "answer": 1, "reward": &"stone", "amount": 18},
	{"id": "crystal_chest", "x": 164, "depth": 38, "tier": 3, "question": "What balances a star's inward gravitational pull during stable main-sequence fusion?", "options": ["Magnetic levitation", "Radiation and gas pressure gradients", "Centrifugal force alone"], "answer": 1, "reward": &"crystal", "amount": 8},
	{"id": "archive_chest", "x": 300, "depth": 60, "tier": 4, "question": "For a real symmetric matrix, eigenvectors belonging to distinct eigenvalues are:", "options": ["Orthogonal", "Always parallel", "Always equal in length"], "answer": 0, "reward": &"crystal", "amount": 12},
	{"id": "ancient_chest", "x": 460, "depth": 88, "tier": 5, "question": "At constant temperature and volume, which thermodynamic potential is minimized at equilibrium?", "options": ["Enthalpy", "Helmholtz free energy", "Gibbs free energy"], "answer": 1, "reward": &"crystal", "amount": 20}
]

var save_path := SAVE_PATH
var world_seed := 41721
var current_biome_id: StringName = &"mushroom_meadow"
var exploration_state
var biome_world_edits: Dictionary = {}
var biome_player_positions: Dictionary = {}
var map_panel: PanelContainer
var map_canvas
var map_status_label: Label
var discovery_nodes: Dictionary = {}
var terrain: TileMapLayer
var player: CharacterBody2D
var inventory: LocalInventory
var world_edits: Dictionary = {}
var active_chunks: Dictionary = {}
var last_player_chunk := Vector2i(-999, -999)
var drops: Array[Area2D] = []
var selected_item: StringName = &"dirt"
var target_cell := Vector2i.ZERO
var target_valid := false
var hud_label: Label
var hotbar_label: Label
var hotbar_buttons: Array[Button] = []
var target_preview: Polygon2D
var status_label: Label
var mining_cell := Vector2i(-999, -999)
var mining_elapsed := 0.0
var mining_progress: ProgressBar
var tool_label: Label
var selected_tool_index := 0
var tool_swing_cooldown := 0.0
var mining_crack_overlay: Node2D
var mining_crack_lines: Array[Line2D] = []
var save_notice := ""
var save_notice_time := 0.0
var autosave_elapsed := 0.0
var visual_elapsed := 0.0
var crafting_panel: PanelContainer
var customization_panel: PanelContainer
var customization_buttons: Dictionary = {}
var craft_buttons: Dictionary = {}
var quiz_panel: PanelContainer
var quiz_question_label: Label
var quiz_feedback_label: Label
var active_chest_id := ""
var opened_chests: Dictionary = {}
var chest_nodes: Dictionary = {}
var chest_room_centers: Array[Vector2i] = []
var biome_prop_nodes: Array[Sprite2D] = []
var ambient_motes: Array[Polygon2D] = []
var crystal_glows: Array[Sprite2D] = []
var crystal_glow_texture: Texture2D
var landscape_redraw_elapsed := 0.0


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_PAUSED:
		save_world(false)


func _ready() -> void:
	exploration_state = ExplorationStateScript.new()
	current_biome_id = exploration_state.current_biome_id
	inventory = InventoryScript.new()
	inventory.changed.connect(_refresh_hud)
	inventory.add_item(&"grass", 12)
	inventory.add_item(&"dirt", 30)
	inventory.add_item(&"stone", 16)
	_cache_chest_rooms()
	_create_terrain()
	_generate_world()
	_create_biome_props()
	_create_ambient_particles()
	_create_boundaries()
	player = PlayerScene.instantiate() as CharacterBody2D
	add_child(player)
	player.z_index = 2
	player.global_position = Vector2(8 * TILE_SIZE, _surface_y(8) * TILE_SIZE - 16)
	_refresh_active_chunks(true)
	_create_chests()
	_create_discovery_markers()
	_load_world()
	_create_target_preview()
	_create_hud()
	_refresh_hud()
	queue_redraw()


func _process(delta: float) -> void:
	if not is_instance_valid(player):
		return
	visual_elapsed += delta
	landscape_redraw_elapsed += delta
	if landscape_redraw_elapsed >= 0.08:
		landscape_redraw_elapsed = 0.0
		queue_redraw()
	for prop in biome_prop_nodes:
		if not is_instance_valid(prop):
			continue
		var kind := int(prop.get_meta("kind", -1))
		var phase := float(prop.get_meta("phase", 0.0))
		if kind == 1 or kind == 5:
			prop.rotation = sin(visual_elapsed * 1.35 + phase) * 0.035
		elif kind == 2:
			prop.rotation = sin(visual_elapsed * 0.65 + phase) * 0.012
	for mote in ambient_motes:
		if not is_instance_valid(mote):
			continue
		var origin: Vector2 = mote.get_meta("origin", mote.position)
		var phase := float(mote.get_meta("phase", 0.0))
		var drift := float(mote.get_meta("drift", 8.0))
		mote.position = origin + Vector2(sin(visual_elapsed * 0.55 + phase) * drift, sin(visual_elapsed * 1.2 + phase) * 12.0)
		var mote_tint := mote.color
		mote_tint.a = 0.24 + (sin(visual_elapsed * 1.8 + phase) + 1.0) * 0.28
		mote.color = mote_tint
	for glow in crystal_glows:
		if not is_instance_valid(glow):
			continue
		var phase := float(glow.get_meta("phase", 0.0))
		var pulse := 0.88 + (sin(visual_elapsed * 2.2 + phase) + 1.0) * 0.16
		glow.scale = Vector2.ONE * pulse
		var glow_tint := glow.modulate
		glow_tint.a = 0.34 + (sin(visual_elapsed * 2.2 + phase) + 1.0) * 0.18
		glow.modulate = glow_tint
	for drop in drops:
		if is_instance_valid(drop):
			var origin_y := float(drop.get_meta("bob_origin_y", drop.position.y))
			var phase := float(drop.get_meta("bob_phase", 0.0))
			drop.position.y = origin_y + sin(visual_elapsed * 2.6 + phase) * 4.0
	autosave_elapsed += delta
	if autosave_elapsed >= 30.0:
		save_world(false)
		autosave_elapsed = 0.0
	var player_cell := terrain.local_to_map(terrain.to_local(player.global_position))
	var player_chunk := _chunk_for_cell(player_cell)
	if player_chunk != last_player_chunk:
		_refresh_active_chunks()
	_check_exploration_discoveries()
	var mouse_local := terrain.to_local(get_global_mouse_position())
	target_cell = terrain.local_to_map(mouse_local)
	target_valid = _in_bounds(target_cell) and _in_reach(target_cell)
	_update_preview()
	if Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) and target_valid:
		if mining_cell != target_cell:
			mining_cell = target_cell
			mining_elapsed = 0.0
			tool_swing_cooldown = 0.0
		var tile_id := get_block(target_cell)
		if tile_id != AIR:
			var hardness := get_mining_duration(tile_id)
			mining_elapsed += delta
			tool_swing_cooldown -= delta
			if tool_swing_cooldown <= 0.0:
				_start_tool_swing()
				tool_swing_cooldown = 0.38
			_update_mining_cracks(clampf(mining_elapsed / hardness, 0.0, 1.0))
			if mining_progress:
				mining_progress.value = clampf(mining_elapsed / hardness * 100.0, 0.0, 100.0)
			if mining_elapsed >= hardness:
				mine_block(target_cell)
				mining_cell = Vector2i(-999, -999)
				mining_elapsed = 0.0
				_update_mining_cracks(0.0)
	else:
		mining_cell = Vector2i(-999, -999)
		mining_elapsed = 0.0
		tool_swing_cooldown = 0.0
		_update_mining_cracks(0.0)
		if mining_progress:
			mining_progress.value = 0.0
	if save_notice_time > 0.0:
		save_notice_time -= delta
		if save_notice_time <= 0.0 and status_label:
			status_label.text = "A/D move • Space jump • LMB mine • RMB build • T tool • 1–9 hotbar • C craft • E chest • M map • F5 save"


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_RIGHT:
			if target_valid:
				place_block(target_cell, selected_item)
			get_viewport().set_input_as_handled()
	if event is InputEventKey and event.pressed and not event.echo:
		match event.physical_keycode:
			KEY_1: select_item(&"grass")
			KEY_2: select_item(&"dirt")
			KEY_3: select_item(&"stone")
			KEY_4: select_item(&"crystal")
			KEY_5: select_item(&"stone_brick")
			KEY_6: select_item(&"crystal_lamp")
			KEY_7: select_item(&"wood")
			KEY_8: select_item(&"leaves")
			KEY_9: select_item(&"wood_plank")
			KEY_T: _cycle_tool()
			KEY_C: _toggle_crafting()
			KEY_V: _toggle_character_customization()
			KEY_M: _toggle_world_map()
			KEY_E: _interact_with_nearest_chest()
			KEY_F5: save_world()
			KEY_F9: load_world()


func _draw() -> void:
	var sky_color := Color("#8bcbd0")
	match current_biome_id:
		&"whispering_woods": sky_color = Color("#587f78")
		&"forgotten_library": sky_color = Color("#b39a79")
		&"crystal_caverns": sky_color = Color("#263b56")
		&"sky_islands": sky_color = Color("#91c8e5")
	draw_rect(Rect2(-10000, -2000, 30000, 5000), sky_color)
	var sun_color := Color("#ffe4a0") if current_biome_id != &"crystal_caverns" else Color("#70d8e6")
	var camera := get_viewport().get_camera_2d()
	var camera_x := camera.global_position.x if camera else 0.0
	var sun_x := camera_x * 0.82 + 900.0
	# The sun moves more slowly than the camera, matching the distant parallax layers.
	draw_rect(Rect2(sun_x - 42, 68, 84, 84), Color(sun_color, 0.10))
	draw_rect(Rect2(sun_x - 30, 80, 60, 60), Color(sun_color, 0.18))
	draw_rect(Rect2(sun_x - 18, 92, 36, 36), sun_color.lightened(0.08))
	draw_rect(Rect2(sun_x - 12, 98, 24, 24), Color("#fff3c9"))
	_draw_distant_landscape()
	if current_biome_id == &"mushroom_meadow":
		for x in range(90, WORLD_WIDTH * TILE_SIZE, 520):
			draw_rect(Rect2(x, 105 + (x % 3) * 22, 72, 18), Color("#eff2d8"))
			draw_rect(Rect2(x + 16, 88 + (x % 3) * 22, 40, 20), Color("#eff2d8"))
		for x in range(120, WORLD_WIDTH * TILE_SIZE, 624):
			var cloud_y := 128 + posmod(int(x / 24), 4) * 24
			draw_rect(Rect2(x, cloud_y, 120, 12), Color(0.94, 0.96, 0.86, 0.55))
			draw_rect(Rect2(x + 24, cloud_y - 12, 72, 12), Color(0.98, 0.98, 0.91, 0.68))
	elif current_biome_id == &"crystal_caverns":
		for x in range(80, WORLD_WIDTH * TILE_SIZE, 360):
			draw_circle(Vector2(x, 150 + (x % 4) * 28), 4.0, Color("#8de8f1"))
	elif current_biome_id == &"sky_islands":
		for x in range(80, WORLD_WIDTH * TILE_SIZE, 430):
			draw_circle(Vector2(x, 100 + (x % 3) * 35), 26.0, Color(0.93,0.97,1.0,0.62))


func _draw_distant_landscape() -> void:
	var camera := get_viewport().get_camera_2d()
	var camera_x := camera.global_position.x if camera else (player.global_position.x if is_instance_valid(player) else 0.0)
	var far_color := Color("#6f9f91")
	var middle_color := Color("#82b4a0")
	var near_color := Color("#a5c5a0")
	match current_biome_id:
		&"whispering_woods":
			far_color = Color("#294d43")
			middle_color = Color("#365f4d")
			near_color = Color("#527b57")
		&"forgotten_library":
			far_color = Color("#6f6658")
			middle_color = Color("#95816a")
			near_color = Color("#b09a78")
		&"crystal_caverns":
			far_color = Color("#17263d")
			middle_color = Color("#263b57")
			near_color = Color("#36536b")
		&"sky_islands":
			far_color = Color("#6995b8")
			middle_color = Color("#8ab6d0")
			near_color = Color("#b3d5e4")
	var first_world_x := floori((camera_x - 2400.0) / 288.0) * 288
	for index in range(20):
		var world_x := first_world_x + index * 288
		var far_x := world_x + camera_x * 0.78
		var peak := 300 - posmod(index * 37 + 12, 6) * 24
		var far_points := PackedVector2Array([
			Vector2(far_x, 470), Vector2(far_x, peak + 72), Vector2(far_x + 48, peak + 48),
			Vector2(far_x + 96, peak), Vector2(far_x + 144, peak + 24),
			Vector2(far_x + 192, peak - 24), Vector2(far_x + 240, peak + 36),
			Vector2(far_x + 288, peak + 72), Vector2(far_x + 288, 470)
		])
		draw_colored_polygon(far_points, far_color)
		var mid_x := world_x + camera_x * 0.52
		var mid_y := peak + 120 + posmod(index * 19, 3) * 24
		var mid_points := PackedVector2Array([
			Vector2(mid_x, 490), Vector2(mid_x, mid_y + 48), Vector2(mid_x + 48, mid_y + 24),
			Vector2(mid_x + 96, mid_y), Vector2(mid_x + 144, mid_y + 24),
			Vector2(mid_x + 192, mid_y - 12), Vector2(mid_x + 240, mid_y + 24),
			Vector2(mid_x + 288, mid_y + 48), Vector2(mid_x + 288, 490)
		])
		draw_colored_polygon(mid_points, middle_color)
		draw_rect(Rect2(mid_x + 24, mid_y + 48, 240, 12), near_color)
		for fleck in range(3):
			var fx := mid_x + 36 + posmod(index * 13 + fleck * 47, 210)
			var fy := peak + 54 + posmod(index * 7 + fleck * 19, 42)
			draw_rect(Rect2(fx, fy, 12, 4), near_color.darkened(0.08))
	var near_x_offset := camera_x * 0.24
	match current_biome_id:
		&"mushroom_meadow":
			for index in range(12):
				var x := first_world_x + index * 480 + near_x_offset
				var hill_y := 300 + posmod(index * 3, 4) * 18
				draw_rect(Rect2(x, hill_y, 144, 12), Color("#9fbd91"))
				draw_rect(Rect2(x + 24, hill_y - 12, 96, 12), Color("#b8c99a"))
		&"whispering_woods":
			for index in range(18):
				var x := first_world_x + index * 336 + near_x_offset
				var tree_y := 390 - posmod(index * 7, 4) * 12
				draw_rect(Rect2(x + 48, tree_y - 156, 24, 156), Color("#453d35"))
				draw_rect(Rect2(x + 12, tree_y - 180, 96, 48), Color("#244f3d"))
				draw_rect(Rect2(x + 24, tree_y - 204, 72, 48), Color("#39764b"))
				draw_rect(Rect2(x + 36, tree_y - 192, 24, 12), Color("#69a65d"))
				draw_rect(Rect2(x + 12, tree_y - 144, 24, 12), Color("#4d8c50"))
		&"forgotten_library":
			for index in range(14):
				var x := first_world_x + index * 420 + near_x_offset
				draw_rect(Rect2(x, 252, 24, 192), Color("#6f6252"))
				draw_rect(Rect2(x + 24, 228, 24, 24), Color("#b49a74"))
				draw_rect(Rect2(x + 48, 252, 24, 192), Color("#89745c"))
				draw_rect(Rect2(x - 12, 228, 96, 24), Color("#c2aa81"))
				draw_rect(Rect2(x + 24, 288, 24, 48), Color("#343d43"))
				draw_rect(Rect2(x + 6, 252, 12, 12), Color("#d8c49b"))
		&"crystal_caverns":
			for index in range(18):
				var x := first_world_x + index * 288 + near_x_offset
				draw_rect(Rect2(x, 300, 12, 96), Color("#2f6077"))
				draw_rect(Rect2(x + 12, 276, 12, 120), Color("#478ca0"))
				draw_rect(Rect2(x + 24, 312, 12, 84), Color("#69c5d1"))
				draw_rect(Rect2(x + 12, 276, 12, 12), Color("#c0fff0"))
		&"sky_islands":
			for index in range(16):
				var x := first_world_x + index * 336 + near_x_offset
				var cloud_y := 180 + posmod(index, 5) * 24
				draw_rect(Rect2(x, cloud_y, 168, 18), Color(0.91, 0.97, 1.0, 0.74))
				draw_rect(Rect2(x + 24, cloud_y - 18, 120, 18), Color(0.98, 1.0, 1.0, 0.88))
				draw_rect(Rect2(x + 48, cloud_y + 18, 72, 12), Color(0.84, 0.94, 1.0, 0.62))

func _create_ambient_particles() -> void:
	for mote in ambient_motes:
		if is_instance_valid(mote):
			mote.queue_free()
	ambient_motes.clear()
	var mote_color := Color("#e8f4c8")
	var count := 22
	match current_biome_id:
		&"whispering_woods":
			mote_color = Color("#b7e88b")
			count = 30
		&"forgotten_library":
			mote_color = Color("#f0d7a2")
			count = 18
		&"crystal_caverns":
			mote_color = Color("#83f3f0")
			count = 34
		&"sky_islands":
			mote_color = Color("#f1fbff")
			count = 24
	for index in range(count):
		var mote := Polygon2D.new()
		mote.name = "AmbientMote_%02d" % index
		mote.polygon = PackedVector2Array([
			Vector2(0, -3), Vector2(2, -1), Vector2(2, 1),
			Vector2(0, 3), Vector2(-2, 1), Vector2(-2, -1)
		])
		mote.color = mote_color
		mote.z_index = 1
		var hash_value := absi(index * 92821 + int(world_seed) * 31)
		var origin := Vector2(
			posmod(hash_value * 13, WORLD_WIDTH * TILE_SIZE),
			120 + posmod(hash_value * 7, 440)
		)
		mote.position = origin
		mote.set_meta("origin", origin)
		mote.set_meta("phase", float(posmod(hash_value, 100)) * 0.11)
		mote.set_meta("drift", 5.0 + float(posmod(hash_value, 13)))
		add_child(mote)
		ambient_motes.append(mote)


func _make_crystal_glow_texture() -> Texture2D:
	var image := Image.create(32, 32, false, Image.FORMAT_RGBA8)
	for y in range(32):
		for x in range(32):
			var distance := Vector2(x - 15.5, y - 15.5).length() / 15.5
			var alpha := pow(maxf(0.0, 1.0 - distance), 2.2) * 0.72
			image.set_pixel(x, y, Color(1.0, 1.0, 1.0, alpha))
	return ImageTexture.create_from_image(image)


func _create_biome_props() -> void:
	for glow in crystal_glows:
		if is_instance_valid(glow):
			glow.queue_free()
	crystal_glows.clear()
	if crystal_glow_texture == null:
		crystal_glow_texture = _make_crystal_glow_texture()
	for prop in biome_prop_nodes:
		if is_instance_valid(prop):
			prop.queue_free()
	biome_prop_nodes.clear()
	var placements: Array[Dictionary] = []
	match current_biome_id:
		&"mushroom_meadow":
			for x in [34, 78, 142, 214, 318, 402, 476]:
				placements.append({"kind": 0, "x": x})
			for x in [54, 112, 184, 276, 356, 448]:
				placements.append({"kind": 1, "x": x})
		&"whispering_woods":
			for x in [42, 132, 228, 326, 438]:
				placements.append({"kind": 2, "x": x})
			for x in [82, 178, 278, 378, 482]:
				placements.append({"kind": 1, "x": x})
		&"forgotten_library":
			for x in [82, 238, 392]:
				placements.append({"kind": 3, "x": x})
			for x in [150, 320, 466]:
				placements.append({"kind": 1, "x": x})
		&"crystal_caverns":
			for x in [42, 126, 254, 374, 470]:
				placements.append({"kind": 4, "x": x})
		&"sky_islands":
			for x in [56, 170, 286, 408]:
				placements.append({"kind": 5, "x": x})
			for x in [112, 352]:
				placements.append({"kind": 4, "x": x})
	for placement in placements:
		var x := int(placement.x)
		if current_biome_id == &"sky_islands":
			var island_y := _surface_y(x)
			_add_biome_prop(int(placement.kind), x, island_y)
		else:
			_add_biome_prop(int(placement.kind), x, _surface_y(x))


func _add_biome_prop(kind: int, cell_x: int, surface_y: int) -> void:
	var atlas_texture := AtlasTexture.new()
	atlas_texture.atlas = BIOME_PROP_ATLAS
	atlas_texture.region = Rect2(72.0 * float(kind), 0.0, 72.0, 120.0)
	var sprite := Sprite2D.new()
	sprite.name = "BiomeProp_%d_%d" % [kind, cell_x]
	sprite.set_meta("kind", kind)
	sprite.set_meta("phase", float(posmod(cell_x * 17 + world_seed, 100)) * 0.09)
	sprite.texture = atlas_texture
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	sprite.position = Vector2(cell_x * TILE_SIZE + TILE_SIZE * 0.5, surface_y * TILE_SIZE - 60.0)
	sprite.z_index = 0
	add_child(sprite)
	biome_prop_nodes.append(sprite)
	if kind == 4:
		var glow := Sprite2D.new()
		glow.name = "CrystalGlow_%d" % cell_x
		glow.texture = crystal_glow_texture
		glow.position = sprite.position + Vector2(0, -14)
		glow.scale = Vector2(2.4, 2.4)
		glow.modulate = Color("#78e7f2")
		glow.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
		glow.z_index = 1
		glow.set_meta("phase", float(cell_x) * 0.13)
		add_child(glow)
		crystal_glows.append(glow)


func _create_terrain() -> void:
	terrain = TileMapLayer.new()
	terrain.name = "ChunkedTerrain"
	terrain.z_index = 1
	terrain.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	terrain.tile_set = _make_tile_set()
	add_child(terrain)


func _make_tile_set() -> TileSet:
	var tile_set := TileSet.new()
	tile_set.tile_size = Vector2i(TILE_SIZE, TILE_SIZE)
	tile_set.add_physics_layer()
	tile_set.set_physics_layer_collision_layer(0, 1)
	tile_set.set_physics_layer_collision_mask(0, 1)
	var atlas := TileSetAtlasSource.new()
	atlas.texture = ImageTexture.create_from_image(_make_atlas())
	atlas.texture_region_size = Vector2i(TILE_SIZE, TILE_SIZE)
	# Register the atlas first so TileData can resolve the TileSet physics layers.
	tile_set.add_source(atlas, ATLAS_SOURCE_ID)
	for y in range(4):
		for x in range(9):
			var coords := Vector2i(x, y)
			atlas.create_tile(coords)
			var data := atlas.get_tile_data(coords, 0)
			data.set_collision_polygons_count(0, 1)
			data.set_collision_polygon_points(0, 0, PackedVector2Array([
				Vector2(0, 0), Vector2(TILE_SIZE, 0),
				Vector2(TILE_SIZE, TILE_SIZE), Vector2(0, TILE_SIZE)
			]))
	return tile_set


func _make_atlas() -> Image:
	var biome := BiomeCatalogScript.get_biome(current_biome_id)
	return PixelArtLibraryScript.create_atlas(biome.palette)


func _generate_world() -> void:
	world_edits.clear()
	active_chunks.clear()
	last_player_chunk = Vector2i(-999, -999)
	terrain.clear()


func _surface_y(x: int) -> int:
	var biome := BiomeCatalogScript.get_biome(current_biome_id)
	var roughness := float(biome.roughness)
	var amplitude := float(biome.amplitude)
	var wave := sin(float(x) * roughness) * amplitude * 0.72 + sin(float(x) * roughness * 0.31) * amplitude
	return clampi(int(biome.surface) + roundi(wave), 14, 42)


func _is_cave(cell: Vector2i, surface: int) -> bool:
	var biome := BiomeCatalogScript.get_biome(current_biome_id)
	if cell.y < surface + int(biome.cave_depth):
		return false
	var x := float(cell.x)
	var y := float(cell.y)
	var tunnel := sin(x * 0.105 + sin(y * 0.12) * 1.8) + cos(y * 0.17 + sin(x * 0.045) * 2.0)
	var chamber := sin(x * 0.041 + 1.2) * cos(y * 0.075 - 0.4)
	return tunnel > 1.18 or (chamber > 0.72 and cell.y > surface + 13)


func _cache_chest_rooms() -> void:
	chest_room_centers.clear()
	for data in CHEST_DATA:
		var depth := int(data.get("depth", 0))
		if depth > 0:
			chest_room_centers.append(Vector2i(int(data.x), _surface_y(int(data.x)) + depth))


func _is_chest_room(cell: Vector2i) -> bool:
	if current_biome_id != &"mushroom_meadow":
		return false
	for center in chest_room_centers:
		if absi(cell.x - center.x) <= 2 and absi(cell.y - center.y) <= 2:
			return true
	return false


func _set_block(cell: Vector2i, tile_id: int) -> bool:
	if not _in_bounds(cell) or tile_id < AIR or tile_id > WOOD_PLANK:
		return false
	var key := _cell_key(cell)
	var generated := _generated_block(cell)
	if tile_id == generated:
		world_edits.erase(key)
	else:
		world_edits[key] = tile_id
	if _is_chunk_active(cell):
		for offset in [Vector2i.ZERO, Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
			_refresh_tile_visual(cell + offset)
	return true


func get_block(cell: Vector2i) -> int:
	if not _in_bounds(cell):
		return AIR
	var key := _cell_key(cell)
	if world_edits.has(key):
		return int(world_edits[key])
	return _generated_block(cell)


func _cell_key(cell: Vector2i) -> String:
	return "%d,%d" % [cell.x, cell.y]


func _chunk_for_cell(cell: Vector2i) -> Vector2i:
	return Vector2i(
		floori(float(cell.x) / float(CHUNK_SIZE)),
		floori(float(cell.y) / float(CHUNK_SIZE))
	)


func _chunk_key(chunk: Vector2i) -> String:
	return "%d,%d" % [chunk.x, chunk.y]


func _is_chunk_active(cell: Vector2i) -> bool:
	return active_chunks.has(_chunk_key(_chunk_for_cell(cell)))


func _refresh_active_chunks(force: bool = false) -> void:
	if not is_instance_valid(player) or not is_instance_valid(terrain):
		return
	if force:
		for key in active_chunks.keys():
			var loaded_chunk: Vector2i = active_chunks[key]
			_unload_chunk(loaded_chunk)
		active_chunks.clear()
	var player_cell := terrain.local_to_map(terrain.to_local(player.global_position))
	var center := _chunk_for_cell(player_cell)
	for key in active_chunks.keys():
		var chunk: Vector2i = active_chunks[key]
		if abs(chunk.x - center.x) > 2 or abs(chunk.y - center.y) > 1:
			_unload_chunk(chunk)
			active_chunks.erase(key)
	for chunk_y in range(maxi(0, center.y - 1), mini(CHUNK_COUNT_Y, center.y + 2)):
		for chunk_x in range(maxi(0, center.x - 2), mini(CHUNK_COUNT_X, center.x + 3)):
			var chunk := Vector2i(chunk_x, chunk_y)
			var key := _chunk_key(chunk)
			if not active_chunks.has(key):
				_load_chunk(chunk)
				active_chunks[key] = chunk
	last_player_chunk = center


func _load_chunk(chunk: Vector2i) -> void:
	var origin := chunk * CHUNK_SIZE
	for local_y in range(CHUNK_SIZE):
		for local_x in range(CHUNK_SIZE):
			var cell := origin + Vector2i(local_x, local_y)
			if not _in_bounds(cell):
				continue
			var tile_id := get_block(cell)
			if tile_id != AIR:
				terrain.set_cell(cell, ATLAS_SOURCE_ID, _atlas_coords_for_cell(cell, tile_id))


func _atlas_coords_for_cell(cell: Vector2i, tile_id: int) -> Vector2i:
	var above := get_block(cell + Vector2i.UP)
	var below := get_block(cell + Vector2i.DOWN)
	var left := get_block(cell + Vector2i.LEFT)
	var right := get_block(cell + Vector2i.RIGHT)
	var hash_value := absi(cell.x * 92837111 ^ cell.y * 689287499 ^ world_seed)
	var variant := hash_value % 4
	var left_open := left == AIR
	var right_open := right == AIR
	if tile_id == GRASS:
		# Keep a continuous grassy cap, but expose distinct cut edges at ledges.
		if above == AIR:
			if left_open and not right_open:
				variant = 2
			elif right_open and not left_open:
				variant = 3
			elif left_open and right_open:
				variant = 1
			else:
				variant = hash_value % 2
		elif left_open and not right_open:
			variant = 2
		elif right_open and not left_open:
			variant = 3
	elif tile_id == DIRT:
		# Dirt uses the same side-edge language and a lighter cap under open air.
		if left_open and not right_open:
			variant = 2
		elif right_open and not left_open:
			variant = 3
		elif above == AIR:
			variant = 1
		elif below == AIR:
			variant = hash_value % 2
	return Vector2i(tile_id - 1, variant)


func _refresh_tile_visual(cell: Vector2i) -> void:
	if not _in_bounds(cell) or not _is_chunk_active(cell):
		return
	var tile_id := get_block(cell)
	if tile_id == AIR:
		terrain.erase_cell(cell)
	else:
		terrain.set_cell(cell, ATLAS_SOURCE_ID, _atlas_coords_for_cell(cell, tile_id))


func _unload_chunk(chunk: Vector2i) -> void:
	var origin := chunk * CHUNK_SIZE
	for local_y in range(CHUNK_SIZE):
		for local_x in range(CHUNK_SIZE):
			terrain.erase_cell(origin + Vector2i(local_x, local_y))


func mine_block(cell: Vector2i) -> bool:
	var tile_id := get_block(cell)
	if tile_id == AIR or not _in_bounds(cell):
		return false
	var item_id: StringName = TILE_TO_ITEM[tile_id]
	_set_block(cell, AIR)
	_spawn_drop(item_id, terrain.to_global(terrain.map_to_local(cell)))
	_spawn_break_effect(terrain.to_global(terrain.map_to_local(cell)), BLOCKS[String(item_id)].color, item_id)
	_refresh_hud()
	return true


func place_block(cell: Vector2i, item_id: StringName = &"") -> bool:
	var chosen := selected_item if item_id.is_empty() else item_id
	if not _in_bounds(cell) or get_block(cell) != AIR or not BLOCKS.has(String(chosen)):
		return false
	if not _in_reach(cell) or inventory.get_quantity(chosen) <= 0:
		return false
	if player and player.global_position.distance_to(terrain.to_global(terrain.map_to_local(cell))) < TILE_SIZE * 0.9:
		return false
	var tile_id: int = int(BLOCKS[String(chosen)].tile)
	if not inventory.consume_item(chosen, 1):
		return false
	if not _set_block(cell, tile_id):
		inventory.add_item(chosen, 1)
		return false
	_spawn_place_effect(terrain.to_global(terrain.map_to_local(cell)), BLOCKS[String(chosen)].color)
	_refresh_hud()
	return true


func _make_item_icon(item_id: StringName) -> Texture2D:
	var image := Image.create(24, 24, false, Image.FORMAT_RGBA8)
	image.fill(Color.TRANSPARENT)
	var base: Color = BLOCKS[String(item_id)].color
	var shadow := base.darkened(0.42)
	var light := base.lightened(0.42)
	match item_id:
		&"grass":
			image.fill_rect(Rect2i(5, 9, 14, 10), shadow)
			image.fill_rect(Rect2i(5, 7, 14, 5), base)
			image.fill_rect(Rect2i(7, 5, 3, 3), light)
			image.fill_rect(Rect2i(13, 4, 2, 4), light)
		&"dirt":
			image.fill_rect(Rect2i(5, 6, 14, 13), shadow)
			image.fill_rect(Rect2i(6, 7, 12, 10), base)
			image.fill_rect(Rect2i(8, 9, 2, 2), light)
			image.fill_rect(Rect2i(14, 14, 3, 2), light)
		&"stone", &"stone_brick":
			image.fill_rect(Rect2i(4, 7, 16, 11), shadow)
			image.fill_rect(Rect2i(6, 5, 12, 12), base)
			image.fill_rect(Rect2i(8, 7, 5, 2), light)
			image.fill_rect(Rect2i(14, 12, 3, 2), shadow)
			if item_id == &"stone_brick":
				image.fill_rect(Rect2i(6, 11, 12, 1), shadow)
				image.fill_rect(Rect2i(12, 6, 1, 5), shadow)
		&"crystal", &"crystal_lamp":
			image.fill_rect(Rect2i(10, 3, 5, 17), shadow)
			image.fill_rect(Rect2i(9, 7, 7, 10), base)
			image.fill_rect(Rect2i(11, 4, 3, 11), light)
			image.fill_rect(Rect2i(12, 2, 1, 3), Color.WHITE)
			if item_id == &"crystal_lamp":
				image.fill_rect(Rect2i(5, 18, 14, 3), shadow)
		&"wood", &"wood_plank":
			image.fill_rect(Rect2i(6, 4, 12, 16), shadow)
			image.fill_rect(Rect2i(8, 4, 8, 14), base)
			image.fill_rect(Rect2i(10, 5, 2, 12), light)
			if item_id == &"wood_plank":
				image.fill_rect(Rect2i(6, 9, 12, 1), shadow)
				image.fill_rect(Rect2i(6, 15, 12, 1), shadow)
		&"leaves":
			image.fill_rect(Rect2i(8, 5, 9, 13), shadow)
			image.fill_rect(Rect2i(5, 8, 14, 8), base)
			image.fill_rect(Rect2i(8, 7, 4, 3), light)
			image.fill_rect(Rect2i(14, 12, 3, 3), light)
	return ImageTexture.create_from_image(image)


func _spawn_drop(item_id: StringName, world_position: Vector2) -> Area2D:
	var drop := Area2D.new()
	drop.name = "Drop_%s" % String(item_id)
	drop.position = to_local(world_position)
	drop.collision_layer = 0
	drop.collision_mask = 1
	drop.z_index = 4
	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 13.0
	shape.shape = circle
	drop.add_child(shape)
	var visual := Sprite2D.new()
	visual.name = "ItemIcon"
	visual.texture = _make_item_icon(item_id)
	visual.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	visual.scale = Vector2(0.82, 0.82)
	drop.add_child(visual)
	drop.body_entered.connect(_on_drop_body_entered.bind(drop, item_id))
	add_child(drop)
	drops.append(drop)
	drop.set_meta("bob_origin_y", drop.position.y)
	drop.set_meta("bob_phase", randf_range(0.0, TAU))
	return drop


func _on_drop_body_entered(body: Node2D, drop: Area2D, item_id: StringName) -> void:
	if body == player:
		collect_drop(drop, item_id)


func collect_drop(drop: Area2D, item_id: StringName) -> bool:
	if not is_instance_valid(drop) or not TILE_TO_ITEM.values().has(item_id):
		return false
	inventory.add_item(item_id, 1)
	drops.erase(drop)
	drop.queue_free()
	_show_notice("+1 %s" % String(item_id).capitalize())
	_refresh_hud()
	return true


func _spawn_break_effect(world_position: Vector2, color: Color, item_id: StringName) -> void:
	var burst := Node2D.new()
	burst.name = "BreakEffect_%s" % String(item_id)
	burst.position = to_local(world_position)
	burst.z_index = 4
	add_child(burst)
	var shard_count := 8 if item_id == &"crystal" or item_id == &"crystal_lamp" else 6
	for index in range(shard_count):
		var shard := Polygon2D.new()
		match item_id:
			&"crystal", &"crystal_lamp":
				shard.polygon = PackedVector2Array([Vector2(0, -5), Vector2(3, 0), Vector2(0, 5), Vector2(-3, 0)])
			&"wood", &"wood_plank":
				shard.polygon = PackedVector2Array([Vector2(-1, -5), Vector2(2, -4), Vector2(1, 5), Vector2(-2, 4)])
			&"leaves":
				shard.polygon = PackedVector2Array([Vector2(0, -4), Vector2(4, 0), Vector2(0, 4), Vector2(-4, 0)])
			_:
				shard.polygon = PackedVector2Array([Vector2(-3, -2), Vector2(2, -3), Vector2(3, 2), Vector2(-2, 3)])
		shard.color = color.lightened(float(index % 3) * 0.13)
		shard.position = Vector2.ZERO
		burst.add_child(shard)
		var angle := TAU * float(index) / float(shard_count) + randf_range(-0.18, 0.18)
		var distance := randf_range(14.0, 30.0)
		var tween := create_tween()
		tween.tween_property(shard, "position", Vector2(cos(angle), sin(angle)) * distance, 0.32)
		tween.parallel().tween_property(shard, "rotation", randf_range(-1.1, 1.1), 0.32)
		tween.parallel().tween_property(shard, "modulate:a", 0.0, 0.32)
	# A brief ground-level puff makes heavy soil/stone breaks feel weightier.
	if item_id == &"dirt" or item_id == &"grass" or item_id == &"stone" or item_id == &"stone_brick":
		for index in range(3):
			var dust := Polygon2D.new()
			dust.polygon = PackedVector2Array([Vector2(-2, -2), Vector2(2, -2), Vector2(2, 2), Vector2(-2, 2)])
			dust.color = color.lightened(0.24)
			dust.position = Vector2(randf_range(-5.0, 5.0), 5.0)
			burst.add_child(dust)
			var dust_tween := create_tween()
			dust_tween.tween_property(dust, "position", dust.position + Vector2(randf_range(-12.0, 12.0), randf_range(-8.0, -2.0)), 0.26)
			dust_tween.parallel().tween_property(dust, "modulate:a", 0.0, 0.26)
	var cleanup := create_tween()
	cleanup.tween_interval(0.38)
	cleanup.tween_callback(burst.queue_free)


func _spawn_place_effect(world_position: Vector2, color: Color) -> void:
	var flash := Polygon2D.new()
	flash.polygon = PackedVector2Array([
		Vector2(-TILE_SIZE / 2.0, -TILE_SIZE / 2.0), Vector2(TILE_SIZE / 2.0, -TILE_SIZE / 2.0),
		Vector2(TILE_SIZE / 2.0, TILE_SIZE / 2.0), Vector2(-TILE_SIZE / 2.0, TILE_SIZE / 2.0)
	])
	flash.color = Color(color, 0.55)
	flash.position = to_local(world_position)
	flash.z_index = 4
	add_child(flash)
	var tween := create_tween()
	tween.tween_property(flash, "modulate:a", 0.0, 0.22)
	tween.tween_callback(flash.queue_free)


func _create_target_preview() -> void:
	target_preview = Polygon2D.new()
	target_preview.polygon = PackedVector2Array([
		Vector2(-TILE_SIZE / 2.0, -TILE_SIZE / 2.0), Vector2(TILE_SIZE / 2.0, -TILE_SIZE / 2.0),
		Vector2(TILE_SIZE / 2.0, TILE_SIZE / 2.0), Vector2(-TILE_SIZE / 2.0, TILE_SIZE / 2.0)
	])
	target_preview.z_index = 5
	target_preview.color = Color(0.95, 0.95, 0.65, 0.16)
	add_child(target_preview)


func _update_preview() -> void:
	if not target_preview:
		return
	target_preview.visible = _in_bounds(target_cell)
	target_preview.position = to_local(terrain.to_global(terrain.map_to_local(target_cell)))
	if get_block(target_cell) == AIR:
		target_preview.color = Color(0.45, 0.95, 0.55, 0.28) if target_valid else Color(0.9, 0.35, 0.3, 0.14)
	else:
		target_preview.color = Color(1.0, 0.9, 0.5, 0.20) if target_valid else Color(0.9, 0.35, 0.3, 0.14)

func _create_boundaries() -> void:
	for x_pos in [-TILE_SIZE / 2.0, WORLD_WIDTH * TILE_SIZE + TILE_SIZE / 2.0]:
		var body := StaticBody2D.new()
		body.position = Vector2(x_pos, WORLD_HEIGHT * TILE_SIZE / 2.0)
		var shape := CollisionShape2D.new()
		var rect := RectangleShape2D.new()
		rect.size = Vector2(TILE_SIZE, WORLD_HEIGHT * TILE_SIZE * 2.0)
		shape.shape = rect
		body.add_child(shape)
		add_child(body)

	var bottom := StaticBody2D.new()
	bottom.name = "WorldBedrockBoundary"
	bottom.position = Vector2(WORLD_WIDTH * TILE_SIZE / 2.0, WORLD_HEIGHT * TILE_SIZE + TILE_SIZE / 2.0)
	var bottom_shape := CollisionShape2D.new()
	var bottom_rect := RectangleShape2D.new()
	bottom_rect.size = Vector2(WORLD_WIDTH * TILE_SIZE + TILE_SIZE * 2.0, TILE_SIZE)
	bottom_shape.shape = bottom_rect
	bottom.add_child(bottom_shape)
	add_child(bottom)


func _create_hud() -> void:
	var layer := CanvasLayer.new()
	layer.name = "SandboxHUD"
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(14, 12)
	panel.add_theme_stylebox_override("panel", _panel_style())
	layer.add_child(panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 4)
	panel.add_child(column)
	hud_label = Label.new()
	hud_label.add_theme_font_size_override("font_size", 15)
	column.add_child(hud_label)
	hotbar_label = Label.new()
	hotbar_label.add_theme_font_size_override("font_size", 13)
	column.add_child(hotbar_label)
	var hotbar_grid := GridContainer.new()
	hotbar_grid.columns = 3
	hotbar_grid.add_theme_constant_override("h_separation", 4)
	hotbar_grid.add_theme_constant_override("v_separation", 4)
	column.add_child(hotbar_grid)
	var customize_button := Button.new()
	customize_button.text = "Customize • V"
	customize_button.pressed.connect(_toggle_character_customization)
	column.add_child(customize_button)
	var item_ids: Array[StringName] = [&"grass", &"dirt", &"stone", &"crystal", &"stone_brick", &"crystal_lamp", &"wood", &"leaves", &"wood_plank"]
	for index in range(item_ids.size()):
		var button := Button.new()
		button.custom_minimum_size = Vector2(54, 30)
		button.add_theme_font_size_override("font_size", 10)
		button.pressed.connect(select_item.bind(item_ids[index]))
		hotbar_grid.add_child(button)
		hotbar_buttons.append(button)
	tool_label = Label.new()
	tool_label.add_theme_font_size_override("font_size", 11)
	column.add_child(tool_label)
	var tool_button := Button.new()
	tool_button.text = "Change tool • T"
	tool_button.pressed.connect(_cycle_tool)
	column.add_child(tool_button)
	mining_progress = ProgressBar.new()
	mining_progress.custom_minimum_size = Vector2(172, 8)
	mining_progress.show_percentage = false
	column.add_child(mining_progress)
	_create_mining_crack_overlay()
	status_label = Label.new()
	status_label.text = "A/D move • Space jump • LMB mine • RMB build • E interact • M map • F5 save"
	status_label.position = Vector2(14, 206)
	status_label.add_theme_font_size_override("font_size", 9)
	layer.add_child(status_label)
	_create_crafting_panel(layer)
	_create_quiz_panel(layer)
	_create_world_map_panel(layer)
	_create_character_customization_panel(layer)


func _create_character_customization_panel(layer: CanvasLayer) -> void:
	customization_panel = PanelContainer.new()
	customization_panel.name = "CharacterCustomization"
	customization_panel.position = Vector2(720, 12)
	customization_panel.custom_minimum_size = Vector2(210, 260)
	customization_panel.add_theme_stylebox_override("panel", _panel_style())
	customization_panel.visible = false
	layer.add_child(customization_panel)
	var column := VBoxContainer.new()
	customization_panel.add_child(column)
	var heading := Label.new()
	heading.text = "TRAILBLAZER • APPEARANCE"
	heading.add_theme_font_size_override("font_size", 13)
	column.add_child(heading)
	for part in ["skin", "hair", "hair_style", "coat", "hat", "hat_style"]:
		var button := Button.new()
		button.custom_minimum_size = Vector2(190, 30)
		button.pressed.connect(_cycle_character_part.bind(part))
		column.add_child(button)
		customization_buttons[part] = button
	var close_button := Button.new()
	close_button.text = "Close"
	close_button.pressed.connect(func(): customization_panel.visible = false)
	column.add_child(close_button)
	_refresh_customization_buttons()


func _toggle_character_customization() -> void:
	if not is_instance_valid(customization_panel):
		return
	customization_panel.visible = not customization_panel.visible
	if customization_panel.visible:
		if crafting_panel:
			crafting_panel.visible = false
		if quiz_panel:
			quiz_panel.visible = false
		if map_panel:
			map_panel.visible = false
		_refresh_customization_buttons()


func _cycle_character_part(part: String) -> void:
	if not is_instance_valid(player):
		return
	player.get_node("Visual").call("cycle_appearance", part)
	_refresh_customization_buttons()
	save_world(false)


func _refresh_customization_buttons() -> void:
	if not is_instance_valid(player):
		return
	var visual: Node = player.get_node("Visual")
	for part in customization_buttons:
		var button: Button = customization_buttons[part]
		button.text = "%s: %s  ›" % [String(part).capitalize(), String(visual.call("appearance_label", String(part)))]


func _create_world_map_panel(layer: CanvasLayer) -> void:
	map_panel = PanelContainer.new()
	map_panel.name = "GlobalWorldMap"
	map_panel.position = Vector2(220, 54)
	map_panel.custom_minimum_size = Vector2(500, 365)
	map_panel.add_theme_stylebox_override("panel", _panel_style())
	map_panel.visible = false
	layer.add_child(map_panel)
	var column := VBoxContainer.new()
	map_panel.add_child(column)
	var heading := Label.new()
	heading.text = "MUSHROOMIA  •  GLOBAL DISCOVERY MAP"
	heading.add_theme_font_size_override("font_size", 15)
	column.add_child(heading)
	map_canvas = WorldMapCanvasScript.new()
	map_canvas.custom_minimum_size = Vector2(470, 285)
	map_canvas.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	map_canvas.biome_pressed.connect(_travel_to_biome)
	column.add_child(map_canvas)
	map_status_label = Label.new()
	map_status_label.text = "Discover landmarks to reveal new routes."
	column.add_child(map_status_label)
	var close_button := Button.new()
	close_button.text = "Return to world"
	close_button.pressed.connect(func(): map_panel.visible = false)
	column.add_child(close_button)
	_refresh_map_canvas()


func _toggle_world_map() -> void:
	if not is_instance_valid(map_panel):
		return
	map_panel.visible = not map_panel.visible
	if map_panel.visible:
		crafting_panel.visible = false
		quiz_panel.visible = false
		_refresh_map_canvas()


func _refresh_map_canvas() -> void:
	if not is_instance_valid(map_canvas) or exploration_state == null:
		return
	map_canvas.set_world_state(exploration_state.unlocked_biomes, exploration_state.discovered_points, current_biome_id)
	if map_status_label:
		map_status_label.text = "%d landmarks discovered  •  %d regions unlocked" % [exploration_state.discovered_count(), exploration_state.unlocked_biomes.size()]


func _create_discovery_markers() -> void:
	for point in BiomeCatalogScript.point_list(current_biome_id):
		var marker := Polygon2D.new()
		marker.name = "Discovery_%s" % String(point.id)
		marker.polygon = PackedVector2Array([Vector2(0,-9),Vector2(7,0),Vector2(0,9),Vector2(-7,0)])
		marker.color = Color("#e8c77d") if not exploration_state.is_point_discovered(String(point.id)) else Color("#75c7a1")
		marker.z_index = 6
		var cell_y := _surface_y(int(point.x)) + int(point.y_offset)
		marker.position = terrain.to_local(terrain.to_global(terrain.map_to_local(Vector2i(int(point.x), cell_y))))
		add_child(marker)
		discovery_nodes[String(point.id)] = marker


func _refresh_discovery_markers() -> void:
	for marker_id in discovery_nodes:
		if is_instance_valid(discovery_nodes[marker_id]):
			discovery_nodes[marker_id].queue_free()
	discovery_nodes.clear()
	_create_discovery_markers()


func _check_exploration_discoveries() -> void:
	if exploration_state == null or not is_instance_valid(player):
		return
	for point in BiomeCatalogScript.point_list(current_biome_id):
		var point_id := String(point.id)
		if exploration_state.is_point_discovered(point_id):
			continue
		var cell := Vector2i(int(point.x), _surface_y(int(point.x)) + int(point.y_offset))
		var marker_position := terrain.to_global(terrain.map_to_local(cell))
		if player.global_position.distance_to(marker_position) <= TILE_SIZE * 3.2:
			if exploration_state.discover_point(point_id, current_biome_id):
				_show_notice("Discovered: %s" % String(point.name))
				_refresh_discovery_markers()
				_refresh_map_canvas()
				save_world(false)


func _seed_for_biome(biome_id: StringName) -> int:
	match biome_id:
		&"mushroom_meadow": return 41721
		&"whispering_woods": return 81733
		&"forgotten_library": return 129761
		&"crystal_caverns": return 238019
		&"sky_islands": return 391117
	return 41721


func _travel_to_biome(biome_id: StringName) -> void:
	if biome_id == current_biome_id:
		map_panel.visible = false
		return
	if not exploration_state.can_travel_to(biome_id):
		_show_notice("This region is still undiscovered")
		return
	biome_world_edits[String(current_biome_id)] = world_edits.duplicate(true)
	biome_player_positions[String(current_biome_id)] = [player.global_position.x, player.global_position.y]
	if not exploration_state.visit_biome(biome_id):
		return
	current_biome_id = biome_id
	world_seed = _seed_for_biome(current_biome_id)
	_generate_world()
	_create_biome_props()
	_create_ambient_particles()
	terrain.tile_set = _make_tile_set()
	world_edits = biome_world_edits.get(String(current_biome_id), {}).duplicate(true)
	var spawn_x := int(BiomeCatalogScript.get_biome(current_biome_id).spawn_x)
	var saved_position: Array = biome_player_positions.get(String(current_biome_id), [])
	if saved_position.size() == 2:
		player.global_position = Vector2(float(saved_position[0]), float(saved_position[1]))
	else:
		player.global_position = Vector2(spawn_x * TILE_SIZE, _surface_y(spawn_x) * TILE_SIZE - 16)
	_refresh_active_chunks(true)
	for chest_id in chest_nodes:
		(chest_nodes[chest_id] as Node2D).visible = current_biome_id == &"mushroom_meadow"
	_refresh_discovery_markers()
	map_panel.visible = false
	_refresh_map_canvas()
	_refresh_hud()
	_show_notice("Arrived at %s" % String(BiomeCatalogScript.get_biome(current_biome_id).name))
	save_world(false)


func _create_crafting_panel(layer: CanvasLayer) -> void:
	crafting_panel = PanelContainer.new()
	crafting_panel.position = Vector2(280, 12)
	crafting_panel.add_theme_stylebox_override("panel", _panel_style())
	crafting_panel.visible = false
	layer.add_child(crafting_panel)
	var column := VBoxContainer.new()
	crafting_panel.add_child(column)
	var heading := Label.new()
	heading.text = "WORKBENCH RECIPES"
	heading.add_theme_font_size_override("font_size", 14)
	column.add_child(heading)
	for recipe_id in RECIPES:
		var recipe: Dictionary = RECIPES[recipe_id]
		var button := Button.new()
		button.text = String(recipe.label)
		button.pressed.connect(craft_item.bind(StringName(recipe_id)))
		column.add_child(button)
		craft_buttons[StringName(recipe_id)] = button


func _create_quiz_panel(layer: CanvasLayer) -> void:
	quiz_panel = PanelContainer.new()
	quiz_panel.position = Vector2(280, 205)
	quiz_panel.custom_minimum_size = Vector2(320, 190)
	quiz_panel.add_theme_stylebox_override("panel", _panel_style())
	quiz_panel.visible = false
	layer.add_child(quiz_panel)
	var column := VBoxContainer.new()
	quiz_panel.add_child(column)
	quiz_question_label = Label.new()
	quiz_question_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	quiz_question_label.custom_minimum_size = Vector2(290, 55)
	column.add_child(quiz_question_label)
	for index in range(3):
		var answer_button := Button.new()
		answer_button.name = "Answer%d" % index
		answer_button.pressed.connect(_answer_chest_question.bind(index))
		column.add_child(answer_button)
	quiz_feedback_label = Label.new()
	quiz_feedback_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	column.add_child(quiz_feedback_label)


func _panel_style() -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.07, 0.12, 0.16, 0.88)
	style.border_color = Color("#a9c5a1")
	style.set_border_width_all(2)
	style.set_corner_radius_all(5)
	style.content_margin_left = 10
	style.content_margin_right = 10
	style.content_margin_top = 7
	style.content_margin_bottom = 7
	return style

func _refresh_hud() -> void:
	if not is_instance_valid(hud_label):
		return
	var biome: Dictionary = BiomeCatalogScript.get_biome(current_biome_id)
	hud_label.text = "MUSHMIND  •  %s" % String(biome.name).to_upper()
	hotbar_label.text = "Selected: %s ×%d" % [String(selected_item).capitalize(), inventory.get_quantity(selected_item)]
	var item_ids: Array[StringName] = [&"grass", &"dirt", &"stone", &"crystal", &"stone_brick", &"crystal_lamp", &"wood", &"leaves", &"wood_plank"]
	var item_labels := ["Grass", "Dirt", "Stone", "Crystal", "Brick", "Lamp", "Wood", "Leaves", "Planks"]
	for index in range(mini(hotbar_buttons.size(), item_ids.size())):
		var button: Button = hotbar_buttons[index]
		button.text = "%d %s\n%d" % [index + 1, item_labels[index], inventory.get_quantity(item_ids[index])]
		button.modulate = Color("#fff0bd") if selected_item == item_ids[index] else Color.WHITE
	if is_instance_valid(tool_label):
		var tool: Dictionary = TOOL_DEFINITIONS[selected_tool_index]
		tool_label.text = "Tool: %s  •  %s" % [tool.label, tool.hint]
	_refresh_craft_buttons()

func _cycle_tool() -> void:
	selected_tool_index = (selected_tool_index + 1) % TOOL_DEFINITIONS.size()
	_refresh_hud()


func _start_tool_swing() -> void:
	if is_instance_valid(player):
		var visual: Node = player.get_node_or_null("Visual")
		if visual and visual.has_method("start_tool_swing"):
			visual.call("start_tool_swing", String(TOOL_DEFINITIONS[selected_tool_index].id))


func get_mining_duration(tile_id: int) -> float:
	var tool_id: StringName = TOOL_DEFINITIONS[selected_tool_index].id
	var multiplier := 1.25
	match tool_id:
		&"pickaxe":
			multiplier = 0.52 if tile_id in [STONE, CRYSTAL, STONE_BRICK, CRYSTAL_LAMP] else 1.25
		&"axe":
			multiplier = 0.48 if tile_id in [WOOD, LEAVES, WOOD_PLANK] else 1.3
		&"shovel":
			multiplier = 0.48 if tile_id in [GRASS, DIRT] else 1.3
	return maxf(0.12, _hardness(tile_id) * multiplier)


func _create_mining_crack_overlay() -> void:
	mining_crack_overlay = Node2D.new()
	mining_crack_overlay.name = "MiningCrackOverlay"
	mining_crack_overlay.z_index = 4
	mining_crack_overlay.visible = false
	add_child(mining_crack_overlay)
	var paths := [
		PackedVector2Array([Vector2(-8, -8), Vector2(-2, -2), Vector2(-5, 3)]),
		PackedVector2Array([Vector2(-2, -2), Vector2(4, -6), Vector2(8, -3)]),
		PackedVector2Array([Vector2(-2, -2), Vector2(2, 4), Vector2(7, 8)])
	]
	for path in paths:
		var crack := Line2D.new()
		crack.points = path
		crack.width = 2.0
		crack.default_color = Color("#30333a")
		crack.antialiased = false
		crack.visible = false
		mining_crack_overlay.add_child(crack)
		mining_crack_lines.append(crack)


func _update_mining_cracks(progress: float) -> void:
	if not is_instance_valid(mining_crack_overlay):
		return
	if progress <= 0.0 or mining_cell.x < 0:
		mining_crack_overlay.visible = false
		for crack in mining_crack_lines:
			crack.visible = false
		return
	mining_crack_overlay.visible = true
	mining_crack_overlay.position = to_local(terrain.to_global(terrain.map_to_local(mining_cell)))
	for index in range(mining_crack_lines.size()):
		mining_crack_lines[index].visible = progress >= 0.22 + index * 0.22


func select_item(item_id: StringName) -> void:
	if BLOCKS.has(String(item_id)):
		selected_item = item_id
		_refresh_hud()


func _toggle_crafting() -> void:
	if crafting_panel:
		crafting_panel.visible = not crafting_panel.visible
		if crafting_panel.visible and quiz_panel:
			quiz_panel.visible = false


func can_craft(recipe_id: StringName) -> bool:
	if not RECIPES.has(String(recipe_id)):
		return false
	var recipe: Dictionary = RECIPES[String(recipe_id)]
	for ingredient in recipe.cost:
		if inventory.get_quantity(StringName(ingredient)) < int(recipe.cost[ingredient]):
			return false
	return true


func craft_item(recipe_id: StringName) -> bool:
	if not can_craft(recipe_id):
		_show_notice("Not enough materials")
		return false
	var recipe: Dictionary = RECIPES[String(recipe_id)]
	for ingredient in recipe.cost:
		if not inventory.consume_item(StringName(ingredient), int(recipe.cost[ingredient])):
			return false
	inventory.add_item(StringName(recipe.output), int(recipe.amount))
	_show_notice("Crafted %s" % String(recipe.label))
	_refresh_hud()
	return true


func _refresh_craft_buttons() -> void:
	for recipe_id in craft_buttons:
		var button: Button = craft_buttons[recipe_id]
		button.disabled = not can_craft(StringName(recipe_id))


func _create_chests() -> void:
	for data in CHEST_DATA:
		var chest_id := String(data.id)
		var chest := Node2D.new()
		chest.name = "Chest_%s" % chest_id
		var depth := int(data.get("depth", 0))
		var chest_y := _surface_y(int(data.x)) - 1 if depth <= 0 else _surface_y(int(data.x)) + depth
		var cell := Vector2i(int(data.x), chest_y)
		chest.position = terrain.to_global(terrain.map_to_local(cell))
		var body := Polygon2D.new()
		body.polygon = PackedVector2Array([
			Vector2(-12, -7), Vector2(12, -7), Vector2(12, 8), Vector2(-12, 8)
		])
		body.color = Color("#a66a3f")
		chest.add_child(body)
		var lid := Polygon2D.new()
		lid.polygon = PackedVector2Array([
			Vector2(-13, -11), Vector2(13, -11), Vector2(11, -5), Vector2(-11, -5)
		])
		lid.color = Color("#d69a55")
		chest.add_child(lid)
		var lock := Polygon2D.new()
		lock.polygon = PackedVector2Array([
			Vector2(-2, -5), Vector2(2, -5), Vector2(2, 1), Vector2(-2, 1)
		])
		lock.color = Color("#f5d77b")
		chest.add_child(lock)
		chest.z_index = 3
		add_child(chest)
		chest_nodes[chest_id] = chest
		_update_chest_visual(chest_id)


func _chest_prerequisite_met(chest_id: String) -> bool:
	var data := _chest_data(chest_id)
	var tier := int(data.get("tier", 1))
	if tier <= 1:
		return true
	var prerequisite_id := String(CHEST_DATA[tier - 2].id)
	return opened_chests.has(prerequisite_id)


func _update_chest_visual(chest_id: String) -> void:
	if not chest_nodes.has(chest_id):
		return
	var chest: Node2D = chest_nodes[chest_id]
	if opened_chests.has(chest_id):
		chest.modulate = Color(0.55, 0.75, 0.58, 0.72)
	elif _chest_prerequisite_met(chest_id):
		chest.modulate = Color.WHITE


func _nearest_chest_id() -> String:
	if current_biome_id != &"mushroom_meadow":
		return ""
	var nearest := ""
	var best_distance := TILE_SIZE * 2.4
	for data in CHEST_DATA:
		var chest_id := String(data.id)
		if opened_chests.has(chest_id) or not chest_nodes.has(chest_id) or not _chest_prerequisite_met(chest_id):
			continue
		var chest: Node2D = chest_nodes[chest_id]
		var distance := player.global_position.distance_to(chest.global_position)
		if distance < best_distance:
			best_distance = distance
			nearest = chest_id
	return nearest


func _interact_with_nearest_chest() -> void:
	var chest_id := _nearest_chest_id()
	if chest_id.is_empty():
		_show_notice("No locked chest nearby")
		return
	active_chest_id = chest_id
	var data: Dictionary = _chest_data(chest_id)
	quiz_question_label.text = "TIER %d KNOWLEDGE CHEST\n%s" % [int(data.tier), String(data.question)]
	var buttons := quiz_panel.find_children("Answer*", "Button", true, false)
	for index in range(buttons.size()):
		var answer_button := buttons[index] as Button
		answer_button.text = String(data.options[index])
	quiz_feedback_label.text = "Choose the correct answer to unlock the chest."
	quiz_panel.visible = true
	crafting_panel.visible = false


func _chest_data(chest_id: String) -> Dictionary:
	for data in CHEST_DATA:
		if String(data.id) == chest_id:
			return data
	return {}


func _answer_chest_question(answer_index: int) -> void:
	if active_chest_id.is_empty():
		return
	var data := _chest_data(active_chest_id)
	if answer_index != int(data.answer):
		quiz_feedback_label.text = "Not quite. Think it through and try again."
		return
	opened_chests[active_chest_id] = true
	inventory.add_item(StringName(data.reward), int(data.amount))
	for chest_id in chest_nodes:
		_update_chest_visual(String(chest_id))
		(chest_nodes[chest_id] as Node2D).visible = current_biome_id == &"mushroom_meadow"
	quiz_panel.visible = false
	_show_notice("Tier %d chest unlocked: +%d %s" % [int(data.tier), int(data.amount), String(data.reward)])
	active_chest_id = ""


func _show_notice(message: String) -> void:
	if status_label:
		status_label.text = message
		save_notice_time = 1.4


func _hardness(tile_id: int) -> float:
	var item_id: StringName = TILE_TO_ITEM.get(tile_id, &"dirt")
	return float(BLOCKS[String(item_id)].hardness)


func _in_bounds(cell: Vector2i) -> bool:
	return cell.x >= 0 and cell.y >= 0 and cell.x < WORLD_WIDTH and cell.y < WORLD_HEIGHT


func _in_reach(cell: Vector2i) -> bool:
	if not is_instance_valid(player):
		return false
	var player_cell := terrain.local_to_map(terrain.to_local(player.global_position))
	return Vector2(player_cell).distance_to(Vector2(cell)) <= 5.0


func save_world(show_notice: bool = true) -> bool:
	var edits: Dictionary = world_edits.duplicate()
	biome_world_edits[String(current_biome_id)] = edits.duplicate(true)
	biome_player_positions[String(current_biome_id)] = [player.global_position.x, player.global_position.y] if player else [0.0, 0.0]
	var data := {
		"version": 2,
		"seed": world_seed,
		"biome_id": String(current_biome_id),
		"edits": edits,
		"biome_edits": biome_world_edits,
		"biome_player_positions": biome_player_positions,
		"exploration": exploration_state.to_dict(),
		"inventory": _stringify_inventory(inventory.get_snapshot()),
		"opened_chests": opened_chests.keys(),
		"selected_item": String(selected_item),
		"selected_tool_index": selected_tool_index,
		"player_x": player.global_position.x if player else 0.0,
		"player_y": player.global_position.y if player else 0.0,
		"character_appearance": player.get_node("Visual").call("get_appearance_data") if player else {}
	}
	var file := FileAccess.open(save_path, FileAccess.WRITE)
	if file == null:
		if show_notice:
			_show_notice("Save failed: cannot open save file")
		return false
	file.store_string(JSON.stringify(data))
	file.close()
	if show_notice:
		_show_notice("World saved locally")
	return true


func load_world() -> bool:
	if not FileAccess.file_exists(save_path):
		return false
	var file := FileAccess.open(save_path, FileAccess.READ)
	if file == null:
		return false
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	file.close()
	if not parsed is Dictionary or not int(parsed.get("version", 0)) in [1, 2]:
		return false
	if int(parsed.get("version", 0)) >= 2:
		exploration_state.from_dict(parsed.get("exploration", {}))
		current_biome_id = exploration_state.current_biome_id
		biome_world_edits = parsed.get("biome_edits", {}).duplicate(true)
		biome_player_positions = parsed.get("biome_player_positions", {}).duplicate(true)
	world_seed = int(parsed.get("seed", world_seed))
	_generate_world()
	_create_biome_props()
	_create_ambient_particles()
	terrain.tile_set = _make_tile_set()
	var edits: Dictionary = parsed.get("edits", {})
	for key in edits:
		var parts := String(key).split(",")
		if parts.size() == 2:
			_set_block(Vector2i(int(parts[0]), int(parts[1])), int(edits[key]))
	inventory = InventoryScript.new()
	inventory.changed.connect(_refresh_hud)
	var saved_inventory: Dictionary = parsed.get("inventory", {})
	for item in saved_inventory:
		inventory.add_item(StringName(item), int(saved_inventory[item]))
	opened_chests.clear()
	for chest_id in parsed.get("opened_chests", []):
		opened_chests[String(chest_id)] = true
	for chest_id in chest_nodes:
		_update_chest_visual(String(chest_id))
		(chest_nodes[chest_id] as Node2D).visible = current_biome_id == &"mushroom_meadow"
	selected_tool_index = clampi(int(parsed.get("selected_tool_index", 0)), 0, TOOL_DEFINITIONS.size() - 1)
	var saved_selection := StringName(parsed.get("selected_item", "dirt"))
	if BLOCKS.has(String(saved_selection)):
		selected_item = saved_selection
	if player:
		player.global_position = Vector2(float(parsed.get("player_x", player.global_position.x)), float(parsed.get("player_y", player.global_position.y)))
		var appearance_data: Dictionary = parsed.get("character_appearance", {})
		player.get_node("Visual").call("apply_appearance_data", appearance_data)
	_refresh_active_chunks(true)
	_refresh_discovery_markers()
	_refresh_map_canvas()
	_refresh_hud()
	return true


func _load_world() -> void:
	if FileAccess.file_exists(save_path):
		# Player is created after terrain; defer full restore until its node exists.
		call_deferred("_restore_after_player_ready")


func _restore_after_player_ready() -> void:
	load_world()


func _stringify_inventory(snapshot: Dictionary) -> Dictionary:
	var result := {}
	for item in snapshot:
		result[String(item)] = int(snapshot[item])
	return result


func _generated_block(cell: Vector2i) -> int:
	if current_biome_id == &"crystal_caverns":
		var depth := cell.y - _surface_y(cell.x)
		if cell.x >= 254 and cell.x <= 256 and depth >= 1 and depth <= 21:
			return AIR
		if cell.x >= 252 and cell.x <= 258 and depth >= 15 and depth <= 21:
			return AIR
	if current_biome_id == &"sky_islands":
		var island_x := cell.x < 170 or (cell.x >= 178 and cell.x <= 350) or cell.x >= 358
		if not island_x:
			return AIR
	var tree_tile := _generated_tree_block(cell)
	if tree_tile != AIR:
		return tree_tile
	var surface := _surface_y(cell.x)
	if cell.y < surface or _is_cave(cell, surface) or _is_chest_room(cell):
		return AIR
	if cell.y == surface:
		return GRASS
	if cell.y < surface + 6:
		return DIRT
	var hash_value := absi(cell.x * 92837111 ^ cell.y * 689287499 ^ world_seed)
	var biome := BiomeCatalogScript.get_biome(current_biome_id)
	var crystal_chance := int(biome.crystal_chance)
	return CRYSTAL if cell.y > surface + 7 and hash_value % crystal_chance == 0 else STONE


func _generated_tree_block(cell: Vector2i) -> int:
	if current_biome_id != &"mushroom_meadow" and current_biome_id != &"whispering_woods":
		return AIR
	for base_x in range(maxi(10, cell.x - 2), mini(WORLD_WIDTH - 10, cell.x + 3)):
		if not _is_tree_base(base_x):
			continue
		var surface := _surface_y(base_x)
		var vertical_offset := surface - cell.y
		var horizontal_offset := absi(cell.x - base_x)
		if horizontal_offset == 0 and vertical_offset >= 1 and vertical_offset <= 5:
			return WOOD
		if vertical_offset >= 4 and vertical_offset <= 7 and horizontal_offset <= 2:
			return LEAVES
	return AIR


func _is_tree_base(x: int) -> bool:
	var tree_hash := absi(x * 73856093 ^ world_seed * 19349663)
	return tree_hash % 37 == 0