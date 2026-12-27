extends SceneTree

const Chunk = preload("res://core/world/spherical_local_chunk.gd")


func _initialize() -> void:
	var failures: Array[String] = []
	var first := Chunk.new(41721)
	var second := Chunk.new(41721)

	# Deterministic generation across the full chunk.
	for y in range(Chunk.SIZE):
		for x in range(Chunk.SIZE):
			var cell := Vector2i(x, y)
			if first.get_tile(cell) != second.get_tile(cell):
				failures.append("Terrain generation is not deterministic at %s." % cell)
				break
		if not failures.is_empty():
			break

	# Bounds and editable tile state.
	if first.get_tile(Vector2i(-1, 0)) != Chunk.TILE_AIR:
		failures.append("Out-of-bounds cells must be empty.")
	var edit_cell := Vector2i(32, 32)
	if not first.set_tile(edit_cell, Chunk.TILE_CRYSTAL):
		failures.append("A valid tile edit was rejected.")
	if first.get_tile(edit_cell) != Chunk.TILE_CRYSTAL:
		failures.append("Edited tile value was not retained.")
	if not first.set_tile(edit_cell, Chunk.TILE_AIR):
		failures.append("Mining edit was rejected.")
	if first.get_tile(edit_cell) != Chunk.TILE_AIR:
		failures.append("Mined tile did not become empty.")

	# Chest state survives serialization and restore.
	var chest_cell := Vector2i(37, 32)
	if not first.is_chest(chest_cell):
		failures.append("Expected knowledge chest location is missing.")
	first.open_chest(chest_cell)
	var restored := Chunk.new()
	restored.restore(first.serialize())
	if not restored.chest_opened(chest_cell):
		failures.append("Opened chest state was not restored.")
	if restored.get_tile(edit_cell) != Chunk.TILE_AIR:
		failures.append("Edited terrain was not restored.")

	if failures.is_empty():
		print("MushMind vertical-slice systems test passed.")
		quit(0)
		return

	for failure in failures:
		push_error(failure)
	quit(1)
