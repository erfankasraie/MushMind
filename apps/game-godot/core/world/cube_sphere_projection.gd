class_name CubeSphereProjection
extends RefCounted
## Experimental forward projections for the global cube-sphere address space.
## No production projection or inverse mapping is selected here.

enum ProjectionMode { NORMALIZED_CUBE, SPHERIFIED_CUBE }
enum Face { POSITIVE_X, NEGATIVE_X, POSITIVE_Y, NEGATIVE_Y, POSITIVE_Z, NEGATIVE_Z }

static func project(face: Face, uv: Vector2, mode: ProjectionMode) -> Vector3:
	var point: Vector3 = _face_cube_point(face, uv)
	if mode == ProjectionMode.SPHERIFIED_CUBE:
		return _spherify_cube_point(point)
	return point.normalized()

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