extends Node2D
## Local-only terrain/mining prototype.
## All inventory and edits in this scene are temporary and are NOT synced to the server.

const BlockDefinitionScript = preload("res://core/definitions/block_definition.gd")
const InventoryScript = preload("res://systems/inventory/local_inventory.gd")

const TILE_SIZE: int = 24
const WORLD_WIDTH: int = 150
const WORLD_HEIGHT: int = 38
const MAX_REACH_TILES: float = 5.0
const ATLAS_SOURCE_ID: int = 0

var terrain_layer: TileMapLayer
var player: CharacterBody2D
var inventory
var definitions: Dictionary = {}
var cell_blocks: Dictionary = {}
var selected_block_id: StringName = &"dirt"
var target_cell: Vector2i = Vector2i.ZERO
var target_is_valid: bool = false
var inventory_label: Label
var target_outline: Line2D


func _ready() -> void:
	_create_block_definitions()
	inventory = InventoryScript.new()
	inventory.changed.connect(_refresh_inventory_hud)

	# Starting materials are deliberately local test data, not account rewards.
	inventory.add_item(&"grass", 8)
	inventory.add_item(&"dirt", 24)
	inventory.add_item(&"stone", 12)

	_create_terrain_layer()
	_generate_world()
	_create_world_boundaries()

	player = get_node_or_null("Player") as CharacterBody2D
	if player:
		var spawn_x := 5
		player.global_position = Vector2(
			float(spawn_x * TILE_SIZE + TILE_SIZE / 2),
			float(_surface_y(spawn_x) * TILE_SIZE - 14)
		)
		player.z_index = 2

	_create_inventory_hud()
	_refresh_inventory_hud()


func _process(_delta: float) -> void:
	if not is_instance_valid(terrain_layer) or not is_instance_valid(player):
		return

	var mouse_local := terrain_layer.to_local(get_global_mouse_position())
	var next_target := terrain_layer.local_to_map(mouse_local)
	if next_target != target_cell:
		target_cell = next_target

	var next_valid := _is_target_in_range(target_cell)
	if next_valid != target_is_valid:
		target_is_valid = next_valid

	_update_target_outline()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_LEFT:
			_try_mine()
			get_viewport().set_input_as_handled()
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			_try_place()
			get_viewport().set_input_as_handled()
		return

	if event is InputEventKey and event.pressed and not event.echo:
		match event.physical_keycode:
			KEY_1:
				_select_block(&"grass")
			KEY_2:
				_select_block(&"dirt")
			KEY_3:
				_select_block(&"stone")
			KEY_F:
				_try_mine()
			KEY_G:
				_try_place()


func _draw() -> void:
	# Original placeholder landscape; all solid ground is now rendered by TileMapLayer.
	draw_rect(Rect2(-2000, -1200, 8000, 2600), Color("#86c7c3"))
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

	_draw_cloud(Vector2(180, 115))
	_draw_cloud(Vector2(610, 155))
	_draw_cloud(Vector2(1320, 105))
	_draw_platform(Rect2(350, 380, 180, 20))
	_draw_platform(Rect2(690, 300, 140, 20))

	for x in range(12, WORLD_WIDTH, 32):
		var surface := _surface_y(x)
		_draw_mushroom(
			Vector2(float(x * TILE_SIZE + TILE_SIZE / 2), float(surface * TILE_SIZE)),
			Color("#d95f59") if x % 2 == 0 else Color("#e0a84f")
		)



func _create_target_outline() -> void:
	target_outline = Line2D.new()
	target_outline.name = "TargetOutline"
	target_outline.points = PackedVector2Array([
		Vector2(-TILE_SIZE / 2.0, -TILE_SIZE / 2.0),
		Vector2(TILE_SIZE / 2.0, -TILE_SIZE / 2.0),
		Vector2(TILE_SIZE / 2.0, TILE_SIZE / 2.0),
		Vector2(-TILE_SIZE / 2.0, TILE_SIZE / 2.0)
	])
	target_outline.closed = true
	target_outline.width = 2.0
	target_outline.z_index = 3
	add_child(target_outline)
	_update_target_outline()


