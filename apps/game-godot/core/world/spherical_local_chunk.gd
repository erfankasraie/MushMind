class_name SphericalLocalChunk
extends RefCounted
## Deterministic 64x64 local gameplay patch anchored to a spherical spawn frame.
## Runtime edits are local-only and serialized by the prototype save store.

const SIZE := 64
const TILE_AIR := 0
const TILE_GRASS := 1
const TILE_DIRT := 2
const TILE_STONE := 3
const TILE_CRYSTAL := 4

var seed: int
var edits: Dictionary = {}
var opened_chests: Dictionary = {}


func _init(p_seed: int = 41721) -> void:
	seed = p_seed


func _key(cell: Vector2i) -> String:
	return "%d,%d" % [cell.x, cell.y]


func in_bounds(cell: Vector2i) -> bool:
	return cell.x >= 0 and cell.y >= 0 and cell.x < SIZE and cell.y < SIZE


func get_tile(cell: Vector2i) -> int:
	if not in_bounds(cell):
		return TILE_AIR
	var key := _key(cell)
	if edits.has(key):
		return int(edits[key])
	var wave := sin(float(cell.x + seed % 31) * 0.19) * 2.0
	var ridge := cos(float(cell.y - seed % 17) * 0.13) * 1.5
	var height_line := 34.0 + wave + ridge
	if float(cell.y) < height_line:
		return TILE_AIR
	var depth := float(cell.y) - height_line
	var hash_value := absi(cell.x * 92837111 ^ cell.y * 689287499 ^ seed)
	if depth < 1.0:
		return TILE_GRASS
	if depth < 4.0:
		return TILE_DIRT
	if hash_value % 37 == 0:
		return TILE_CRYSTAL
	return TILE_STONE


func set_tile(cell: Vector2i, tile_id: int) -> bool:
	if not in_bounds(cell) or tile_id < TILE_AIR or tile_id > TILE_CRYSTAL:
		return false
	edits[_key(cell)] = tile_id
	return true


func is_chest(cell: Vector2i) -> bool:
	return cell == Vector2i(37, 32)


func chest_opened(cell: Vector2i) -> bool:
	return bool(opened_chests.get(_key(cell), false))


func open_chest(cell: Vector2i) -> void:
	opened_chests[_key(cell)] = true


func serialize() -> Dictionary:
	return {
		"seed": seed,
		"edits": edits.duplicate(true),
		"opened_chests": opened_chests.duplicate(true)
	}


func restore(data: Dictionary) -> void:
	seed = int(data.get("seed", seed))
	edits = data.get("edits", {}).duplicate(true)
	opened_chests = data.get("opened_chests", {}).duplicate(true)
