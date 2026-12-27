extends SceneTree

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")
const GeodesicStep = preload("res://core/world/cube_sphere_geodesic_step.gd")

const STEP_ANGLE: float = 0.025
const TOTAL_ANGLE: float = PI * 4.0
const POSITION_TOLERANCE: float = 0.002
const DIRECTION_TOLERANCE: float = 0.003

var failures: int = 0

func _initialize() -> void:
	var projection_script: Script = CubeProjection
	var step_script: Script = GeodesicStep
	if not projection_script.can_instantiate() or not step_script.can_instantiate():
		push_error("Long-run geodesic dependencies failed to compile; aborting.")
		quit(1)
		return

	for mode in [
		CubeProjection.ProjectionMode.NORMALIZED_CUBE,
		CubeProjection.ProjectionMode.SPHERIFIED_CUBE
	]:
		for face in range(6):
			_test_multiple_circumnavigations(face, mode)

	if failures == 0:
		print("Long-run cube-sphere geodesic tests passed.")
		quit(0)
	else:
		push_error("Long-run cube-sphere geodesic tests failed: %d failure(s)." % failures)
		quit(1)


func _check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)


func _test_multiple_circumnavigations(start_face: int, mode: int) -> void:
	var start_uv := Vector2(0.17, -0.21)
	var start_normal: Vector3 = CubeProjection.project(start_face, start_uv, mode)
	var start_direction: Vector3 = start_normal.cross(Vector3.UP)
	if start_direction.length_squared() < 1.0e-8:
		start_direction = start_normal.cross(Vector3.RIGHT)
	start_direction = start_direction.normalized() * 1.75

	# A great circle has a fixed rotation axis. Repeated incremental steps
	# should agree with one analytical rotation after two full revolutions.
	var rotation_axis: Vector3 = start_normal.cross(start_direction.normalized()).normalized()
	var current_face: int = start_face
	var current_uv: Vector2 = start_uv
	var current_direction: Vector3 = start_direction
	var previous_face: int = current_face
	var face_transitions: int = 0
	var max_radial_error: float = 0.0
	var max_speed_error: float = 0.0
	var steps: int = int(ceil(TOTAL_ANGLE / STEP_ANGLE))

	for index in range(steps):
		var angle_this_step: float = minf(STEP_ANGLE, TOTAL_ANGLE - float(index) * STEP_ANGLE)
		var result: Dictionary = GeodesicStep.advance(
			current_face, current_uv, current_direction, angle_this_step, mode
		)
		_check(bool(result.get("valid", false)),
			"Long-run step failed (mode %d, start face %d, step %d)." % [mode, start_face, index])
		if not bool(result.get("valid", false)):
			return

		current_face = int(result.face)
		current_uv = result.uv
		var next_normal: Vector3 = result.normal
		current_direction = result.direction

		if current_face != previous_face:
			face_transitions += 1
			previous_face = current_face

		max_radial_error = maxf(max_radial_error, absf(current_direction.dot(next_normal)))
		max_speed_error = maxf(max_speed_error, absf(current_direction.length() - start_direction.length()))

		_check(absf(next_normal.length() - 1.0) < 0.00001,
			"Surface normal drifted from unit length (mode %d, face %d)." % [mode, start_face])
		_check(max_radial_error < 0.0001,
			"Movement direction gained a radial component (mode %d, face %d)." % [mode, start_face])
		_check(max_speed_error < 0.0001,
			"Movement direction magnitude drifted (mode %d, face %d)." % [mode, start_face])

	var expected_normal: Vector3 = start_normal.rotated(rotation_axis, TOTAL_ANGLE).normalized()
	var expected_direction: Vector3 = start_direction.rotated(rotation_axis, TOTAL_ANGLE)
	var position_error: float = current_normal_distance(current_face, current_uv, mode, expected_normal)
	var direction_error: float = current_direction.distance_to(expected_direction)

	_check(face_transitions >= 4,
		"Two full revolutions should cross several cube faces (mode %d, start face %d; got %d)." %
		[mode, start_face, face_transitions])
	_check(position_error < POSITION_TOLERANCE,
		"Position accumulated excessive error after two revolutions (mode %d, start face %d; error %.6f)." %
		[mode, start_face, position_error])
	_check(direction_error < DIRECTION_TOLERANCE,
		"Direction accumulated excessive error after two revolutions (mode %d, start face %d; error %.6f)." %
		[mode, start_face, direction_error])


func current_normal_distance(face: int, uv: Vector2, mode: int, expected: Vector3) -> float:
	var actual: Vector3 = CubeProjection.project(face, uv, mode)
	return actual.distance_to(expected)
