extends Node3D
## First playable vertical slice: spherical traversal + editable 64x64 surface chunk.
## All inventory, edits and rewards are local prototype data; no production API is called.

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")
const GeodesicStep = preload("res://core/world/cube_sphere_geodesic_step.gd")
const ParallelTransport = preload("res://core/world/spherical_parallel_transport.gd")
const ChunkScript = preload("res://core/world/spherical_local_chunk.gd")
const PixelCharacter = preload("res://scripts/player/pixel_character.gd")

const PLANET_RADIUS := 4.0
const AVATAR_OFFSET := 0.055
const TILE_SIZE := 0.16
const CHUNK_CENTER := 32
const CAMERA_DISTANCE := 5.2
const CAMERA_HEIGHT := 1.7
const CAMERA_SMOOTHING := 7.0
const MOVE_SPEED := 0.62
const CAMERA_TURN_SPEED := 1.55
const SAVE_PATH := "user://mushmind_vertical_slice.cfg"

const COLOR_GRASS := Color("#6eaa69")
const COLOR_DIRT := Color("#9b704d")
const COLOR_STONE := Color("#687989")
const COLOR_CRYSTAL := Color("#63c8d6")

var projection_mode: int = CubeProjection.ProjectionMode.SPHERIFIED_CUBE
var current_face: int = CubeProjection.Face.POSITIVE_Z
var current_uv := Vector2.ZERO
var surface_normal := Vector3.FORWARD
var camera_forward := Vector3.UP
var spawn_normal := Vector3.FORWARD
var grid_forward := Vector3.UP
var grid_right := Vector3.RIGHT

var chunk: Variant
var inventory: Dictionary = {"grass": 0, "dirt": 0, "stone": 0, "crystal": 0, "spores": 0}
var selected_block: int = ChunkScript.TILE_GRASS
var quiz_active := false
var quiz_message := ""
var elapsed_distance := 0.0

var camera: Camera3D
var avatar: Sprite3D
var avatar_viewport: SubViewport
var hud: Label
var chunk_mesh: MeshInstance3D
var planet: MeshInstance3D
var trail_instance: MeshInstance3D
var trail_points := PackedVector3Array()
var save_status := "New local world"


func _ready() -> void:
	chunk = ChunkScript.new(41721)
	_load_game()
	_create_environment()
	_reset_spawn()
	_create_planet()
	_create_chunk_surface()
	_create_chest_marker()
	_create_avatar()
	_create_camera()
	_create_hud()


func _process(delta: float) -> void:
	_read_camera_input(delta)
	if not quiz_active:
		_move_player(delta)
	_update_camera(delta)
	_update_avatar()
	_update_hud()


func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	var key: int = (event as InputEventKey).physical_keycode
	if quiz_active:
		if key == KEY_1:
			_answer_quiz(1)
		elif key == KEY_2:
			_answer_quiz(2)
		elif key == KEY_3:
			_answer_quiz(3)
		return
	match key:
		KEY_F:
			_mine_target()
		KEY_G:
			_place_target()
		KEY_C:
			_interact_chest()
		KEY_1:
			selected_block = ChunkScript.TILE_GRASS
		KEY_2:
			selected_block = ChunkScript.TILE_DIRT
		KEY_3:
			selected_block = ChunkScript.TILE_STONE
		KEY_V:
			var next_mode := CubeProjection.ProjectionMode.NORMALIZED_CUBE if projection_mode == CubeProjection.ProjectionMode.SPHERIFIED_CUBE else CubeProjection.ProjectionMode.SPHERIFIED_CUBE
			var remapped: Dictionary = CubeProjection.unproject(surface_normal, next_mode)
			if bool(remapped.get("valid", false)):
				projection_mode = next_mode
				current_face = int(remapped.face)
				current_uv = remapped.uv
			_rebuild_chunk_surface()
		KEY_R:
			_reset_spawn()
		KEY_F5:
			_save_game()


func _create_environment() -> void:
	var world := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color("#101a24")
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.65, 0.72, 0.82)
	environment.ambient_light_energy = 0.9
	world.environment = environment
	add_child(world)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-38.0, -25.0, 0.0)
	sun.light_energy = 1.25
	add_child(sun)


func _create_planet() -> void:
	planet = MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = PLANET_RADIUS
	sphere.height = PLANET_RADIUS * 2.0
	sphere.radial_segments = 96
	sphere.rings = 48
	planet.mesh = sphere
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("#26394c")
	material.roughness = 1.0
	planet.material_override = material
	add_child(planet)
	chunk_mesh = MeshInstance3D.new()
	chunk_mesh.name = "Editable64x64SurfaceChunk"
	add_child(chunk_mesh)
	trail_instance = MeshInstance3D.new()
	add_child(trail_instance)