func _update_target_outline() -> void:
	if not is_instance_valid(target_outline) or not is_instance_valid(terrain_layer):
		return
	if not _is_cell_in_bounds(target_cell):
		target_outline.visible = false
		return

	target_outline.visible = true
	target_outline.position = to_local(
		terrain_layer.to_global(terrain_layer.map_to_local(target_cell))
	)
	target_outline.default_color = Color("#fff0a8") if target_is_valid else Color("#df7777")


func _create_block_definitions() -> void:
	definitions[&"grass"] = _make_definition(&"grass", "Grass", 0.35, &"grass", Vector2i(0, 0))
	definitions[&"dirt"] = _make_definition(&"dirt", "Dirt", 0.45, &"dirt", Vector2i(1, 0))
	definitions[&"stone"] = _make_definition(&"stone", "Stone", 1.1, &"stone", Vector2i(2, 0))


func _make_definition(
	block_id: StringName,
	title: String,
	hardness: float,
	drop_id: StringName,
	atlas_coords: Vector2i
) -> Resource:
	var definition = BlockDefinitionScript.new()
	definition.id = block_id
	definition.display_name = title
	definition.hardness_seconds = hardness
	definition.drop_item_id = drop_id
	definition.atlas_coords = atlas_coords
	definition.is_solid = true
	return definition


func _create_terrain_layer() -> void:
	terrain_layer = TileMapLayer.new()
	terrain_layer.name = "GeneratedTerrain"
	terrain_layer.z_index = 1
	terrain_layer.tile_set = _build_runtime_tile_set()
	add_child(terrain_layer)
	_create_target_outline()


func _build_runtime_tile_set() -> TileSet:
	var tile_set := TileSet.new()
	tile_set.tile_size = Vector2i(TILE_SIZE, TILE_SIZE)
	tile_set.add_physics_layer()
	tile_set.set_physics_layer_collision_layer(0, 1)
	tile_set.set_physics_layer_collision_mask(0, 1)

	var atlas := TileSetAtlasSource.new()
	atlas.texture = ImageTexture.create_from_image(_build_pixel_atlas())
	atlas.texture_region_size = Vector2i(TILE_SIZE, TILE_SIZE)

	for atlas_x in range(3):
		var coords := Vector2i(atlas_x, 0)
		atlas.create_tile(coords)
		var tile_data := atlas.get_tile_data(coords, 0)
		tile_data.set_collision_polygons_count(0, 1)
		tile_data.set_collision_polygon_points(
			0,
			0,
			PackedVector2Array([
				Vector2(0, 0),
				Vector2(TILE_SIZE, 0),
				Vector2(TILE_SIZE, TILE_SIZE),
				Vector2(0, TILE_SIZE)
			])
		)

	tile_set.add_source(atlas, ATLAS_SOURCE_ID)
	return tile_set


func _build_pixel_atlas() -> Image:
	var image := Image.create(TILE_SIZE * 3, TILE_SIZE, false, Image.FORMAT_RGBA8)
	image.fill(Color.TRANSPARENT)
	_paint_block(image, 0, Color("#8a6045"), Color("#78ad62"), 0)
	_paint_block(image, 1, Color("#8a6045"), Color("#a87955"), 1)
	_paint_block(image, 2, Color("#777d83"), Color("#a6a8a0"), 2)
	return image


func _paint_block(image: Image, atlas_x: int, base_color: Color, accent_color: Color, variant: int) -> void:
	for y in range(TILE_SIZE):
		for x in range(TILE_SIZE):
			var color := base_color
			if variant == 0 and y < 5:
				color = accent_color
			elif (x * 7 + y * 11 + variant * 3) % 13 == 0:
				color = accent_color

			if x == 0 or y == 0:
				color = color.darkened(0.16)
			elif x == TILE_SIZE - 1 or y == TILE_SIZE - 1:
				color = color.darkened(0.08)

			image.set_pixel(atlas_x * TILE_SIZE + x, y, color)


func _generate_world() -> void:
	for x in range(WORLD_WIDTH):
		var surface_y := _surface_y(x)
		for y in range(surface_y, WORLD_HEIGHT):
			var block_id: StringName = &"stone"
			if y == surface_y:
				block_id = &"grass"
			elif y < surface_y + 5:
				block_id = &"dirt"
			_set_block(Vector2i(x, y), block_id)


func _surface_y(x: int) -> int:
	var wave := sin(float(x) * 0.07) * 2.0 + sin(float(x) * 0.021) * 2.0
	return clampi(18 + roundi(wave), 14, 22)


