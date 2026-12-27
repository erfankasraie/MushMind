extends SceneTree

const Projection = preload("res://core/world/cube_sphere_projection.gd")

func _initialize() -> void:
	_test_all_faces_map_to_unit_sphere()
	_test_face_centers_point_outward()
	_test_projection_modes_are_distinct()
	_test_projection_is_repeatable()
	print("Cube-sphere projection spike tests passed.")
	quit()

func _test_all_faces_map_to_unit_sphere() -> void:
	for face in range(6):
		for x in range(5):
			for y in range(5):
				var uv := Vector2(-1.0 + float(x) * 0.5, -1.0 + float(y) * 0.5)
				for mode in [Projection.ProjectionMode.NORMALIZED_CUBE, Projection.ProjectionMode.SPHERIFIED_CUBE]:
					var direction: Vector3 = Projection.project(face, uv, mode)
					assert(absf(direction.length() - 1.0) < 0.00001)

func _test_face_centers_point_outward() -> void:
	var expected := [Vector3.RIGHT, Vector3.LEFT, Vector3.UP, Vector3.DOWN, Vector3.BACK, Vector3.FORWARD]
	for face in range(6):
		var actual: Vector3 = Projection.project(face, Vector2.ZERO, Projection.ProjectionMode.NORMALIZED_CUBE)
		assert(actual.dot(expected[face]) > 0.99999)

func _test_projection_modes_are_distinct() -> void:
	var normalized: Vector3 = Projection.project(Projection.Face.POSITIVE_Z, Vector2(0.8, 0.6), Projection.ProjectionMode.NORMALIZED_CUBE)
	var spherified: Vector3 = Projection.project(Projection.Face.POSITIVE_Z, Vector2(0.8, 0.6), Projection.ProjectionMode.SPHERIFIED_CUBE)
	assert(normalized.distance_to(spherified) > 0.0001)

func _test_projection_is_repeatable() -> void:
	var first: Vector3 = Projection.project(Projection.Face.NEGATIVE_Y, Vector2(-0.37, 0.81), Projection.ProjectionMode.SPHERIFIED_CUBE)
	var second: Vector3 = Projection.project(Projection.Face.NEGATIVE_Y, Vector2(-0.37, 0.81), Projection.ProjectionMode.SPHERIFIED_CUBE)
	assert(first == second)