extends Node3D
## Playable prototype: a 2D pixel avatar navigating a Cube-Sphere.
## WASD moves over the surface; Q/E rotates the hybrid follow camera.

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")
const GeodesicStep = preload("res://core/world/cube_sphere_geodesic_step.gd")
const ParallelTransport = preload("res://core/world/spherical_parallel_transport.gd")
const PixelCharacter = preload("res://scripts/player/pixel_character.gd")

const PLANET_RADIUS: float = 4.0
const AVATAR_OFFSET: float = 0.045
const CAMERA_DISTANCE: float = 5.6
const CAMERA_HEIGHT: float = 1.9
const CAMERA_SMOOTHING: float = 6.0
const MOVE_SPEED: float = 1.15 # radians per second on the unit sphere
const CAMERA_TURN_SPEED: float = 1.7
const GRID_STEPS: int = 28
const GRID_LINES: int = 9

var projection_mode: int = CubeProjection.ProjectionMode.SPHERIFIED_CUBE
var current_face: int = CubeProjection.Face.POSITIVE_Z
var current_uv: Vector2 = Vector2.ZERO
var surface_normal: Vector3 = Vector3.FORWARD
var camera_forward: Vector3 = Vector3.UP
var camera_yaw: float = 0.0

var camera: Camera3D
var avatar: Sprite3D
var hud: Label
var trail_mesh: ImmediateMesh
var trail_instance: MeshInstance3D
var trail_points: PackedVector3Array = PackedVector3Array()
var avatar_viewport: SubViewport
var elapsed_distance: float = 0.0


func _ready() -> void:
	_create_environment()
	_create_planet()
	_create_avatar()
	_create_camera()
	_create_hud()
	_reset_player()


func _process(delta: float) -> void:
	_read_camera_input(delta)
	_move_player(delta)
	_update_camera(delta)
	_update_avatar()
	_update_hud()


func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	match event.physical_keycode:
		KEY_1:
			projection_mode = CubeProjection.ProjectionMode.NORMALIZED_CUBE
			_reset_player()
			_rebuild_grid()
		KEY_2:
			projection_mode = CubeProjection.ProjectionMode.SPHERIFIED_CUBE
			_reset_player()
			_rebuild_grid()
		KEY_R:
			_reset_player()


func _create_environment() -> void:
	var environment_node := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color("#090f1b")
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.55, 0.62, 0.78)
	environment.ambient_light_energy = 0.8
	environment_node.environment = environment
	add_child(environment_node)

	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-32.0, -28.0, 0.0)
	light.light_energy = 1.35
	add_child(light)


func _create_planet() -> void:
	var planet := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = PLANET_RADIUS
	sphere.height = PLANET_RADIUS * 2.0
	sphere.radial_segments = 72
	sphere.rings = 36
	planet.mesh = sphere
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("#263c52")
	material.roughness = 0.9
	planet.material_override = material
	add_child(planet)

	var grid := MeshInstance3D.new()
	grid.name = "CubeSphereGrid"
	add_child(grid)
	_rebuild_grid_into(grid)

	trail_instance = MeshInstance3D.new()
	trail_mesh = ImmediateMesh.new()
	trail_instance.mesh = trail_mesh
	add_child(trail_instance)


func _rebuild_grid() -> void:
	var grid := get_node_or_null("CubeSphereGrid") as MeshInstance3D
	if grid:
		_rebuild_grid_into(grid)


func _rebuild_grid_into(grid: MeshInstance3D) -> void:
	var mesh := ImmediateMesh.new()
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.albedo_color = Color(0.25, 0.66, 0.88, 0.82)
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mesh.surface_begin(Mesh.PRIMITIVE_LINES, material)
	for face in range(6):
		for line_index in range(GRID_LINES):
			var fixed_value := -1.0 + 2.0 * float(line_index) / float(GRID_LINES - 1)
			for segment in range(GRID_STEPS):
				var a := -1.0 + 2.0 * float(segment) / float(GRID_STEPS)
				var b := -1.0 + 2.0 * float(segment + 1) / float(GRID_STEPS)
				mesh.surface_add_vertex(_surface_point(face, Vector2(fixed_value, a)))
				mesh.surface_add_vertex(_surface_point(face, Vector2(fixed_value, b)))
				mesh.surface_add_vertex(_surface_point(face, Vector2(a, fixed_value)))
				mesh.surface_add_vertex(_surface_point(face, Vector2(b, fixed_value)))
	mesh.surface_end()
	grid.mesh = mesh


func _surface_point(face: int, uv: Vector2) -> Vector3:
	return CubeProjection.project(face, uv, projection_mode) * PLANET_RADIUS * 1.003


func _create_avatar() -> void:
	avatar_viewport = SubViewport.new()
	avatar_viewport.name = "AvatarViewport"
	avatar_viewport.size = Vector2i(40, 48)
	avatar_viewport.transparent_bg = true
	avatar_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(avatar_viewport)

	var pixel_art := Node2D.new()
	pixel_art.position = Vector2(20.0, 23.0)
	pixel_art.set_script(PixelCharacter)
	avatar_viewport.add_child(pixel_art)

	avatar = Sprite3D.new()
	avatar.name = "Player2D"
	avatar.texture = avatar_viewport.get_texture()
	avatar.pixel_size = 0.021
	avatar.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	avatar.no_depth_test = false
	add_child(avatar)


