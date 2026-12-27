extends SceneTree
## Visual milestone check: 24px atlas, crisp filtering and saved character appearance.

const SandboxScene = preload("res://scenes/territory/sandbox_world.tscn")
const PixelArtLibrary = preload("res://systems/art/pixel_art_library.gd")
const BiomeCatalog = preload("res://systems/world/biome_catalog.gd")

func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var meadow := BiomeCatalog.get_biome(&"mushroom_meadow")
	var atlas_image: Image = PixelArtLibrary.create_atlas(meadow.palette)
	assert(atlas_image.get_width() == 24 * 9, "The material atlas should contain nine 24px tiles")
	assert(atlas_image.get_height() == 24 * 4, "The atlas should contain four authored variants per material")
	assert(atlas_image.get_format() == Image.FORMAT_RGBA8, "The atlas should retain alpha for leaf tiles")
	var grass_pixel := atlas_image.get_pixel(1, 1)
	var dirt_pixel := atlas_image.get_pixel(24 + 1, 1)
	assert(grass_pixel != dirt_pixel, "Grass and dirt need distinct pixel treatments")
	var leaf_pixel := atlas_image.get_pixel(24 * 7 + 1, 0)
	assert(leaf_pixel.a == 0.0, "Leaf tiles should preserve transparent gaps")

	var woods := BiomeCatalog.get_biome(&"whispering_woods")
	var woods_atlas: Image = PixelArtLibrary.create_atlas(woods.palette)
	assert(atlas_image.get_pixel(24 * 6 + 5, 5) != woods_atlas.get_pixel(24 * 6 + 5, 5), "Biome palettes should tint the same material differently")

	var save_path := "user://mushmind_pixel_art_test.json"
	if FileAccess.file_exists(save_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
	var world := SandboxScene.instantiate()
	world.save_path = save_path
	root.add_child(world)
	await process_frame
	await process_frame
	assert(world.terrain.texture_filter == CanvasItem.TEXTURE_FILTER_NEAREST, "Terrain must use nearest-neighbour filtering")
	assert(world.customization_buttons.size() == 6, "The customization panel should expose four palette and two shape controls")
	assert(world.biome_prop_nodes.size() >= 10, "The Meadow should spawn its handcrafted environmental props")
	assert(world.ambient_motes.size() >= 18, "The Meadow should create animated ambient motes")
	assert(world.crystal_glow_texture != null, "The world should create a radial texture for crystal glow")
	assert(world.has_method("_draw_distant_landscape"), "The world should provide camera-relative landscape layers")
	var edge_cell := Vector2i(250, 20)
	world.world_edits[world._cell_key(edge_cell)] = 1
	world.world_edits[world._cell_key(edge_cell + Vector2i.UP)] = 0
	world.world_edits[world._cell_key(edge_cell + Vector2i.LEFT)] = 2
	world.world_edits[world._cell_key(edge_cell + Vector2i.RIGHT)] = 0
	var right_edge_coords: Vector2i = world._atlas_coords_for_cell(edge_cell, 1)
	assert(right_edge_coords.y == 3, "Grass exposed on its right edge should select the right-edge atlas treatment")
	world.current_biome_id = &"crystal_caverns"
	world._create_biome_props()
	world._create_ambient_particles()
	assert(world.crystal_glows.size() >= 4, "Crystal Caverns props should have dedicated glow sprites")
	assert(world.ambient_motes.size() >= 30, "Crystal Caverns should have a denser ambient mote field")
	world.current_biome_id = &"mushroom_meadow"
	world._create_biome_props()
	world._create_ambient_particles()
	var character_visual: Node = world.player.get_node("Visual")
	var animated_sprite := character_visual.get_node("AdventurerSprite") as AnimatedSprite2D
	assert(animated_sprite != null, "The player should use the hand-authored animated sprite sheet")
	assert(animated_sprite.sprite_frames.has_animation("idle"), "The sprite sheet should include an idle animation")
	assert(animated_sprite.sprite_frames.get_frame_count("run") == 2, "The run animation should use two authored frames")
	assert(animated_sprite.sprite_frames.get_frame_count("jump") == 1, "The sprite sheet should include a jump pose")
	assert(animated_sprite.sprite_frames.get_frame_count("fall") == 1, "The sprite sheet should include a fall pose")
	var default_idle := animated_sprite.sprite_frames.get_frame_texture("idle", 0) as AtlasTexture
	assert(default_idle.region.position.y == 0.0, "Default hair and hat shapes should select the first sprite row")
	var source := world.terrain.tile_set.get_source(0) as TileSetAtlasSource
	assert(source != null, "The runtime TileSet should use an atlas source")
	assert(source.texture.get_width() == 24 * 9, "The runtime TileSet should use the 24px material atlas")
	assert(source.texture.get_height() == 24 * 4, "The TileSet should expose four authored visual variants per material")
	assert(source.get_tiles_count() == 9 * 4, "Every material/variant cell should be registered in the TileSet")

	var visual: Node = world.player.get_node("Visual")
	visual.call("set_appearance", "hair", 2)
	visual.call("set_appearance", "coat", 3)
	visual.call("set_appearance", "skin", 1)
	visual.call("set_appearance", "hat", 2)
	visual.call("set_appearance", "hair_style", 1)
	visual.call("set_appearance", "hat_style", 1)
	var styled_idle := animated_sprite.sprite_frames.get_frame_texture("idle", 0) as AtlasTexture
	assert(styled_idle.region.position.y == 3.0 * 48.0, "Hair and hat shape choices should select their own hand-authored sprite row")
	assert(visual.call("appearance_label", "hair") == "Rust", "Hair palette selection should update")
	assert(animated_sprite.sprite_frames != null, "Palette changes should rebuild the character sprite frames")
	assert(visual.call("appearance_label", "hair_style") == "Side swept", "Hair shape selection should update")
	assert(world.save_world(false), "Customized appearance should save")
	world.queue_free()
	await process_frame

	var restored := SandboxScene.instantiate()
	restored.save_path = save_path
	root.add_child(restored)
	await process_frame
	await process_frame
	var restored_visual: Node = restored.player.get_node("Visual")
	var appearance: Dictionary = restored_visual.call("get_appearance_data")
	assert(int(appearance.hair) == 2, "Hair customization should survive reload")
	assert(int(appearance.coat) == 3, "Coat customization should survive reload")
	assert(int(appearance.skin) == 1, "Skin customization should survive reload")
	assert(int(appearance.hat) == 2, "Hat customization should survive reload")
	assert(int(appearance.hair_style) == 1, "Hair style should survive reload")
	assert(int(appearance.hat_style) == 1, "Hat style should survive reload")

	restored.queue_free()
	await process_frame
	if FileAccess.file_exists(save_path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
	print("MushMind 24px pixel-art and character customization integration passed.")
	quit(0)
