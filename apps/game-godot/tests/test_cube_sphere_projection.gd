extends SceneTree

const CubeSphere = preload("res://core/world/cube_sphere_projection.gd")

var failures: int = 0


func _initialize() -> void:
	_test_all_faces_map_to_unit_sphere()
	_test_face_centers_point_outward()
	_test_projection_modes_are_distinct()
	_test_projection_is_repeatable()
	_test_face_edge_continuity()
	if failures == 0:
		print("Cube-sphere projection spike tests passed.")
		quit(0)
	else:
		push_error("Cube-sphere projection spike tests failed: %d failure(s)." % failures)
		quit(1)


func _check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)


func _test_all_faces_map_to_unit_sphere() -> void:
	for face in range(6):
		for x in range(5):
			for y in range(5):
				var uv := Vector2(-1.0 + float(x) * 0.5, -1.0 + float(y) * 0.5)
				for mode in [CubeSphere.ProjectionMode.NORMALIZED_CUBE, CubeSphere.ProjectionMode.SPHERIFIED_CUBE]:
					var direction: Vector3 = CubeSphere.project(face, uv, mode)
					_check(
						absf(direction.length() - 1.0) < 0.00001,
						"Every projected direction must have unit length (face %d, uv %s, mode %d)." % [face, uv, mode]
					)


func _test_face_centers_point_outward() -> void:
	var expected := [Vector3.RIGHT, Vector3.LEFT, Vector3.UP, Vector3.DOWN, Vector3.BACK, Vector3.FORWARD]
	for face in range(6):
		var actual: Vector3 = CubeSphere.project(face, Vector2.ZERO, CubeSphere.ProjectionMode.NORMALIZED_CUBE)
		_check(actual.dot(expected[face]) > 0.99999, "Each cube face center must point outward (face %d)." % face)


func _test_projection_modes_are_distinct() -> void:
	var normalized: Vector3 = CubeSphere.project(CubeSphere.Face.POSITIVE_Z, Vector2(0.8, 0.6), CubeSphere.ProjectionMode.NORMALIZED_CUBE)
	var spherified: Vector3 = CubeSphere.project(CubeSphere.Face.POSITIVE_Z, Vector2(0.8, 0.6), CubeSphere.ProjectionMode.SPHERIFIED_CUBE)
	_check(normalized.distance_to(spherified) > 0.0001, "The two projection modes should differ away from the face center.")


func _test_projection_is_repeatable() -> void:
	var first: Vector3 = CubeSphere.project(CubeSphere.Face.NEGATIVE_Y, Vector2(-0.37, 0.81), CubeSphere.ProjectionMode.SPHERIFIED_CUBE)
	var second: Vector3 = CubeSphere.project(CubeSphere.Face.NEGATIVE_Y, Vector2(-0.37, 0.81), CubeSphere.ProjectionMode.SPHERIFIED_CUBE)
	_check(first == second, "Projection output must be deterministic.")


func _test_face_edge_continuity() -> void:
	var samples := [-1.0, -0.5, 0.0, 0.5, 1.0]
	for mode in [CubeSphere.ProjectionMode.NORMALIZED_CUBE, CubeSphere.ProjectionMode.SPHERIFIED_CUBE]:
		for t in samples:
			# +X edges
			_check_edge(CubeSphere.Face.POSITIVE_X, Vector2(-1.0, t), CubeSphere.Face.POSITIVE_Z, Vector2(1.0, t), mode)
			_check_edge(CubeSphere.Face.POSITIVE_X, Vector2(1.0, t), CubeSphere.Face.NEGATIVE_Z, Vector2(-1.0, t), mode)
			_check_edge(CubeSphere.Face.POSITIVE_X, Vector2(t, 1.0), CubeSphere.Face.POSITIVE_Y, Vector2(1.0, t), mode)
			_check_edge(CubeSphere.Face.POSITIVE_X, Vector2(t, -1.0), CubeSphere.Face.NEGATIVE_Y, Vector2(1.0, -t), mode)

			# -X edges
			_check_edge(CubeSphere.Face.NEGATIVE_X, Vector2(1.0, t), CubeSphere.Face.POSITIVE_Z, Vector2(-1.0, t), mode)
			_check_edge(CubeSphere.Face.NEGATIVE_X, Vector2(-1.0, t), CubeSphere.Face.NEGATIVE_Z, Vector2(1.0, t), mode)
			_check_edge(CubeSphere.Face.NEGATIVE_X, Vector2(t, 1.0), CubeSphere.Face.POSITIVE_Y, Vector2(-1.0, -t), mode)
			_check_edge(CubeSphere.Face.NEGATIVE_X, Vector2(t, -1.0), CubeSphere.Face.NEGATIVE_Y, Vector2(-1.0, t), mode)

			# Y edges
			_check_edge(CubeSphere.Face.POSITIVE_Y, Vector2(t, 1.0), CubeSphere.Face.NEGATIVE_Z, Vector2(-t, 1.0), mode)
			_check_edge(CubeSphere.Face.POSITIVE_Y, Vector2(t, -1.0), CubeSphere.Face.POSITIVE_Z, Vector2(t, 1.0), mode)
			_check_edge(CubeSphere.Face.NEGATIVE_Y, Vector2(t, 1.0), CubeSphere.Face.POSITIVE_Z, Vector2(t, -1.0), mode)
			_check_edge(CubeSphere.Face.NEGATIVE_Y, Vector2(t, -1.0), CubeSphere.Face.NEGATIVE_Z, Vector2(-t, -1.0), mode)


func _check_edge(face_a: int, uv_a: Vector2, face_b: int, uv_b: Vector2, mode: int) -> void:
	var direction_a: Vector3 = CubeSphere.project(face_a, uv_a, mode)
	var direction_b: Vector3 = CubeSphere.project(face_b, uv_b, mode)
	_check(
		direction_a.distance_to(direction_b) < 0.00001,
		"Adjacent face edges must map to the same direction: face %d %s vs face %d %s (mode %d)." % [face_a, uv_a, face_b, uv_b, mode]
	)
