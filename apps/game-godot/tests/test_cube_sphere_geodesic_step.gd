extends SceneTree

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")
const GeodesicStep = preload("res://core/world/cube_sphere_geodesic_step.gd")
var failures: int = 0

func _initialize() -> void:
	var projection_script: Script = CubeProjection
	var step_script: Script = GeodesicStep
	if not projection_script.can_instantiate() or not step_script.can_instantiate():
		push_error("Geodesic step dependencies failed to compile; aborting.")
		quit(1)
		return
	_test_interior_step_advances_on_sphere()
	_test_crosses_every_face_edge_in_both_modes()
	_test_direction_remains_tangent_and_preserves_speed()
	_test_zero_distance_is_stable()
	_test_invalid_inputs_are_rejected()
	if failures == 0:
		print("Cube-sphere geodesic step tests passed.")
		quit(0)
	else:
		push_error("Cube-sphere geodesic step tests failed: %d failure(s)." % failures)
		quit(1)


func _check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)


func _advance(face: int, uv: Vector2, direction: Vector3, distance: float, mode: int) -> Dictionary:
	return GeodesicStep.advance(face, uv, direction, distance, mode)


func _test_interior_step_advances_on_sphere() -> void:
	for mode in [CubeProjection.ProjectionMode.NORMALIZED_CUBE, CubeProjection.ProjectionMode.SPHERIFIED_CUBE]:
		var uv := Vector2(0.1, -0.2)
		var normal: Vector3 = CubeProjection.project(CubeProjection.Face.POSITIVE_Z, uv, mode)
		var direction: Vector3 = normal.cross(Vector3.UP).normalized()
		var result := _advance(CubeProjection.Face.POSITIVE_Z, uv, direction, 0.03, mode)
		_check(bool(result.valid), "A small interior geodesic step should succeed (mode %d)." % mode)
		if bool(result.valid):
			var next_normal: Vector3 = result.normal
			_check(next_normal.distance_to(normal) > 0.0001,
				"Non-zero step must change the surface normal.")
			_check(absf(next_normal.length() - 1.0) < 0.00001,
				"Resulting surface normal must remain unit length.")


func _test_crosses_every_face_edge_in_both_modes() -> void:
	var samples := [-0.6, 0.0, 0.6]
	for mode in [CubeProjection.ProjectionMode.NORMALIZED_CUBE, CubeProjection.ProjectionMode.SPHERIFIED_CUBE]:
		for face in range(6):
			for t in samples:
				var edges := [
					[Vector2(-0.98, t), Vector2(-1.0, t)],
					[Vector2(0.98, t), Vector2(1.0, t)],
					[Vector2(t, -0.98), Vector2(t, -1.0)],
					[Vector2(t, 0.98), Vector2(t, 1.0)]
				]
				for edge in edges:
					var start_uv: Vector2 = edge[0]
					var edge_uv: Vector2 = edge[1]
					var start_normal: Vector3 = CubeProjection.project(face, start_uv, mode)
					var edge_normal: Vector3 = CubeProjection.project(face, edge_uv, mode)
					var tangent: Vector3 = edge_normal - start_normal
					tangent -= start_normal * tangent.dot(start_normal)
					var result := _advance(face, start_uv, tangent, 0.035, mode)
					_check(bool(result.valid),
						"Small outward edge step should succeed (mode %d, face %d, edge %s)." % [mode, face, edge_uv])
					if bool(result.valid):
						_check(int(result.face) != face,
							"Outward geodesic step should cross the face edge (mode %d, face %d, edge %s)." % [mode, face, edge_uv])
						var reconstructed: Vector3 = CubeProjection.project(result.face, result.uv, mode)
						var resulting_normal: Vector3 = result.normal
						_check(reconstructed.distance_to(resulting_normal) < 0.0001,
							"Returned face/UV must reconstruct the resulting sphere normal.")


func _test_direction_remains_tangent_and_preserves_speed() -> void:
	for mode in [CubeProjection.ProjectionMode.NORMALIZED_CUBE, CubeProjection.ProjectionMode.SPHERIFIED_CUBE]:
		var uv := Vector2(0.2, 0.15)
		var normal: Vector3 = CubeProjection.project(CubeProjection.Face.POSITIVE_X, uv, mode)
		var direction: Vector3 = normal.cross(Vector3.UP).normalized() * 4.25
		var result := _advance(CubeProjection.Face.POSITIVE_X, uv, direction, 0.04, mode)
		_check(bool(result.valid), "Transported movement should be valid (mode %d)." % mode)
		if bool(result.valid):
			var output: Vector3 = result.direction
			var next_normal: Vector3 = result.normal
			_check(absf(output.dot(next_normal)) < 0.00001,
				"Transported direction must remain tangent to the new normal.")
			_check(absf(output.length() - direction.length()) < 0.00001,
				"Transported direction magnitude must be preserved.")


func _test_zero_distance_is_stable() -> void:
	var mode := CubeProjection.ProjectionMode.NORMALIZED_CUBE
	var uv := Vector2(-0.25, 0.4)
	var normal: Vector3 = CubeProjection.project(CubeProjection.Face.NEGATIVE_Y, uv, mode)
	var direction: Vector3 = normal.cross(Vector3.RIGHT).normalized() * 2.0
	var result := _advance(CubeProjection.Face.NEGATIVE_Y, uv, direction, 0.0, mode)
	_check(bool(result.valid), "Zero-distance step should be valid.")
	if bool(result.valid):
		var next_normal: Vector3 = result.normal
		var next_direction: Vector3 = result.direction
		_check(next_normal.distance_to(normal) < 0.000001,
			"Zero-distance step must preserve normal.")
		_check(next_direction.distance_to(direction) < 0.000001,
			"Zero-distance step must preserve tangent direction.")


func _test_invalid_inputs_are_rejected() -> void:
	var mode := CubeProjection.ProjectionMode.NORMALIZED_CUBE
	_check(not bool(_advance(-1, Vector2.ZERO, Vector3.RIGHT, 0.1, mode).valid),
		"Invalid face must be rejected.")
	_check(not bool(_advance(0, Vector2(1.1, 0.0), Vector3.UP, 0.1, mode).valid),
		"Out-of-range UV must be rejected.")
	# At the center of +X face the surface normal is +X, so this projects to zero.
	_check(not bool(_advance(0, Vector2.ZERO, Vector3.RIGHT, 0.1, mode).valid),
		"Zero tangent after radial projection must be rejected.")
	_check(not bool(_advance(0, Vector2.ZERO, Vector3.UP, -0.1, mode).valid),
		"Negative angular distance must be rejected.")
	_check(not bool(_advance(0, Vector2.ZERO, Vector3.UP, PI, mode).valid),
		"Antipodal-sized step must be rejected.")