func _create_camera() -> void:
	camera = Camera3D.new()
	camera.name = "HybridFollowCamera"
	camera.fov = 56.0
	camera.current = true
	add_child(camera)


func _create_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Label.new()
	hud.position = Vector2(18.0, 14.0)
	hud.size = Vector2(900.0, 145.0)
	hud.add_theme_font_size_override("font_size", 16)
	hud.add_theme_color_override("font_color", Color("#edf4ff"))
	layer.add_child(hud)


func _reset_player() -> void:
	current_face = CubeProjection.Face.POSITIVE_Z
	current_uv = Vector2.ZERO
	surface_normal = CubeProjection.project(current_face, current_uv, projection_mode)
	camera_forward = _project_tangent(Vector3.UP, surface_normal)
	camera_yaw = 0.0
	elapsed_distance = 0.0
	trail_points.clear()
	trail_points.append(surface_normal * (PLANET_RADIUS + 0.018))
	_update_avatar()
	_rebuild_trail()


func _read_camera_input(delta: float) -> void:
	var turn := 0.0
	if Input.is_physical_key_pressed(KEY_Q):
		turn += 1.0
	if Input.is_physical_key_pressed(KEY_E):
		turn -= 1.0
	if absf(turn) > 0.0:
		camera_yaw += turn * CAMERA_TURN_SPEED * delta
		camera_forward = camera_forward.rotated(surface_normal, turn * CAMERA_TURN_SPEED * delta).normalized()


func _move_player(delta: float) -> void:
	var input_vector := Vector2.ZERO
	if Input.is_physical_key_pressed(KEY_A):
		input_vector.x -= 1.0
	if Input.is_physical_key_pressed(KEY_D):
		input_vector.x += 1.0
	if Input.is_physical_key_pressed(KEY_W):
		input_vector.y -= 1.0
	if Input.is_physical_key_pressed(KEY_S):
		input_vector.y += 1.0
	if input_vector.length_squared() <= 0.0001:
		return
	input_vector = input_vector.normalized()

	var old_normal := surface_normal
	var right := camera_forward.cross(surface_normal).normalized()
	var tangent := (right * input_vector.x - camera_forward * input_vector.y).normalized()
	var angle := MOVE_SPEED * delta
	var result: Dictionary = GeodesicStep.advance(
		current_face, current_uv, tangent, angle, projection_mode
	)
	if not bool(result.get("valid", false)):
		push_warning("Spherical player movement step was rejected.")
		return

	var transported_camera: Dictionary = ParallelTransport.transport_tangent(
		camera_forward, old_normal, result.normal
	)
	if not bool(transported_camera.get("valid", false)):
		push_warning("Camera tangent transport was rejected.")
		return

	current_face = int(result.face)
	current_uv = result.uv
	surface_normal = result.normal
	camera_forward = transported_camera.direction.normalized()
	elapsed_distance += angle * PLANET_RADIUS

	trail_points.append(surface_normal * (PLANET_RADIUS + 0.018))
	if trail_points.size() > 220:
		trail_points.remove_at(0)
	_rebuild_trail()


func _update_camera(delta: float) -> void:
	var player_position := surface_normal * (PLANET_RADIUS + AVATAR_OFFSET)
	var back := -camera_forward
	var desired_position := player_position + surface_normal * CAMERA_HEIGHT + back * CAMERA_DISTANCE
	camera.global_position = camera.global_position.lerp(
		desired_position, 1.0 - exp(-CAMERA_SMOOTHING * delta)
	)
	camera.look_at(player_position, surface_normal)


func _update_avatar() -> void:
	if is_instance_valid(avatar):
		avatar.position = surface_normal * (PLANET_RADIUS + AVATAR_OFFSET)


func _rebuild_trail() -> void:
	if not is_instance_valid(trail_instance):
		return
	var mesh := ImmediateMesh.new()
	if trail_points.size() >= 2:
		var material := StandardMaterial3D.new()
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		material.albedo_color = Color("#ffad55")
		mesh.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, material)
		for point in trail_points:
			mesh.surface_add_vertex(point)
		mesh.surface_end()
	trail_instance.mesh = mesh
	trail_mesh = mesh


func _project_tangent(candidate: Vector3, normal: Vector3) -> Vector3:
	var tangent := candidate - normal * candidate.dot(normal)
	if tangent.length_squared() < 0.0001:
		tangent = Vector3.RIGHT - normal * Vector3.RIGHT.dot(normal)
	return tangent.normalized()


func _update_hud() -> void:
	if not is_instance_valid(hud):
		return
	var projection_name := "Normalized Cube" if projection_mode == CubeProjection.ProjectionMode.NORMALIZED_CUBE else "Spherified Cube"
	hud.text = "MushMind | Spherical Player Controller Prototype\n"
	hud.text += "Projection: %s    Face: %d    UV: (%.3f, %.3f)\n" % [
		projection_name, current_face, current_uv.x, current_uv.y
	]
	hud.text += "WASD: move over sphere   Q/E: rotate camera   1/2: projection   R: reset\n"
	hud.text += "Travel: %.2f m   Camera: local third-person + smooth surface-up follow" % elapsed_distance
