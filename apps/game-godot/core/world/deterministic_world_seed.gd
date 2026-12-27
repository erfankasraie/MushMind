class_name DeterministicWorldSeed
extends RefCounted
## Small, explicitly version-independent seed derivation for region streams.
## Do not replace this algorithm silently: persistent generator output depends on it.

const MODULUS: int = 2147483647
const MULTIPLIER: int = 33


static func from_string(value: String) -> int:
	var hash_value: int = 5381
	var bytes: PackedByteArray = value.to_utf8_buffer()
	for byte_value in bytes:
		hash_value = int((hash_value * MULTIPLIER + int(byte_value)) % MODULUS)
	return hash_value