func _set_block(cell: Vector2i, block_id: StringName) -> bool:
	if not _is_cell_in_bounds(cell) or not definitions.has(block_id):
		return false

	var definition = definitions[block_id]
	cell_blocks[cell] = block_id
	terrain_layer.set_cell(cell, ATLAS_SOURCE_ID, definition.atlas_coords)
	return true


func _try_mine() -> void:
	if not _is_target_in_range(target_cell) or not cell_blocks.has(target_cell):
		return

	var block_id: StringName = cell_blocks[target_cell]
	var definition = definitions.get(block_id)
	if definition == null:
		return

	terrain_layer.erase_cell(target_cell)
	cell_blocks.erase(target_cell)
	inventory.add_item(definition.drop_item_id, 1)
	queue_redraw()


func _try_place() -> void:
	if not _is_target_in_range(target_cell):
		return
	if cell_blocks.has(target_cell) or not definitions.has(selected_block_id):
		return
	if inventory.get_quantity(selected_block_id) <= 0:
		return

	var player_cell := _get_player_cell()
	if player_cell == target_cell:
		return

	var target_center := terrain_layer.to_global(terrain_layer.map_to_local(target_cell))
	if player.global_position.distance_to(target_center) < TILE_SIZE * 0.85:
		return

	if not inventory.consume_item(selected_block_id, 1):
		return
	if not _set_block(target_cell, selected_block_id):
		inventory.add_item(selected_block_id, 1)
		return

	queue_redraw()


func _is_target_in_range(cell: Vector2i) -> bool:
	if not _is_cell_in_bounds(cell) or not is_instance_valid(player):
		return false
	return Vector2(_get_player_cell()).distance_to(Vector2(cell)) <= MAX_REACH_TILES


func _get_player_cell() -> Vector2i:
	return terrain_layer.local_to_map(terrain_layer.to_local(player.global_position))


func _is_cell_in_bounds(cell: Vector2i) -> bool:
	return cell.x >= 0 and cell.y >= 0 and cell.x < WORLD_WIDTH and cell.y < WORLD_HEIGHT


func _select_block(block_id: StringName) -> void:
	if not definitions.has(block_id):
		return
	selected_block_id = block_id
	_refresh_inventory_hud()


func _create_world_boundaries() -> void:
	_add_boundary(-TILE_SIZE / 2.0)
	_add_boundary(WORLD_WIDTH * TILE_SIZE + TILE_SIZE / 2.0)


func _add_boundary(x_position: float) -> void:
	var body := StaticBody2D.new()
	body.position = Vector2(x_position, WORLD_HEIGHT * TILE_SIZE / 2.0)

	var shape := RectangleShape2D.new()
	shape.size = Vector2(TILE_SIZE, WORLD_HEIGHT * TILE_SIZE * 2.0)

	var collider := CollisionShape2D.new()
	collider.shape = shape
	body.add_child(collider)
	add_child(body)


func _create_inventory_hud() -> void:
	var canvas := CanvasLayer.new()
	canvas.name = "LocalTestHUD"
	add_child(canvas)

	inventory_label = Label.new()
	inventory_label.position = Vector2(16, 14)
	inventory_label.add_theme_color_override("font_color", Color("#263447"))
	inventory_label.add_theme_color_override("font_shadow_color", Color("#fff0cf"))
	inventory_label.add_theme_constant_override("shadow_offset_x", 1)
	inventory_label.add_theme_constant_override("shadow_offset_y", 1)
	inventory_label.add_theme_font_size_override("font_size", 16)
	canvas.add_child(inventory_label)


func _refresh_inventory_hud() -> void:
	if not is_instance_valid(inventory_label) or inventory == null:
		return

	inventory_label.text = (
		"LOCAL TEST INVENTORY  •  not synced\n"
		+ "1 Grass: %d    2 Dirt: %d    3 Stone: %d\n"
		+ "Selected: %s (%d)\n"
		+ "LMB/F: mine    RMB/G: place"
	) % [
		inventory.get_quantity(&"grass"),
		inventory.get_quantity(&"dirt"),
		inventory.get_quantity(&"stone"),
		String(selected_block_id),
		inventory.get_quantity(selected_block_id)
	]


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