func _create_chunk_surface() -> void:
	_rebuild_chunk_surface()


func _rebuild_chunk_surface() -> void:
	var vertices := PackedVector3Array()
	var colors := PackedColorArray()
	var normals := PackedVector3Array()
	var indices := PackedInt32Array()
	for y in range(ChunkScript.SIZE):
		for x in range(ChunkScript.SIZE):
			var cell := Vector2i(x, y)
			var tile_id: int = int(chunk.get_tile(cell))
			if tile_id == ChunkScript.TILE_AIR:
				continue
			var base_index := vertices.size()
			var p0 := _cell_surface_point(Vector2(x, y))
			var p1 := _cell_surface_point(Vector2(x + 1, y))
			var p2 := _cell_surface_point(Vector2(x + 1, y + 1))
			var p3 := _cell_surface_point(Vector2(x, y + 1))
			vertices.append_array([p0, p1, p2, p3])
			normals.append_array([p0.normalized(), p1.normalized(), p2.normalized(), p3.normalized()])
			var color := _tile_color(tile_id)
			colors.append_array([color, color.lightened(0.035), color.darkened(0.04), color.darkened(0.015)])
			indices.append_array([
				base_index, base_index + 1, base_index + 2,
				base_index, base_index + 2, base_index + 3
			])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	if vertices.size() > 0:
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		var material := StandardMaterial3D.new()
		material.vertex_color_use_as_albedo = true
		material.roughness = 0.96
		mesh.surface_set_material(0, material)
	chunk_mesh.mesh = mesh


func _cell_surface_point(grid_position: Vector2) -> Vector3:
	var local_x := (grid_position.x - float(CHUNK_CENTER)) * TILE_SIZE / PLANET_RADIUS
	var local_y := (grid_position.y - float(CHUNK_CENTER)) * TILE_SIZE / PLANET_RADIUS
	var tangent := grid_right * local_x + grid_forward * local_y
	var angle := tangent.length()
	var normal := spawn_normal if angle < 0.000001 else (spawn_normal * cos(angle) + tangent.normalized() * sin(angle)).normalized()
	return normal * (PLANET_RADIUS + 0.012)


func _tile_color(tile_id: int) -> Color:
	match tile_id:
		ChunkScript.TILE_GRASS: return COLOR_GRASS
		ChunkScript.TILE_DIRT: return COLOR_DIRT
		ChunkScript.TILE_STONE: return COLOR_STONE
		ChunkScript.TILE_CRYSTAL: return COLOR_CRYSTAL
	return Color.TRANSPARENT



func _create_chest_marker() -> void:
	var chest := MeshInstance3D.new()
	chest.name = "KnowledgeChestMarker"
	var box := BoxMesh.new()
	box.size = Vector3(0.20, 0.14, 0.16)
	chest.mesh = box
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("#d99a43")
	material.metallic = 0.18
	material.roughness = 0.55
	chest.material_override = material
	chest.position = _cell_surface_point(Vector2(37.5, 32.5)) + spawn_normal * 0.12
	add_child(chest)


func _create_avatar() -> void:
	avatar_viewport = SubViewport.new()
	avatar_viewport.size = Vector2i(40, 48)
	avatar_viewport.transparent_bg = true
	avatar_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(avatar_viewport)
	var pixel_art := Node2D.new()
	pixel_art.position = Vector2(20.0, 23.0)
	pixel_art.set_script(PixelCharacter)
	avatar_viewport.add_child(pixel_art)
	avatar = Sprite3D.new()
	avatar.name = "PlayerPixelAvatar"
	avatar.texture = avatar_viewport.get_texture()
	avatar.pixel_size = 0.023
	avatar.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	add_child(avatar)


func _create_camera() -> void:
	camera = Camera3D.new()
	camera.fov = 58.0
	camera.current = true
	add_child(camera)


func _create_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Label.new()
	hud.position = Vector2(18, 14)
	hud.size = Vector2(1050, 230)
	hud.add_theme_font_size_override("font_size", 15)
	hud.add_theme_color_override("font_color", Color("#f0f5ff"))
	hud.add_theme_color_override("font_shadow_color", Color("#101820"))
	hud.add_theme_constant_override("shadow_offset_x", 1)
	hud.add_theme_constant_override("shadow_offset_y", 1)
	layer.add_child(hud)


