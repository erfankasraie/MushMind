class_name SphericalParallelTransport
extends RefCounted
## Minimal-rotation parallel transport between tangent planes on a unit sphere.
## This is a math spike; it is not wired into player movement.

const EPSILON_SQUARED: float = 1.0e-12
const ANTIPODAL_EPSILON: float = 1.0e-6

## Returns { "valid": bool, "direction": Vector3 }.
## The input direction is projected onto the source tangent plane, rotated by
## the shortest rotation carrying from_normal to to_normal, then reprojected
## onto the destination tangent plane. Its tangent magnitude is preserved.
## Exactly/near-antipodal normals are rejected because the shortest path is
## ambiguous and requires an explicit path choice from the caller.
static func transport_tangent(
		direction: Vector3,
		from_normal: Vector3,
		to_normal: Vector3
) -> Dictionary:
	if from_normal.length_squared() <= EPSILON_SQUARED:
		return _invalid()
	if to_normal.length_squared() <= EPSILON_SQUARED:
		return _invalid()

	var source_normal: Vector3 = from_normal.normalized()
	var target_normal: Vector3 = to_normal.normalized()
	var tangent: Vector3 = direction - source_normal * direction.dot(source_normal)
	var tangent_length: float = tangent.length()
	if tangent_length <= sqrt(EPSILON_SQUARED):
		return _invalid()

	var cross_normals: Vector3 = source_normal.cross(target_normal)
	var sine: float = cross_normals.length()
	var cosine: float = clampf(source_normal.dot(target_normal), -1.0, 1.0)
	if cosine < 0.0 and sine <= ANTIPODAL_EPSILON:
		return _invalid()

	var rotated: Vector3 = tangent
	if sine > sqrt(EPSILON_SQUARED):
		var axis: Vector3 = cross_normals / sine
		var angle: float = atan2(sine, cosine)
		rotated = (
			tangent * cos(angle)
			+ axis.cross(tangent) * sin(angle)
			+ axis * axis.dot(tangent) * (1.0 - cos(angle))
		)

	# Remove accumulated floating-point radial error without changing speed.
	var destination_tangent: Vector3 = rotated - target_normal * rotated.dot(target_normal)
	if destination_tangent.length_squared() <= EPSILON_SQUARED:
		return _invalid()
	destination_tangent = destination_tangent.normalized() * tangent_length
	return {"valid": true, "direction": destination_tangent}


static func _invalid() -> Dictionary:
	return {"valid": false, "direction": Vector3.ZERO}
