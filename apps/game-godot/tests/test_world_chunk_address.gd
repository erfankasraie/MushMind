extends SceneTree

const AddressScript = preload("res://core/world/world_chunk_address.gd")
const SeedScript = preload("res://core/world/deterministic_world_seed.gd")

var failures: int = 0


func _initialize() -> void:
	_test_seed_stability()
	_test_stream_isolation()
	_test_chunk_coordinates()
	_test_negative_chunk_coordinates()
	if failures == 0:
		print("World chunk address tests passed.")
		quit(0)
	else:
		push_error("World chunk address tests failed: %d failure(s)." % failures)
		quit(1)


func _check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)


func _test_seed_stability() -> void:
	var first := SeedScript.from_string("mushmind|surface|region-1")
	var second := SeedScript.from_string("mushmind|surface|region-1")
	_check(first == second, "The same canonical input must always produce the same seed.")
	_check(first > 0 and first < SeedScript.MODULUS, "Seed must fit the supported positive range.")


func _test_stream_isolation() -> void:
	var address = AddressScript.new("mushmind", "surface-region-1", "surface", 2, -1, 1)
	var terrain_seed: int = address.derive_seed("terrain")
	var decoration_seed: int = address.derive_seed("decoration")
	_check(terrain_seed != decoration_seed, "Independent generation streams must not share a seed.")
	_check(terrain_seed == address.derive_seed("terrain"), "A stream seed must be stable.")


func _test_chunk_coordinates() -> void:
	_check(
		AddressScript.tile_to_chunk(Vector2i(0, 0)) == Vector2i(0, 0),
		"Origin must map to chunk origin."
	)
	_check(
		AddressScript.tile_to_chunk(Vector2i(63, 64)) == Vector2i(0, 1),
		"Positive coordinates must map to the expected chunk."
	)
	_check(
		AddressScript.tile_to_local(Vector2i(63, 64)) == Vector2i(63, 0),
		"Local coordinates must remain inside a 64x64 chunk."
	)


func _test_negative_chunk_coordinates() -> void:
	_check(
		AddressScript.tile_to_chunk(Vector2i(-1, -64)) == Vector2i(-1, -1),
		"Negative coordinates must use floor-based chunk mapping."
	)
	_check(
		AddressScript.tile_to_local(Vector2i(-1, -64)) == Vector2i(63, 0),
		"Negative local coordinates must wrap into the chunk."
	)
