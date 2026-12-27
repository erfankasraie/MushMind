class_name LocalInventory
extends RefCounted
## Temporary client-side inventory for the offline vertical slice.
## This is not authoritative and must not be used for production rewards.

signal changed

var _items: Dictionary[StringName, int] = {}


func get_quantity(item_id: StringName) -> int:
	return int(_items.get(item_id, 0))


func add_item(item_id: StringName, quantity: int = 1) -> bool:
	if item_id.is_empty() or quantity <= 0:
		return false

	_items[item_id] = get_quantity(item_id) + quantity
	changed.emit()
	return true


func consume_item(item_id: StringName, quantity: int = 1) -> bool:
	if item_id.is_empty() or quantity <= 0:
		return false

	var current_quantity := get_quantity(item_id)
	if current_quantity < quantity:
		return false

	var remaining := current_quantity - quantity
	if remaining == 0:
		_items.erase(item_id)
	else:
		_items[item_id] = remaining

	changed.emit()
	return true


func get_snapshot() -> Dictionary[StringName, int]:
	return _items.duplicate()
