extends Resource
class_name BlockDefinition
## Stable gameplay identity for a terrain block.
## Atlas coordinates are presentation metadata and must never be used as item IDs.

@export var id: StringName = &""
@export var display_name: String = ""
@export_range(0.0, 60.0, 0.1) var hardness_seconds: float = 0.5
@export var drop_item_id: StringName = &""
@export var atlas_coords: Vector2i = Vector2i.ZERO
@export var is_solid: bool = true
