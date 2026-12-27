extends CharacterBody2D
## First-pass controller for the local 2D personal-territory sandbox.
## Shared-world spherical navigation will use a separate controller.

@export var run_speed: float = 190.0
@export var acceleration: float = 1200.0
@export var friction: float = 1500.0
@export var jump_velocity: float = -390.0
@export var gravity: float = 980.0

@onready var visual: Node2D = $Visual
var _w_was_pressed: bool = false


func _physics_process(delta: float) -> void:
	var direction := Input.get_axis("ui_left", "ui_right")
	if Input.is_physical_key_pressed(KEY_A):
		direction -= 1.0
	if Input.is_physical_key_pressed(KEY_D):
		direction += 1.0
	direction = clampf(direction, -1.0, 1.0)

	if not is_on_floor():
		velocity.y = minf(velocity.y + gravity * delta, 900.0)
	elif velocity.y > 0.0:
		velocity.y = 0.0

	var target_speed := direction * run_speed
	if absf(direction) > 0.01:
		velocity.x = move_toward(velocity.x, target_speed, acceleration * delta)
	else:
		velocity.x = move_toward(velocity.x, 0.0, friction * delta)

	var w_pressed := Input.is_physical_key_pressed(KEY_W)
	var jump_pressed := (
		Input.is_action_just_pressed("ui_accept")
		or Input.is_action_just_pressed("ui_up")
		or (w_pressed and not _w_was_pressed)
	)
	_w_was_pressed = w_pressed
	if jump_pressed and is_on_floor():
		velocity.y = jump_velocity

	move_and_slide()
	if absf(direction) > 0.01:
		visual.scale.x = -1.0 if direction < 0.0 else 1.0
	var motion := "idle"
	if not is_on_floor():
		motion = "jump" if velocity.y < 0.0 else "fall"
	elif absf(velocity.x) > 12.0:
		motion = "run"
	visual.call("set_motion_state", motion)
