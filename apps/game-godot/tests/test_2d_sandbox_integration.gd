extends SceneTree
## Milestone integration: mine -> visible drop -> pickup -> place -> save -> reload.

const SandboxScene = preload("res://scenes/territory/sandbox_world.tscn")
const WORLD_WIDTH := 512
const WORLD_HEIGHT := 128
const TILE_SIZE := 24
const DIRT := 2
const WOOD := 7
const LEAVES := 8

func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var save_path := "user://mushmind_sandbox_integration_test.json"
	if FileAccess.file_exists(save_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
	var world := SandboxScene.instantiate()
	world.save_path = save_path
	root.add_child(world)
	await process_frame
	await process_frame

	assert(WORLD_WIDTH == 512 and WORLD_HEIGHT == 128, "Starter region should span sixteen logical chunks")
	assert(world.chest_nodes.size() == 5, "All five knowledge chest tiers should be placed")
	assert(world.tool_label.text.contains("Pickaxe"), "The starter tool should be visible in the HUD")
	world._cycle_tool()
	assert(world.tool_label.text.contains("Axe"), "Cycling tools should refresh the HUD label")
	world._cycle_tool()
	world._cycle_tool()
	assert(world.tool_label.text.contains("Pickaxe"), "Tool cycling should wrap around to the pickaxe")
	var pickaxe_stone_time: float = world.get_mining_duration(3)
	var pickaxe_wood_time: float = world.get_mining_duration(WOOD)
	world.selected_tool_index = 1
	var axe_wood_time: float = world.get_mining_duration(WOOD)
	var axe_stone_time: float = world.get_mining_duration(3)
	assert(axe_wood_time < pickaxe_wood_time, "The axe should mine wood faster than the pickaxe")
	assert(axe_stone_time > pickaxe_stone_time, "The axe should be inefficient against stone")
	world.selected_tool_index = 2
	assert(world.get_mining_duration(DIRT) < world.get_mining_duration(3), "The shovel should specialize in soil")
	world.selected_tool_index = 0
	world._refresh_hud()
	var character_visual: Node = world.player.get_node("Visual")
	character_visual.call("start_tool_swing", "pickaxe")
	var held_tool := character_visual.get_node("ToolPivot/HeldTool") as Sprite2D
	assert(held_tool.texture != null, "The player should render a pixel-art held tool")
	world.mining_cell = Vector2i(8, world._surface_y(8) + 1)
	world._update_mining_cracks(0.9)
	assert(world.mining_crack_overlay.visible, "Mining progress should show a crack overlay")
	assert(world.mining_crack_lines.all(func(crack: Line2D) -> bool: return crack.visible), "Late mining stages should reveal all crack branches")
	world._update_mining_cracks(0.0)
	assert(not world.mining_crack_overlay.visible, "Cracks should disappear when mining stops")
	assert(world.active_chunks.size() < 16, "Only nearby chunks should be resident")
	var edge_cell := Vector2i(12, world._surface_y(12) + 1)
	var edge_variant: int = world._atlas_coords_for_cell(edge_cell, DIRT).y
	var open_left := edge_cell + Vector2i.LEFT
	var saved_left: int = world.get_block(open_left)
	world._set_block(open_left, 0)
	var left_edge_variant: int = world._atlas_coords_for_cell(edge_cell, DIRT).y
	world._set_block(open_left, saved_left)
	assert(edge_variant != left_edge_variant, "Dirt atlas selection should react to newly exposed side edges")
	var stable_variant: int = world._atlas_coords_for_cell(edge_cell, DIRT).y
	assert(stable_variant == world._atlas_coords_for_cell(edge_cell, DIRT).y, "Terrain edge selection should remain deterministic")

	var far_cell := Vector2i(500, world._surface_y(500) - 1)
	assert(world._set_block(far_cell, DIRT), "Edits in unloaded chunks should be accepted")
	world.player.global_position = world.terrain.to_global(world.terrain.map_to_local(far_cell))
	world._refresh_active_chunks()
	assert(world.active_chunks.has("7,0"), "Moving far should stream in the destination chunk")
	assert(world.terrain.get_cell_source_id(far_cell) == 0, "Streamed chunk should render persisted edits")
	world.player.global_position = Vector2(8 * TILE_SIZE, world._surface_y(8) * TILE_SIZE - 16)
	world._refresh_active_chunks()
	assert(not world.active_chunks.has("7,0"), "Distant chunks should unload when out of range")
	assert(world.get_block(far_cell) == DIRT, "Unloaded chunk edits must remain in world data")
	assert(world.chest_nodes["deep_chest"].global_position.y > world._surface_y(94) * TILE_SIZE, "Higher-tier chests should be underground")
	var cave_found := false
	for x in range(WORLD_WIDTH):
		for y in range(world._surface_y(x) + 9, WORLD_HEIGHT):
			var cave_cell := Vector2i(x, y)
			if world._is_cave(cave_cell, world._surface_y(x)) and world.get_block(cave_cell) == 0:
				cave_found = true
				break
		if cave_found:
			break
	assert(cave_found, "Procedural underground caves should exist")

	var target := Vector2i(8, world._surface_y(8) + 1)
	var original: int = world.get_block(target)
	assert(original != 0, "Expected generated dirt below the surface")
	var initial_drops: int = world.drops.size()
	assert(world.mine_block(target), "Mining should remove a solid block")
	assert(world.get_block(target) == 0, "Mined tile must become visibly empty")
	assert(world.drops.size() == initial_drops + 1, "Mining must spawn a visible drop")
	var break_effects := world.get_children().filter(func(node: Node) -> bool: return node.name.begins_with("BreakEffect_"))
	assert(not break_effects.is_empty(), "Breaking a block should create a material-specific impact burst")
	var dirt_burst: Node2D = break_effects.back()
	assert(dirt_burst.get_child_count() >= 9, "Soil breaks should include shards and a dust puff")

	var drop: Area2D = world.drops.back()
	var item_icon := drop.get_node("ItemIcon") as Sprite2D
	assert(item_icon.texture != null, "Collected materials should render a pixel-art item icon")
	assert(item_icon.texture_filter == CanvasItem.TEXTURE_FILTER_NEAREST, "Item icons should preserve crisp pixel edges")
	var item_id := StringName(drop.name.trim_prefix("Drop_"))
	var before_pickup: int = world.inventory.get_quantity(item_id)
	assert(world.collect_drop(drop, item_id), "Drop pickup should succeed")
	assert(world.inventory.get_quantity(item_id) == before_pickup + 1, "Pickup must update inventory")

	var tree_x := 50
	var tree_surface: int = world._surface_y(tree_x)
	var tree_trunk_cell := Vector2i(tree_x, tree_surface - 1)
	assert(world.get_block(tree_trunk_cell) == WOOD, "Procedural trees should have harvestable trunks")
	assert(world.get_block(Vector2i(tree_x, tree_surface - 6)) == LEAVES, "Procedural trees should have leaf canopies")
	for offset in range(2):
		var wood_cell := Vector2i(tree_x, tree_surface - 1 - offset)
		assert(world.mine_block(wood_cell), "Tree trunk blocks should be mineable")
		var wood_drop: Area2D = world.drops.back()
		assert(world.collect_drop(wood_drop, &"wood"), "Wood drops should be collectible")
	assert(world.inventory.get_quantity(&"wood") == 2, "Harvesting two trunk blocks should yield two wood")
	var icon_ids: Array[StringName] = [&"grass", &"dirt", &"stone", &"crystal", &"stone_brick", &"crystal_lamp", &"wood", &"leaves", &"wood_plank"]
	var icon_signatures: Dictionary = {}
	for icon_id in icon_ids:
		var icon_image: Image = world._make_item_icon(icon_id).get_image()
		assert(icon_image.get_size() == Vector2i(24, 24), "Every item icon should use the 24px art grid")
		var signature := icon_image.get_data().hex_encode()
		assert(not icon_signatures.has(signature), "Each material should have its own icon silhouette")
		icon_signatures[signature] = true
	assert(icon_signatures.size() == icon_ids.size(), "All nine materials should have visually distinct item icons")

	assert(world.can_craft(&"wood_plank"), "Harvested wood should unlock plank crafting")
	assert(world.craft_item(&"wood_plank"), "Wood should craft into planks")
	assert(world.inventory.get_quantity(&"wood_plank") == 2, "Plank recipe should yield two planks")
	assert(not world.can_craft(&"crystal_lamp"), "Crystal lamp should require mined crystal")
	assert(world.can_craft(&"stone_brick"), "Starter stone should allow a stone-brick recipe")
	assert(world.craft_item(&"stone_brick"), "Crafting should consume materials and create output")
	assert(world.inventory.get_quantity(&"stone_brick") == 1, "Crafted item must enter inventory")

	var next_tier_chest: Node2D = world.chest_nodes["deep_chest"]
	world.player.global_position = next_tier_chest.global_position
	assert(world._nearest_chest_id().is_empty(), "Higher-tier chest must remain sealed before tier one")

	var chest: Node2D = world.chest_nodes["meadow_chest"]
	world.player.global_position = chest.global_position
	world._interact_with_nearest_chest()
	assert(world.active_chest_id == "meadow_chest", "Nearby knowledge chest should open its quiz")
	var crystal_before_reward: int = world.inventory.get_quantity(&"crystal")
	world._answer_chest_question(2)
	assert(not world.opened_chests.has("meadow_chest"), "Wrong answer must not unlock the chest")
	world._answer_chest_question(0)
	assert(world.opened_chests.has("meadow_chest"), "Correct answer should unlock the chest")
	assert(world.inventory.get_quantity(&"crystal") == crystal_before_reward + 2, "Chest reward should enter inventory")
	world.player.global_position = next_tier_chest.global_position
	assert(world._nearest_chest_id() == "deep_chest", "Unlocking tier one should reveal the next chest tier")

	world.select_item(item_id)
	var placement := Vector2i(9, world._surface_y(9) - 1)
	assert(world.get_block(placement) == 0, "Placement target should be empty")
	world.player.global_position = world.terrain.to_global(world.terrain.map_to_local(placement + Vector2i(-2, 0)))
	assert(world.place_block(placement, item_id), "Building should place the selected block")
	assert(world.get_block(placement) != 0, "Placed block must appear in terrain")
	var far_player_cell := Vector2i(500, world._surface_y(500) - 4)
	world.player.global_position = world.terrain.to_global(world.terrain.map_to_local(far_player_cell))
	world._refresh_active_chunks()
	assert(world.active_chunks.has("7,0"), "Player should be in the far chunk before saving")

	world.selected_tool_index = 1
	world._refresh_hud()
	assert(world.save_world(), "Save should succeed")
	var expected_item_count: int = world.inventory.get_quantity(item_id)
	var expected_bricks: int = world.inventory.get_quantity(&"stone_brick")
	var expected_planks: int = world.inventory.get_quantity(&"wood_plank")
	world.queue_free()
	await process_frame

	var restored := SandboxScene.instantiate()
	restored.save_path = save_path
	root.add_child(restored)
	await process_frame
	await process_frame
	assert(restored.get_block(target) == 0, "Mined terrain edit should survive reload")
	assert(restored.get_block(placement) != 0, "Placed block should survive reload")
	assert(restored.inventory.get_quantity(item_id) == expected_item_count, "Inventory should survive reload")
	assert(restored.selected_item == item_id, "Selected hotbar item should survive reload")
	assert(restored.selected_tool_index == 1, "Selected tool should survive reload")
	assert(restored.inventory.get_quantity(&"stone_brick") == expected_bricks, "Crafted items should survive reload")
	assert(restored.inventory.get_quantity(&"wood_plank") == expected_planks, "Wood planks should survive reload")
	assert(restored.opened_chests.has("meadow_chest"), "Chest unlock state should survive reload")
	assert(restored.get_block(far_cell) == DIRT, "Edits in unloaded chunks should survive reload")
	assert(restored.active_chunks.has("7,0"), "Saved player location should restore the correct active chunks")
	assert(restored.terrain.get_cell_source_id(far_cell) == 0, "Reloaded far chunk should render its saved edit")

	restored.queue_free()
	if FileAccess.file_exists(save_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
	print("MushMind 2D sandbox end-to-end integration passed.")
	quit(0)
