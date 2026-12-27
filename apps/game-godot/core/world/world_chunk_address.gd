class_name WorldChunkAddress
extends RefCounted
## Stable local chunk address anchored to an opaque global region ID.
## The global spherical tessellation/projection is intentionally not encoded here.

const SeedScript = preload("res://core/world/deterministic_world_seed.gd")

const CHUNK_SIZE: int = 64
const GENERATOR_VERSION: int = 1

var world_id: String
var region_id: String
var layer_id: String
var chunk_x: int
var chunk_y: int
var generator_version: int


func _init(
	p_world_id: String,
	p_region_id: String,
	p_layer_id: String,
	p_chunk_x: int,
	p_chunk_y: int,
	p_generator_version: int = GENERATOR_VERSION
) -> void:
	world_id = p_world_id
	region_id = p_region_id
	layer_id = p_layer_id
	chunk_x = p_chunk_x
	chunk_y = p_chunk_y
	generator_version = p_generator_version


func get_canonical_key() -> String:
	return "%s|%s|%s|%d|%d|%d" % [
		world_id,
		region_id,
		layer_id,
		chunk_x,
		chunk_y,
		generator_version
	]


func derive_seed(stream_id: String) -> int:
	return SeedScript.from_string(
		"%s|%s" % [get_canonical_key(), stream_id]
	)


static func tile_to_chunk(tile: Vector2i) -> Vector2i:
	return Vector2i(
		floori(float(tile.x) / float(CHUNK_SIZE)),
		floori(float(tile.y) / float(CHUNK_SIZE))
	)


static func tile_to_local(tile: Vector2i) -> Vector2i:
	return Vector2i(
		posmod(tile.x, CHUNK_SIZE),
		posmod(tile.y, CHUNK_SIZE)
	)
