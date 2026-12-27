class_name CubeSphereGeodesicStep
extends RefCounted
## Experimental great-circle movement step over a Cube Sphere.
## Uses parallel transport to carry the tangent direction across the step.
## This is not connected to player movement or chunk streaming.

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")
const ParallelTransport = preload("res://core/world/spherical_parallel_transport.gd")
const MIN_VECTOR_LENGTH_SQUARED: float = 1.0e-12
const MAX_UNAMBIGUOUS_STEP: float = PI - 1.0e-6
const UV_EPSILON: float = 1.0e-5

## angular_distance is measured in radians on the unit sphere.
## Returns {valid, face, uv, normal, direction}; direction magnitude is preserved.
## The caller should use small incremental steps for stable gameplay movement.
static func advance(
		face: int,
		uv: Vector2,
		tangent_direction: Vector3,
		angular_distance: float,
		mode: int
) -> Dictionary:
	if face < 0 or face > 5:
		return _invalid()
	if absf(uv.x) > 1.0 + UV_EPSILON or absf(uv.y) > 1.0 + UV_EPSILON:
		return _invalid()
	if not is_finite(angular_distance) or angular_distance < 0.0:
		return _invalid()
	if angular_distance >= MAX_UNAMBIGUOUS_STEP:
		return _invalid()
	if mode != CubeProjection.ProjectionMode.NORMALIZED_CUBE and mode != CubeProjection.ProjectionMode.SPHERIFIED_CUBE:
		return _invalid()

	var start_normal: Vector3 = CubeProjection.project(face, uv, mode)
	if start_normal.length_squared() <= MIN_VECTOR_LENGTH_SQUARED:
		return _invalid()
	var tangent: Vector3 = tangent_direction - start_normal * tangent_direction.dot(start_normal)
	if tangent.length_squared() <= MIN_VECTOR_LENGTH_SQUARED:
		return _invalid()

	if angular_distance <= 0.0:
		var unchanged: Dictionary = CubeProjection.unproject(start_normal, mode)
		if not bool(unchanged.get("valid", false)):
			return _invalid()
		var unchanged_transport: Dictionary = ParallelTransport.transport_tangent(
			tangent, start_normal, start_normal
		)
		if not bool(unchanged_transport.get("valid", false)):
			return _invalid()
		return {
			"valid": true,
			"face": unchanged.face,
			"uv": unchanged.uv,
			"normal": start_normal,
			"direction": unchanged_transport.direction
		}

	var travel_direction: Vector3 = tangent.normalized()
	var rotation_axis: Vector3 = start_normal.cross(travel_direction)
	if rotation_axis.length_squared() <= MIN_VECTOR_LENGTH_SQUARED:
		return _invalid()
	rotation_axis = rotation_axis.normalized()
	var next_normal: Vector3 = start_normal.rotated(rotation_axis, angular_distance).normalized()

	var transported: Dictionary = ParallelTransport.transport_tangent(
		tangent, start_normal, next_normal
	)
	if not bool(transported.get("valid", false)):
		return _invalid()

	var address: Dictionary = CubeProjection.unproject(next_normal, mode)
	if not bool(address.get("valid", false)):
		return _invalid()

	return {
		"valid": true,
		"face": address.face,
		"uv": address.uv,
		"normal": next_normal,
		"direction": transported.direction
	}


static func _invalid() -> Dictionary:
	return {
		"valid": false,
		"face": -1,
		"uv": Vector2.ZERO,
		"normal": Vector3.ZERO,
		"direction": Vector3.ZERO
	}
