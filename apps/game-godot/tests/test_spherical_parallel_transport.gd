extends SceneTree

const ParallelTransport = preload("res://core/world/spherical_parallel_transport.gd")
var failures: int = 0

func _initialize() -> void:
	var transport_script: Script = ParallelTransport
	if not transport_script.can_instantiate():
		push_error("Parallel transport dependency failed to compile; aborting.")
		quit(1)
		return
	_test_quarter_turn_matches_shortest_rotation()
	_test_direction_remains_tangent_and_preserves_magnitude()
	_test_identity_transport()
	_test_transport_is_reversible()
	_test_radial_component_is_removed()
	_test_zero_inputs_are_rejected()
	_test_antipodal_normals_are_rejected()
	if failures == 0:
		print("Spherical parallel transport tests passed.")
		quit(0)
	else:
		push_error("Spherical parallel transport tests failed: %d failure(s)." % failures)
		quit(1)


func _check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)


func _transport(direction: Vector3, from_normal: Vector3, to_normal: Vector3) -> Dictionary:
	return ParallelTransport.transport_tangent(direction, from_normal, to_normal)


func _test_quarter_turn_matches_shortest_rotation() -> void:
	var result := _transport(Vector3.UP, Vector3.FORWARD, Vector3.UP)
	_check(bool(result.valid), "A 90-degree normal change should be valid.")
	if bool(result.valid):
		var output: Vector3 = result.direction
		var expected := Vector3.BACK
		_check(output.distance_to(expected) < 0.00001,
			"Quarter-turn transport should follow the shortest normal rotation.")


func _test_direction_remains_tangent_and_preserves_magnitude() -> void:
	var cases := [
		[Vector3(0.0, 0.0, 1.0), Vector3(0.0, 1.0, 0.0), Vector3(1.0, 0.0, 0.0)],
		[Vector3(1.0, 2.0, 3.0), Vector3(-2.0, 1.0, 0.5), Vector3(0.0, 0.0, 4.0)],
		[Vector3(-1.0, 0.3, 0.2), Vector3(0.4, -0.8, 0.1), Vector3(1.0, 2.0, -1.0)]
	]
	for item in cases:
		var from_normal: Vector3 = item[0]
		var to_normal: Vector3 = item[1]
		var direction: Vector3 = item[2]
		var result := _transport(direction, from_normal, to_normal)
		_check(bool(result.valid), "General non-antipodal transport should be valid.")
		if bool(result.valid):
			var output: Vector3 = result.direction
			var target: Vector3 = to_normal.normalized()
			var source: Vector3 = from_normal.normalized()
			var expected_length: float = (direction - source * direction.dot(source)).length()
			_check(absf(output.dot(target)) < 0.00001, "Output direction must be tangent to destination normal.")
			_check(absf(output.length() - expected_length) < 0.00001, "Tangent magnitude must be preserved.")


func _test_identity_transport() -> void:
	var normal := Vector3(1.0, 2.0, -3.0).normalized()
	var tangent := normal.cross(Vector3.UP).normalized() * 2.5
	var result := _transport(tangent, normal, normal)
	_check(bool(result.valid), "Identity transport should be valid.")
	if bool(result.valid):
		_check(result.direction.distance_to(tangent) < 0.00001, "Identity transport must not rotate the tangent.")


func _test_transport_is_reversible() -> void:
	var from_normal := Vector3(0.2, 0.7, 0.4).normalized()
	var to_normal := Vector3(-0.5, 0.1, 0.8).normalized()
	var tangent := from_normal.cross(Vector3.RIGHT).normalized() * 3.0
	var forward := _transport(tangent, from_normal, to_normal)
	_check(bool(forward.valid), "Forward transport should be valid.")
	if bool(forward.valid):
		var backward := _transport(forward.direction, to_normal, from_normal)
		_check(bool(backward.valid), "Reverse transport should be valid.")
		if bool(backward.valid):
			_check(backward.direction.distance_to(tangent) < 0.0001,
				"Transport followed by reverse transport should restore the original tangent.")


func _test_radial_component_is_removed() -> void:
	var normal := Vector3.UP
	var input := Vector3(2.0, 5.0, -1.0)
	var result := _transport(input, normal, normal)
	_check(bool(result.valid), "A direction with a radial component should be projected and transported.")
	if bool(result.valid):
		_check(result.direction.distance_to(Vector3(2.0, 0.0, -1.0)) < 0.00001,
			"Radial component must be removed before transport.")


func _test_zero_inputs_are_rejected() -> void:
	_check(not bool(_transport(Vector3.RIGHT, Vector3.ZERO, Vector3.UP).valid),
		"Zero source normal must be rejected.")
	_check(not bool(_transport(Vector3.RIGHT, Vector3.UP, Vector3.ZERO).valid),
		"Zero destination normal must be rejected.")
	_check(not bool(_transport(Vector3.ZERO, Vector3.UP, Vector3.RIGHT).valid),
		"Zero tangent must be rejected.")


func _test_antipodal_normals_are_rejected() -> void:
	var result := _transport(Vector3.RIGHT, Vector3.UP, Vector3.DOWN)
	_check(not bool(result.valid), "Antipodal normals must be rejected as path-ambiguous.")
