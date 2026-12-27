class_name ExplorationState
extends RefCounted

const Biomes = preload("res://systems/world/biome_catalog.gd")

var current_biome_id: StringName = &"mushroom_meadow"
var discovered_points: Dictionary = {}
var unlocked_biomes: Dictionary = { "mushroom_meadow": true }
var visited_biomes: Dictionary = { "mushroom_meadow": 1 }

func discover_point(point_id: String, biome_id: StringName) -> bool:
	if not Biomes.has_biome(biome_id) or discovered_points.has(point_id):
		return false
	var known := false
	for point in Biomes.point_list(biome_id):
		if String(point.id) == point_id:
			known = true
			break
	if not known:
		return false
	discovered_points[point_id] = String(biome_id)
	_evaluate_unlocks()
	return true

func visit_biome(biome_id: StringName) -> bool:
	if not can_travel_to(biome_id):
		return false
	current_biome_id = biome_id
	visited_biomes[String(biome_id)] = int(visited_biomes.get(String(biome_id), 0)) + 1
	_evaluate_unlocks()
	return true

func can_travel_to(biome_id: StringName) -> bool:
	return Biomes.has_biome(biome_id) and unlocked_biomes.has(String(biome_id))

func is_point_discovered(point_id: String) -> bool:
	return discovered_points.has(point_id)

func discovered_count(biome_id: StringName = &"") -> int:
	if biome_id.is_empty():
		return discovered_points.size()
	var total := 0
	for point_id in discovered_points:
		if String(discovered_points[point_id]) == String(biome_id):
			total += 1
	return total

func _evaluate_unlocks() -> void:
	var meadow_count := discovered_count(&"mushroom_meadow")
	if meadow_count >= 2:
		unlocked_biomes["whispering_woods"] = true
	if meadow_count >= 3:
		unlocked_biomes["forgotten_library"] = true
	if discovered_points.has("meadow_cave_entrance"):
		unlocked_biomes["crystal_caverns"] = true
	var visited_count := 0
	for biome_id in ["whispering_woods", "forgotten_library", "crystal_caverns"]:
		if visited_biomes.has(biome_id):
			visited_count += 1
	if visited_count == 3:
		unlocked_biomes["sky_islands"] = true

func to_dict() -> Dictionary:
	return {
		"current_biome_id": String(current_biome_id),
		"discovered_points": discovered_points.duplicate(true),
		"unlocked_biomes": unlocked_biomes.duplicate(true),
		"visited_biomes": visited_biomes.duplicate(true)
	}

func from_dict(data: Dictionary) -> void:
	discovered_points = data.get("discovered_points", {}).duplicate(true)
	unlocked_biomes = data.get("unlocked_biomes", {"mushroom_meadow": true}).duplicate(true)
	visited_biomes = data.get("visited_biomes", {"mushroom_meadow": 1}).duplicate(true)
	var requested := StringName(data.get("current_biome_id", "mushroom_meadow"))
	current_biome_id = requested if can_travel_to(requested) else &"mushroom_meadow"
	_evaluate_unlocks()
