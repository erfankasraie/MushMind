extends SceneTree
## Run with:
## godot --headless --path apps/game-godot --script res://tests/test_local_inventory.gd

const InventoryScript = preload("res://systems/inventory/local_inventory.gd")


func _initialize() -> void:
	var inventory = InventoryScript.new()

	assert(inventory.get_quantity(&"dirt") == 0)
	assert(not inventory.add_item(&"", 1))
	assert(not inventory.add_item(&"dirt", 0))
	assert(inventory.add_item(&"dirt", 5))
	assert(inventory.add_item(&"dirt", 3))
	assert(inventory.get_quantity(&"dirt") == 8)
	assert(not inventory.consume_item(&"stone", 1))
	assert(not inventory.consume_item(&"dirt", 0))
	assert(inventory.consume_item(&"dirt", 3))
	assert(inventory.get_quantity(&"dirt") == 5)
	assert(inventory.consume_item(&"dirt", 5))
	assert(inventory.get_quantity(&"dirt") == 0)
	assert(not inventory.consume_item(&"dirt", 1))

	print("PASS: local inventory rules")
	quit(0)