func _reset_spawn() -> void:
	current_face = CubeProjection.Face.POSITIVE_Z
	current_uv = Vector2.ZERO
	surface_normal = CubeProjection.project(current_face, current_uv, projection_mode)
	spawn_normal = surface_normal
	grid_forward = _project_tangent(Vector3.UP, spawn_normal)
	grid_right = grid_forward.cross(spawn_normal).normalized()
	camera_forward = grid_forward
	elapsed_distance = 0.0
	trail_points.clear()
	trail_points.append(surface_normal * (PLANET_RADIUS + 0.025))
	_update_avatar()


func _project_tangent(vector: Vector3, normal: Vector3) -> Vector3:
	var projected: Vector3 = vector - normal * vector.dot(normal)
	if projected.length_squared() < 0.000001:
		var fallback: Vector3 = Vector3.RIGHT if absf(normal.dot(Vector3.RIGHT)) < 0.9 else Vector3.FORWARD
		projected = fallback - normal * fallback.dot(normal)
	return projected.normalized()


func _read_camera_input(delta: float) -> void:
	var turn := 0.0
	if Input.is_physical_key_pressed(KEY_Q):
		turn += 1.0
	if Input.is_physical_key_pressed(KEY_E):
		turn -= 1.0
	if absf(turn) > 0.0:
		camera_forward = camera_forward.rotated(surface_normal, turn * CAMERA_TURN_SPEED * delta).normalized()


func _move_player(delta: float) -> void:
	var input := Vector2.ZERO
	if Input.is_physical_key_pressed(KEY_A): input.x -= 1.0
	if Input.is_physical_key_pressed(KEY_D): input.x += 1.0
	if Input.is_physical_key_pressed(KEY_W): input.y -= 1.0
	if Input.is_physical_key_pressed(KEY_S): input.y += 1.0
	if input.length_squared() < 0.001:
		return
	input = input.normalized()
	var right := camera_forward.cross(surface_normal).normalized()
	var tangent := (right * input.x - camera_forward * input.y).normalized()
	var old_normal := surface_normal
	var angle := MOVE_SPEED * delta
	var result: Dictionary = GeodesicStep.advance(current_face, current_uv, tangent, angle, projection_mode)
	if not bool(result.get("valid", false)):
		return
	var carried := ParallelTransport.transport_tangent(camera_forward, old_normal, result.normal)
	if not bool(carried.get("valid", false)):
		return
	current_face = int(result.face)
	current_uv = result.uv
	surface_normal = result.normal
	camera_forward = carried.direction.normalized()
	elapsed_distance += angle * PLANET_RADIUS
	trail_points.append(surface_normal * (PLANET_RADIUS + 0.02))
	if trail_points.size() > 90:
		trail_points.remove_at(0)
	_rebuild_trail()


func _player_cell() -> Vector2i:
	var cosine := clampf(spawn_normal.dot(surface_normal), -1.0, 1.0)
	var angle := acos(cosine)
	var tangent := surface_normal - spawn_normal * cosine
	var local := Vector2.ZERO
	if tangent.length_squared() > 0.000001:
		tangent = tangent.normalized()
		local.x = tangent.dot(grid_right) * angle * PLANET_RADIUS
		local.y = tangent.dot(grid_forward) * angle * PLANET_RADIUS
	return Vector2i(
		clampi(CHUNK_CENTER + floori(local.x / TILE_SIZE), 0, ChunkScript.SIZE - 1),
		clampi(CHUNK_CENTER + floori(local.y / TILE_SIZE), 0, ChunkScript.SIZE - 1)
	)


func _target_cell() -> Vector2i:
	var forward_x := camera_forward.dot(grid_right)
	var forward_y := camera_forward.dot(grid_forward)
	var step := Vector2i(roundi(forward_x), roundi(forward_y))
	if step == Vector2i.ZERO:
		step = Vector2i(0, -1)
	return _player_cell() + step


func _mine_target() -> void:
	var cell := _target_cell()
	var tile_id: int = int(chunk.get_tile(cell))
	if tile_id == ChunkScript.TILE_AIR:
		quiz_message = "No block in reach."
		return
	if chunk.set_tile(cell, ChunkScript.TILE_AIR):
		var item := _item_for_tile(tile_id)
		inventory[item] = int(inventory.get(item, 0)) + 1
		_rebuild_chunk_surface()
		_save_game()
		quiz_message = "Collected 1 %s." % item


func _place_target() -> void:
	var cell := _target_cell()
	if chunk.get_tile(cell) != ChunkScript.TILE_AIR:
		quiz_message = "That space is occupied."
		return
	var item := _item_for_tile(selected_block)
	if int(inventory.get(item, 0)) <= 0:
		quiz_message = "No %s in inventory." % item
		return
	inventory[item] = int(inventory[item]) - 1
	chunk.set_tile(cell, selected_block)
	_rebuild_chunk_surface()
	_save_game()
	quiz_message = "Placed %s." % item


