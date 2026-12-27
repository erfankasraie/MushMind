class_name BiomeCatalog
extends RefCounted

const ORDER := [&"mushroom_meadow", &"whispering_woods", &"forgotten_library", &"crystal_caverns", &"sky_islands"]

const DATA := {
	"mushroom_meadow": {
		"name": "Mushroom Meadow", "subtitle": "The First Light",
		"description": "A gentle grassland where the first trails begin.",
		"surface": 22, "amplitude": 3.0, "roughness": 0.07, "cave_depth": 9,
		"crystal_chance": 113, "spawn_x": 8,
		"palette": ["#75ad62", "#a87955", "#78828b", "#64d2df", "#9aa2a8", "#b5f7f1", "#95613d", "#5d9c58", "#c08a57"],
		"points": [
			{"id":"meadow_mushroom_ring","name":"Mushroom Ring","x":125,"y_offset":-1,"hint":"A circle of unusually tall mushrooms."},
			{"id":"meadow_whispering_stone","name":"Whispering Stone","x":270,"y_offset":-1,"hint":"An old stone covered in tiny symbols."},
			{"id":"meadow_cave_entrance","name":"Cave Entrance","x":430,"y_offset":5,"hint":"A cool draft rises from a crack in the earth."}
		]
	},
	"whispering_woods": {
		"name": "Whispering Woods", "subtitle": "Where the Leaves Remember",
		"description": "Ancient trees, tangled paths and quiet clearings.",
		"surface": 23, "amplitude": 4.0, "roughness": 0.052, "cave_depth": 13,
		"crystal_chance": 151, "spawn_x": 8,
		"palette": ["#477b50", "#76543d", "#596b63", "#6db9a0", "#8d9f8c", "#b4e2c0", "#69472f", "#3d7548", "#a77a4e"],
		"points": [
			{"id":"woods_ancient_oak","name":"Ancient Oak","x":135,"y_offset":-2,"hint":"A tree older than the trails around it."},
			{"id":"woods_lost_trail","name":"Lost Trail","x":365,"y_offset":0,"hint":"Footprints disappear beneath the roots."}
		]
	},
	"forgotten_library": {
		"name": "Forgotten Library", "subtitle": "Knowledge Beneath the Dust",
		"description": "A buried archive of puzzles, inscriptions and lost ideas.",
		"surface": 25, "amplitude": 2.0, "roughness": 0.035, "cave_depth": 8,
		"crystal_chance": 97, "spawn_x": 8,
		"palette": ["#8b916c", "#79634d", "#777b83", "#70b8bd", "#b2a68e", "#d4d7b8", "#654b3a", "#777b57", "#bd9b70"],
		"points": [
			{"id":"library_archive_door","name":"Archive Door","x":145,"y_offset":-1,"hint":"A sealed doorway bears a sequence puzzle."},
			{"id":"library_star_chart","name":"Star Chart","x":375,"y_offset":-3,"hint":"A map of constellations unknown to the meadow."}
		]
	},
	"crystal_caverns": {
		"name": "Crystal Caverns", "subtitle": "A Light Below",
		"description": "Deep stone halls threaded with luminous mineral veins.",
		"surface": 30, "amplitude": 1.5, "roughness": 0.025, "cave_depth": 5,
		"crystal_chance": 29, "spawn_x": 8,
		"palette": ["#4c7477", "#625b66", "#566477", "#54c9e2", "#8b9db6", "#a8f3ed", "#51495b", "#427e82", "#8d7b91"],
		"points": [
			{"id":"cavern_crystal_heart","name":"Crystal Heart","x":255,"y_offset":18,"hint":"A resonant crystal pulses in the dark."}
		]
	},
	"sky_islands": {
		"name": "Sky Islands", "subtitle": "Above the Known World",
		"description": "High plateaus suspended among clouds and ancient observatories.",
		"surface": 34, "amplitude": 5.0, "roughness": 0.045, "cave_depth": 14,
		"crystal_chance": 73, "spawn_x": 8,
		"palette": ["#83a9a0", "#9a8069", "#8298a7", "#9ce5e2", "#c4d2d7", "#e0fff3", "#80634e", "#679b91", "#d2b18a"],
		"points": [
			{"id":"sky_observatory","name":"Cloud Observatory","x":260,"y_offset":-4,"hint":"A broken telescope points beyond the horizon."}
		]
	}
}

static func get_biome(biome_id: StringName) -> Dictionary:
	return DATA.get(String(biome_id), DATA["mushroom_meadow"]).duplicate(true)

static func has_biome(biome_id: StringName) -> bool:
	return DATA.has(String(biome_id))

static func point_list(biome_id: StringName) -> Array:
	return get_biome(biome_id).get("points", [])
