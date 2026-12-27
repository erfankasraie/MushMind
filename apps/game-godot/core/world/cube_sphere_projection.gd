class_name CubeSphereProjection
extends RefCounted
## Experimental cube-sphere forward and inverse mappings.
## The inverse uses an analytic path for normalized-cube and a numerical
## two-dimensional solve for spherified-cube. This remains a comparison spike.

enum ProjectionMode { NORMALIZED_CUBE, SPHERIFIED_CUBE }
enum Face { POSITIVE_X, NEGATIVE_X, POSITIVE_Y, NEGATIVE_Y, POSITIVE_Z, NEGATIVE_Z }

const INVERSE_EPSILON: float = 0.00001
const NEWTON_DELTA: float = 0.0001
const NEWTON_MAX_ITERATIONS: int = 24

static func project(face: Face, uv: Vector2, mode: ProjectionMode) -> Vector3:
	var point: Vector3 = _face_cube_point(face, uv)
	if mode == ProjectionMode.SPHERIFIED_CUBE:
		return _spherify_cube_point(point)
	return point.normalized()


## Returns { "valid": bool, "face": int, "uv": Vector2 }.
## Face ties are resolved deterministically in X, then Y, then Z order.
static func unproject(direction: Vector3, mode: ProjectionMode) -> Dictionary:
	if direction.length_squared() <= INVERSE_EPSILON * INVERSE_EPSILON:
		return {"valid": false, "face": -1, "uv": Vector2.ZERO}
	var normalized_direction := direction.normalized()
	var face: Face = _select_face(normalized_direction)
	var target_uv: Vector2 = _direction_to_face_uv(normalized_direction, face)
	if mode == ProjectionMode.NORMALIZED_CUBE:
		return {"valid": true, "face": face, "uv": target_uv}

	var uv := target_uv
	for _iteration in range(NEWTON_MAX_ITERATIONS):
		var residual: Vector2 = _direction_to_face_uv(project(face, uv, mode), face) - target_uv
		if residual.length_squared() <= INVERSE_EPSILON * INVERSE_EPSILON:
			return {"valid": true, "face": face, "uv": uv}
		var step_x: float = -NEWTON_DELTA if uv.x > 0.999 else NEWTON_DELTA
		var step_y: float = -NEWTON_DELTA if uv.y > 0.999 else NEWTON_DELTA
		var sample_x := uv + Vector2(step_x, 0.0)
		var sample_y := uv + Vector2(0.0, step_y)
		var residual_x: Vector2 = _direction_to_face_uv(project(face, sample_x, mode), face) - target_uv
		var residual_y: Vector2 = _direction_to_face_uv(project(face, sample_y, mode), face) - target_uv
		var j00: float = (residual_x.x - residual.x) / step_x
		var j10: float = (residual_x.y - residual.y) / step_x
		var j01: float = (residual_y.x - residual.x) / step_y
		var j11: float = (residual_y.y - residual.y) / step_y
		var determinant: float = j00 * j11 - j01 * j10
		if absf(determinant) <= INVERSE_EPSILON:
			return {"valid": false, "face": face, "uv": uv}
		var delta_uv := Vector2(
			(j11 * residual.x - j01 * residual.y) / determinant,
			(-j10 * residual.x + j00 * residual.y) / determinant
		)
		uv -= delta_uv
		if absf(uv.x) > 1.0001 or absf(uv.y) > 1.0001:
			return {"valid": false, "face": face, "uv": uv}
		uv.x = clampf(uv.x, -1.0, 1.0)
		uv.y = clampf(uv.y, -1.0, 1.0)
	var final_residual: Vector2 = _direction_to_face_uv(project(face, uv, mode), face) - target_uv
	return {"valid": final_residual.length_squared() <= 0.00000001, "face": face, "uv": uv}


static func _select_face(direction: Vector3) -> Face:
	var ax: float = absf(direction.x)
	var ay: float = absf(direction.y)
	var az: float = absf(direction.z)
	if ax >= ay and ax >= az:
		return Face.POSITIVE_X if direction.x >= 0.0 else Face.NEGATIVE_X
	if ay >= az:
		return Face.POSITIVE_Y if direction.y >= 0.0 else Face.NEGATIVE_Y
	return Face.POSITIVE_Z if direction.z >= 0.0 else Face.NEGATIVE_Z


static func _direction_to_face_uv(direction: Vector3, face: Face) -> Vector2:
	var denominator: float
	match face:
		Face.POSITIVE_X:
			denominator = direction.x
			return Vector2(-direction.z / denominator, direction.y / denominator)
		Face.NEGATIVE_X:
			denominator = -direction.x
			return Vector2(direction.z / denominator, direction.y / denominator)
		Face.POSITIVE_Y:
			denominator = direction.y
			return Vector2(direction.x / denominator, -direction.z / denominator)
		Face.NEGATIVE_Y:
			denominator = -direction.y
			return Vector2(direction.x / denominator, direction.z / denominator)
		Face.POSITIVE_Z:
			denominator = direction.z
			return Vector2(direction.x / denominator, direction.y / denominator)
		Face.NEGATIVE_Z:
			denominator = -direction.z
			return Vector2(-direction.x / denominator, direction.y / denominator)
	return Vector2.ZERO


static func _face_cube_point(face: Face, uv: Vector2) -> Vector3:
	var u: float = clampf(uv.x, -1.0, 1.0)
	var v: float = clampf(uv.y, -1.0, 1.0)
	match face:
		Face.POSITIVE_X: return Vector3(1.0, v, -u)
		Face.NEGATIVE_X: return Vector3(-1.0, v, u)
		Face.POSITIVE_Y: return Vector3(u, 1.0, -v)
		Face.NEGATIVE_Y: return Vector3(u, -1.0, v)
		Face.POSITIVE_Z: return Vector3(u, v, 1.0)
		Face.NEGATIVE_Z: return Vector3(-u, v, -1.0)
	return Vector3.ZERO


static func _spherify_cube_point(point: Vector3) -> Vector3:
	var x2: float = point.x * point.x
	var y2: float = point.y * point.y
	var z2: float = point.z * point.z
	var x: float = point.x * sqrt(maxf(0.0, 1.0 - y2 / 2.0 - z2 / 2.0 + y2 * z2 / 3.0))
	var y: float = point.y * sqrt(maxf(0.0, 1.0 - z2 / 2.0 - x2 / 2.0 + z2 * x2 / 3.0))
	var z: float = point.z * sqrt(maxf(0.0, 1.0 - x2 / 2.0 - y2 / 2.0 + x2 * y2 / 3.0))
	return Vector3(x, y, z).normalized()
