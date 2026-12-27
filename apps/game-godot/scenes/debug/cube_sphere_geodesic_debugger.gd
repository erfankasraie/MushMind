extends Node3D
## Standalone visual harness for the experimental Cube Sphere geodesic math.
## Run this scene directly; it does not replace the game's main scene.

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")
const GeodesicStep = preload("res://core/world/cube_sphere_geodesic_step.gd")

const SPHERE_RADIUS: float = 2.5
const GRID_STEPS: int = 32
const GRID_LINES_PER_AXIS: int = 11
const ANGULAR_SPEED: float = 0.28
const START_FACE: int = CubeProjection.Face.POSITIVE_Z
const START_UV := Vector2(0.82, 0.18)

var projection_mode: int = CubeProjection.ProjectionMode.NORMALIZED_CUBE
var paused: bool = false
var current_face: int = START_FACE
var current_uv: Vector2 = START_UV
var current_normal: Vector3 = Vector3.ZERO
var current_direction: Vector3 = Vector3.ZERO
var elapsed_angle: float = 0.0

var sphere_instance: MeshInstance3D
var grid_instance: MeshInstance3D
var marker_instance: MeshInstance3D
var trail_instance: MeshInstance3D
var hud: Label
var trail_points: PackedVector3Array = PackedVector3Array()


func _ready() -> void:
	_create_lighting_and_camera()
	_create_sphere()
	_create_hud()
	_reset_motion()
	_rebuild_grid()
	_rebuild_trail()


func _process(delta: float) -> void:
	if paused:
		return
	var step_angle: float = ANGULAR_SPEED * delta
	var result: Dictionary = GeodesicStep.advance(
		current_face, current_uv, current_direction, step_angle, projection_mode
	)
	if not bool(result.get("valid", false)):
		paused = true
		push_error("Visual debugger stopped: geodesic step returned invalid.")
		_update_hud()
		return

	current_face = int(result.face)
	current_uv = result.uv
	current_normal = result.normal
	current_direction = result.direction
	elapsed_angle += step_angle
	marker_instance.position = current_normal * SPHERE_RADIUS * 1.018
	trail_points.append(current_normal * SPHERE_RADIUS * 1.012)
	if trail_points.size() > 2400:
		trail_points.remove_at(0)
	_rebuild_trail()
	_update_hud()


func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	match event.keycode:
		KEY_1:
			projection_mode = CubeProjection.ProjectionMode.NORMALIZED_CUBE
			_reset_motion()
			_rebuild_grid()
		KEY_2:
			projection_mode = CubeProjection.ProjectionMode.SPHERIFIED_CUBE
			_reset_motion()
			_rebuild_grid()
		KEY_SPACE:
			paused = not paused
		KEY_R:
			_reset_motion()
	_update_hud()


func _create_lighting_and_camera() -> void:
	var camera := Camera3D.new()
	camera.position = Vector3(5.8, 4.2, 7.0)
	camera.current = true
	add_child(camera)
	camera.look_at(Vector3.ZERO, Vector3.UP)

	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-35.0, -25.0, 0.0)
	light.light_energy = 1.2
	add_child(light)

	var environment := WorldEnvironment.new()
	var environment_resource := Environment.new()
	environment_resource.background_mode = Environment.BG_SKY
	environment_resource.sky = Sky.new()
	environment_resource.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment_resource.ambient_light_color = Color(0.48, 0.52, 0.62)
	environment_resource.ambient_light_energy = 0.65
	environment.environment = environment_resource
	add_child(environment)


func _create_sphere() -> void:
	sphere_instance = MeshInstance3D.new()
	var sphere_mesh := SphereMesh.new()
	sphere_mesh.radius = SPHERE_RADIUS
	sphere_mesh.height = SPHERE_RADIUS * 2.0
	sphere_mesh.radial_segments = 64
	sphere_mesh.rings = 32
	sphere_instance.mesh = sphere_mesh
	var sphere_material := StandardMaterial3D.new()
	sphere_material.albedo_color = Color(0.075, 0.12, 0.19)
	sphere_material.metallic = 0.12
	sphere_material.roughness = 0.78
	sphere_instance.material_override = sphere_material
	add_child(sphere_instance)

	grid_instance = MeshInstance3D.new()
	add_child(grid_instance)

	marker_instance = MeshInstance3D.new()
	var marker_mesh := SphereMesh.new()
	marker_mesh.radius = 0.085
	marker_mesh.height = 0.17
	marker_mesh.radial_segments = 16
	marker_mesh.rings = 8
	marker_instance.mesh = marker_mesh
	var marker_material := StandardMaterial3D.new()
	marker_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	marker_material.albedo_color = Color(1.0, 0.66, 0.18)
	marker_instance.material_override = marker_material
	add_child(marker_instance)

	trail_instance = MeshInstance3D.new()
	add_child(trail_instance)


