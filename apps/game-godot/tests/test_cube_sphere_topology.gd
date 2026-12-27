extends SceneTree

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")
const Topology = preload("res://core/world/cube_sphere_topology.gd")
var failures: int = 0

func _initialize() -> void:
	var topology_script: Script = Topology
	var projection_script: Script = CubeProjection
	if not topology_script.can_instantiate() or not projection_script.can_instantiate():
		push_error("Cube-sphere test dependencies failed to compile; aborting.")
		quit(1)
		return
	_test_exact_edges_keep_current_face()
	_test_all_face_edges_traverse_to_adjacent_face()
	_test_remapped_coordinates_stay_in_face_bounds()
	_test_crossing_is_continuous_for_both_projections()
	_test_small_steps_without_crossing_preserve_face()
	if failures == 0:
		print("Cube-sphere face traversal tests passed.")
		quit(0)
	else:
		push_error("Cube-sphere face traversal tests failed: %d failure(s)." % failures)
		quit(1)

func _check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)

func _test_exact_edges_keep_current_face() -> void:
	var samples := [-1.0, -0.5, 0.0, 0.5, 1.0]
	for face in range(6):
		for t in samples:
			for edge in _edge_uvs(t):
				var result: Dictionary = Topology.remap_face_uv(face, edge)
				_check(int(result.face) == face,
					"Exact edge should retain current face (face %d, uv %s)." % [face, edge])

func _test_all_face_edges_traverse_to_adjacent_face() -> void:
	var samples := [-0.75, -0.25, 0.0, 0.25, 0.75]
	for face in range(6):
		for t in samples:
			var outside := _outside_edge_uvs(t)
			for uv in outside:
				var result: Dictionary = Topology.remap_face_uv(face, uv)
				_check(int(result.face) != face,
					"Crossing beyond an edge must select an adjacent face (face %d, uv %s)." % [face, uv])

func _test_remapped_coordinates_stay_in_face_bounds() -> void:
	for face in range(6):
		for u in [-1.2, -1.0, -0.8, 0.0, 0.8, 1.0, 1.2]:
			for v in [-1.2, -1.0, -0.8, 0.0, 0.8, 1.0, 1.2]:
				var result: Dictionary = Topology.remap_face_uv(face, Vector2(u, v))
				var uv: Vector2 = result.uv
				_check(absf(uv.x) <= 1.00001 and absf(uv.y) <= 1.00001,
					"Remapped UV must be within [-1,1] (face %d, input %s, output %s)." % [face, Vector2(u, v), uv])

func _test_crossing_is_continuous_for_both_projections() -> void:
	var samples := [-0.75, -0.25, 0.0, 0.25, 0.75]
	for mode in [CubeProjection.ProjectionMode.NORMALIZED_CUBE, CubeProjection.ProjectionMode.SPHERIFIED_CUBE]:
		for face in range(6):
			for t in samples:
				var pairs := _crossing_pairs(t)
				for pair in pairs:
					var before_uv: Vector2 = pair[0]
					var after_uv: Vector2 = pair[1]
					var before: Vector3 = CubeProjection.project(face, before_uv, mode)
					var remapped: Dictionary = Topology.remap_face_uv(face, after_uv)
					var after: Vector3 = CubeProjection.project(remapped.face, remapped.uv, mode)
					_check(before.distance_to(after) < 0.02,
						"Direction should vary continuously across a face edge (mode %d, face %d)." % [mode, face])

func _test_small_steps_without_crossing_preserve_face() -> void:
	for face in range(6):
		var result: Dictionary = Topology.step(face, Vector2(0.1, -0.2), Vector2(0.01, 0.02))
		_check(int(result.face) == face, "Small interior step should remain on its current face.")

func _edge_uvs(t: float) -> Array[Vector2]:
	return [Vector2(-1.0, t), Vector2(1.0, t), Vector2(t, -1.0), Vector2(t, 1.0)]

func _outside_edge_uvs(t: float) -> Array[Vector2]:
	return [Vector2(-1.01, t), Vector2(1.01, t), Vector2(t, -1.01), Vector2(t, 1.01)]

func _crossing_pairs(t: float) -> Array:
	return [
		[Vector2(-0.99, t), Vector2(-1.01, t)],
		[Vector2(0.99, t), Vector2(1.01, t)],
		[Vector2(t, -0.99), Vector2(t, -1.01)],
		[Vector2(t, 0.99), Vector2(t, 1.01)]
	]
