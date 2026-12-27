extends SceneTree
## Milestone integration: biome gates, globe map, travel, per-biome edits and persistence.

const SandboxScene = preload("res://scenes/territory/sandbox_world.tscn")

func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var save_path := "user://mushmind_biome_exploration_test.json"
	if FileAccess.file_exists(save_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
	var world := SandboxScene.instantiate()
	world.save_path = save_path
	root.add_child(world)
	await process_frame
	await process_frame

	assert(world.current_biome_id == &"mushroom_meadow", "New players should begin in Mushroom Meadow")
	assert(world.map_canvas != null, "The global map should be part of the playable HUD")
	assert(world.map_canvas.unlocked.has("mushroom_meadow"), "The starter biome should be visible on the map")

	var meadow_cell := Vector2i(20, world._surface_y(20) + 2)
	assert(world._set_block(meadow_cell, 5), "Meadow edits should be accepted")
	assert(world.exploration_state.discover_point("meadow_mushroom_ring", &"mushroom_meadow"), "First landmark should be discoverable")
	assert(world.exploration_state.discover_point("meadow_whispering_stone", &"mushroom_meadow"), "Second landmark should be discoverable")
	assert(world.exploration_state.can_travel_to(&"whispering_woods"), "Two meadow discoveries should unlock Whispering Woods")
	assert(not world.exploration_state.can_travel_to(&"forgotten_library"), "The archive should remain hidden before the final meadow landmark")
	assert(world.exploration_state.discover_point("meadow_cave_entrance", &"mushroom_meadow"), "The cave entrance should be discoverable")
	assert(world.exploration_state.can_travel_to(&"forgotten_library"), "Three meadow discoveries should unlock the Forgotten Library")
	assert(world.exploration_state.can_travel_to(&"crystal_caverns"), "Finding the cave entrance should unlock Crystal Caverns")

	world._travel_to_biome(&"whispering_woods")
	assert(world.current_biome_id == &"whispering_woods", "Travel should switch the active biome")
	assert(world.world_seed == 81733, "Each biome should use its own deterministic seed")
	var woods_cell := Vector2i(30, world._surface_y(30) + 3)
	assert(world._set_block(woods_cell, 4), "Woods edits should be accepted")

	world._travel_to_biome(&"mushroom_meadow")
	assert(world.get_block(meadow_cell) == 5, "Returning to the meadow should restore its independent edits")
	world._travel_to_biome(&"whispering_woods")
	assert(world.get_block(woods_cell) == 4, "Returning to the woods should restore its independent edits")

	world._travel_to_biome(&"forgotten_library")
	assert(world.current_biome_id == &"forgotten_library", "The library should be travelable after meadow exploration")
	world._travel_to_biome(&"crystal_caverns")
	assert(world.current_biome_id == &"crystal_caverns", "The caverns should be travelable after finding the cave entrance")
	assert(world.exploration_state.can_travel_to(&"sky_islands"), "Visiting the three frontier regions should unlock Sky Islands")

	world._travel_to_biome(&"sky_islands")
	assert(world.current_biome_id == &"sky_islands", "Sky Islands should become reachable at the end of the first exploration chain")
	assert(world.get_block(Vector2i(174, world._surface_y(174) + 3)) == 0, "Sky Islands should contain a deliberate gap between floating landmasses")
	assert(world.save_world(), "Exploration and biome state should save")

	world.queue_free()
	await process_frame
	var restored := SandboxScene.instantiate()
	restored.save_path = save_path
	root.add_child(restored)
	await process_frame
	await process_frame
	assert(restored.current_biome_id == &"sky_islands", "Current biome should survive reload")
	assert(restored.biome_prop_nodes.any(func(prop: Sprite2D) -> bool: return prop.name.begins_with("BiomeProp_5_")), "Saved biome should rebuild its own sky-island props")
	assert(restored.ambient_motes.size() == 24, "Saved biome should restore its ambient particle profile")
	assert(restored.exploration_state.discovered_count() == 3, "Discovered landmarks should survive reload")
	assert(restored.exploration_state.can_travel_to(&"sky_islands"), "Unlocked regions should survive reload")
	restored._travel_to_biome(&"whispering_woods")
	assert(restored.get_block(woods_cell) == 4, "Per-biome terrain edits should survive application reload")

	restored.queue_free()
	await process_frame
	if FileAccess.file_exists(save_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
	print("MushMind biome exploration end-to-end integration passed.")
	quit(0)