func _create_hud() -> void:
	var canvas := CanvasLayer.new()
	add_child(canvas)
	hud = Label.new()
	hud.position = Vector2(20.0, 18.0)
	hud.size = Vector2(720.0, 150.0)
	hud.add_theme_font_size_override("font_size", 17)
	hud.add_theme_color_override("font_color", Color(0.9, 0.94, 1.0))
	canvas.add_child(hud)


func _reset_motion() -> void:
	current_face = START_FACE
	current_uv = START_UV
	current_normal = CubeProjection.project(current_face, current_uv, projection_mode)
	current_direction = current_normal.cross(Vector3.UP).normalized()
	elapsed_angle = 0.0
	paused = false
	trail_points.clear()
	trail_points.append(current_normal * SPHERE_RADIUS * 1.012)
	if is_instance_valid(marker_instance):
		marker_instance.position = current_normal * SPHERE_RADIUS * 1.018
	if is_instance_valid(trail_instance):
		_rebuild_trail()
	_update_hud()


func _rebuild_grid() -> void:
	var mesh := ImmediateMesh.new()
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.albedo_color = Color(0.24, 0.57, 0.78, 0.78)
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mesh.surface_begin(Mesh.PRIMITIVE_LINES, material)

	for face in range(6):
		for line_index in range(GRID_LINES_PER_AXIS):
			var fixed_value: float = -1.0 + 2.0 * float(line_index) / float(GRID_LINES_PER_AXIS - 1)
			for segment in range(GRID_STEPS):
				var a: float = -1.0 + 2.0 * float(segment) / float(GRID_STEPS)
				var b: float = -1.0 + 2.0 * float(segment + 1) / float(GRID_STEPS)
				mesh.surface_add_vertex(_surface_point(face, Vector2(fixed_value, a)))
				mesh.surface_add_vertex(_surface_point(face, Vector2(fixed_value, b)))
				mesh.surface_add_vertex(_surface_point(face, Vector2(a, fixed_value)))
				mesh.surface_add_vertex(_surface_point(face, Vector2(b, fixed_value)))
	mesh.surface_end()
	grid_instance.mesh = mesh


func _surface_point(face: int, uv: Vector2) -> Vector3:
	return CubeProjection.project(face, uv, projection_mode) * SPHERE_RADIUS * 1.006


func _rebuild_trail() -> void:
	if not is_instance_valid(trail_instance):
		return
	var mesh := ImmediateMesh.new()
	if trail_points.size() >= 2:
		var material := StandardMaterial3D.new()
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		material.albedo_color = Color(0.95, 0.42, 0.16)
		mesh.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, material)
		for point in trail_points:
			mesh.surface_add_vertex(point)
		mesh.surface_end()
	trail_instance.mesh = mesh


func _update_hud() -> void:
	if not is_instance_valid(hud):
		return
	var mode_name := "Normalized Cube" if projection_mode == CubeProjection.ProjectionMode.NORMALIZED_CUBE else "Spherified Cube"
	var state_name := "PAUSED" if paused else "RUNNING"
	hud.text = "MushMind | Cube-Sphere Geodesic Visual Debugger\n"
	hud.text += "Projection: %s    State: %s\n" % [mode_name, state_name]
	hud.text += "Face: %d    UV: (%.3f, %.3f)    Travel: %.2f°\n" % [
		current_face, current_uv.x, current_uv.y, rad_to_deg(elapsed_angle)
	]
	hud.text += "1: Normalized Cube   2: Spherified Cube   Space: Pause/Resume   R: Reset"
