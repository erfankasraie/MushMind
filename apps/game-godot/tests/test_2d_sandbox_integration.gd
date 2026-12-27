extends SceneTree
## Milestone integration: mine -> visible drop -> pickup -> place -> save -> reload.

const SandboxScene = preload("res://scenes/territory/sandbox_world.tscn")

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

	var target := Vector2i(8, world._surface_y(8) + 1)
	var original := world.get_block(target)
	assert(original != 0, "Expected generated dirt below the surface")
	var initial_drops := world.drops.size()
	assert(world.mine_block(target), "Mining should remove a solid block")
	assert(world.get_block(target) == 0, "Mined tile must become visibly empty")
	assert(world.drops.size() == initial_drops + 1, "Mining must spawn a visible drop")
	var drop: Area2D = world.drops.back()
	var item_id := StringName(drop.name.trim_prefix("Drop_"))
	var before_pickup := world.inventory.get_quantity(item_id)
	assert(world.collect_drop(drop, item_id), "Drop pickup should succeed")
	assert(world.inventory.get_quantity(item_id) == before_pickup + 1, "Pickup must update inventory")

	world.select_item(item_id)
	var placement := Vector2i(9, world._surface_y(9) - 1)
	assert(world.get_block(placement) == 0, "Placement target should be empty")
	world.player.global_position = world.terrain.to_global(world.terrain.map_to_local(placement + Vector2i(-2, 0)))
	assert(world.place_block(placement, item_id), "Building should place the selected block")
	assert(world.get_block(placement) != 0, "Placed block must appear in terrain")

	assert(world.save_world(), "Save should succeed")
	var expected_item_count := world.inventory.get_quantity(item_id)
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

	restored.queue_free()
	if FileAccess.file_exists(save_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
	print("MushMind 2D sandbox end-to-end integration passed.")
	quit(0)
