class_name CubeSphereTopology
extends RefCounted
## Cube-face coordinate traversal prototype. This handles topology only;
## it does not define a geodesic movement model or tangent-frame rotation.

const CubeProjection = preload("res://core/world/cube_sphere_projection.gd")

## Remaps possibly out-of-face UV coordinates onto the adjacent cube face.
## At exact shared edges, the current face wins ties to avoid coordinate jitter.
## Returns { "face": int, "uv": Vector2 }.
static func remap_face_uv(face: int, uv: Vector2) -> Dictionary:
	var point: Vector3 = _face_cube_point_unclamped(face, uv)
	var next_face: int = _select_face(point, face)
	var next_uv: Vector2 = _direction_to_face_uv(point, next_face)
	return {"face": next_face, "uv": next_uv}


## Applies a small displacement in the current face's UV coordinate frame.
## Large deltas may cross multiple faces and are not intended as a movement integrator.
static func step(face: int, uv: Vector2, delta_uv: Vector2) -> Dictionary:
	return remap_face_uv(face, uv + delta_uv)


static func _select_face(point: Vector3, current_face: int) -> int:
	var maximum: float = maxf(absf(point.x), maxf(absf(point.y), absf(point.z)))
	var current_axis: int = _face_axis(current_face)
	var current_component: float = absf(point[current_axis])
	if is_equal_approx(current_component, maximum):
		return current_face
	if absf(point.x) >= absf(point.y) and absf(point.x) >= absf(point.z):
		return CubeProjection.Face.POSITIVE_X if point.x >= 0.0 else CubeProjection.Face.NEGATIVE_X
	if absf(point.y) >= absf(point.z):
		return CubeProjection.Face.POSITIVE_Y if point.y >= 0.0 else CubeProjection.Face.NEGATIVE_Y
	return CubeProjection.Face.POSITIVE_Z if point.z >= 0.0 else CubeProjection.Face.NEGATIVE_Z


static func _face_axis(face: int) -> int:
	match face:
		CubeProjection.Face.POSITIVE_X, CubeProjection.Face.NEGATIVE_X: return 0
		CubeProjection.Face.POSITIVE_Y, CubeProjection.Face.NEGATIVE_Y: return 1
		_: return 2


static func _face_cube_point_unclamped(face: int, uv: Vector2) -> Vector3:
	var u: float = uv.x
	var v: float = uv.y
	match face:
		CubeProjection.Face.POSITIVE_X: return Vector3(1.0, v, -u)
		CubeProjection.Face.NEGATIVE_X: return Vector3(-1.0, v, u)
		CubeProjection.Face.POSITIVE_Y: return Vector3(u, 1.0, -v)
		CubeProjection.Face.NEGATIVE_Y: return Vector3(u, -1.0, v)
		CubeProjection.Face.POSITIVE_Z: return Vector3(u, v, 1.0)
		CubeProjection.Face.NEGATIVE_Z: return Vector3(-u, v, -1.0)
	return Vector3.ZERO


static func _direction_to_face_uv(point: Vector3, face: int) -> Vector2:
	var denominator: float
	match face:
		CubeProjection.Face.POSITIVE_X:
			denominator = point.x
			return Vector2(-point.z / denominator, point.y / denominator)
		CubeProjection.Face.NEGATIVE_X:
			denominator = -point.x
			return Vector2(point.z / denominator, point.y / denominator)
		CubeProjection.Face.POSITIVE_Y:
			denominator = point.y
			return Vector2(point.x / denominator, -point.z / denominator)
		CubeProjection.Face.NEGATIVE_Y:
			denominator = -point.y
			return Vector2(point.x / denominator, point.z / denominator)
		CubeProjection.Face.POSITIVE_Z:
			denominator = point.z
			return Vector2(point.x / denominator, point.y / denominator)
		CubeProjection.Face.NEGATIVE_Z:
			denominator = -point.z
			return Vector2(-point.x / denominator, point.y / denominator)
	return Vector2.ZERO