func _item_for_tile(tile_id: int) -> String:
	match tile_id:
		ChunkScript.TILE_GRASS: return "grass"
		ChunkScript.TILE_DIRT: return "dirt"
		ChunkScript.TILE_STONE: return "stone"
		ChunkScript.TILE_CRYSTAL: return "crystal"
	return "unknown"


func _interact_chest() -> void:
	var cell := _player_cell()
	var chest_cell := Vector2i(37, 32)
	if cell.distance_to(chest_cell) > 3:
		quiz_message = "Explore a little farther to find the nearby chest."
		return
	if chunk.chest_opened(chest_cell):
		quiz_message = "This knowledge chest is already open."
		return
	quiz_active = true
	quiz_message = "KNOWLEDGE CHEST: Which rock forms when lava cools?  1) Igneous  2) Sedimentary  3) Metamorphic"


func _answer_quiz(choice: int) -> void:
	quiz_active = false
	var chest_cell := Vector2i(37, 32)
	if choice == 1:
		chunk.open_chest(chest_cell)
		inventory["crystal"] = int(inventory.get("crystal", 0)) + 3
		inventory["spores"] = int(inventory.get("spores", 0)) + 10
		quiz_message = "Correct! Chest opened: +3 crystals, +10 local spores."
	else:
		quiz_message = "Not quite. The chest stays locked; try again with C."
	_save_game()


func _update_camera(delta: float) -> void:
	var target := surface_normal * (PLANET_RADIUS + AVATAR_OFFSET)
	var desired := target + surface_normal * CAMERA_HEIGHT - camera_forward * CAMERA_DISTANCE
	camera.global_position = camera.global_position.lerp(desired, 1.0 - exp(-CAMERA_SMOOTHING * delta))
	camera.look_at(target, surface_normal)


func _update_avatar() -> void:
	if is_instance_valid(avatar):
		avatar.position = surface_normal * (PLANET_RADIUS + AVATAR_OFFSET)


func _rebuild_trail() -> void:
	var mesh := ImmediateMesh.new()
	if trail_points.size() >= 2:
		var material := StandardMaterial3D.new()
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		material.albedo_color = Color("#f6b35d")
		mesh.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, material)
		for point in trail_points:
			mesh.surface_add_vertex(point)
		mesh.surface_end()
	trail_instance.mesh = mesh


func _save_game() -> void:
	var config := ConfigFile.new()
	config.set_value("world", "chunk", chunk.serialize())
	config.set_value("player", "inventory", inventory)
	config.set_value("player", "selected_block", selected_block)
	config.set_value("player", "projection_mode", projection_mode)
	var error := config.save(SAVE_PATH)
	save_status = "Saved locally" if error == OK else "Save failed (%d)" % error


func _load_game() -> void:
	var config := ConfigFile.new()
	if config.load(SAVE_PATH) != OK:
		inventory = {"grass": 12, "dirt": 18, "stone": 8, "crystal": 0, "spores": 0}
		return
	chunk.restore(config.get_value("world", "chunk", {}))
	inventory = config.get_value("player", "inventory", inventory)
	selected_block = int(config.get_value("player", "selected_block", selected_block))
	projection_mode = int(config.get_value("player", "projection_mode", projection_mode))
	save_status = "Loaded local save"


func _update_hud() -> void:
	var cell := _player_cell()
	var target := _target_cell()
	var selected_name := _item_for_tile(selected_block)
	var projection_name := "Spherified Cube" if projection_mode == CubeProjection.ProjectionMode.SPHERIFIED_CUBE else "Normalized Cube"
	var status := quiz_message if not quiz_message.is_empty() else "Explore, mine, build and discover the knowledge chest."
	hud.text = "MUSHMIND | SPHERICAL WORLD — PLAYABLE SLICE\n"
	hud.text += "Projection: %s   Face: %d   Cell: %d,%d   Travel: %.1fm\n" % [projection_name, current_face, cell.x, cell.y, elapsed_distance]
	hud.text += "WASD Move | Q/E Camera | F Mine | G Build | C Chest | 1/2/3 Select block | V Projection | F5 Save\n"
	hud.text += "Inventory  Grass %d   Dirt %d   Stone %d   Crystal %d   Spores %d   Selected: %s\n" % [
		int(inventory.get("grass", 0)), int(inventory.get("dirt", 0)), int(inventory.get("stone", 0)),
		int(inventory.get("crystal", 0)), int(inventory.get("spores", 0)), selected_name
	]
	hud.text += "Target: %d,%d   %s   %s" % [target.x, target.y, save_status, status]
