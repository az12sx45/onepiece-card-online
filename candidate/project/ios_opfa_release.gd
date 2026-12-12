extends RefCounted
## The OPFA publisher signs an independent, versioned catalog descriptor.
const DOMAIN := "PO-IOS-OPFA-CATALOG-V1\n"
const LIMIT := 16 * 1024
const MAX_MANIFEST_BYTES := 4 * 1024 * 1024

static func verify(raw: PackedByteArray, public_key: String, minimum_sequence: int) -> Dictionary:
	if raw.is_empty() or raw.size() > LIMIT:
		return {}
	var envelope: Variant = JSON.parse_string(raw.get_string_from_utf8())
	if not envelope is Dictionary or envelope.size() != 2:
		return {}
	var encoded: Variant = envelope.get("manifest")
	var proof: Variant = envelope.get("signature")
	if not encoded is String or not proof is String:
		return {}
	var body := Marshalls.base64_to_raw(encoded)
	var signature := Marshalls.base64_to_raw(proof)
	if body.is_empty() or not signature.size() in [256, 384, 512]:
		return {}
	if Marshalls.raw_to_base64(body) != encoded or Marshalls.raw_to_base64(signature) != proof:
		return {}
	var key := CryptoKey.new()
	if key.load_from_string(public_key, true) != OK or not key.is_public_only():
		return {}
	var digest := HashingContext.new()
	if digest.start(HashingContext.HASH_SHA256) != OK:
		return {}
	if digest.update(DOMAIN.to_utf8_buffer()) != OK or digest.update(body) != OK:
		return {}
	if not Crypto.new().verify(HashingContext.HASH_SHA256, digest.finish(), signature, key):
		return {}
	var descriptor: Variant = JSON.parse_string(body.get_string_from_utf8())
	if not descriptor is Dictionary or descriptor.size() != 6:
		return {}
	if descriptor.get("schema") != 1 or descriptor.get("hostBuild") != 72 or descriptor.get("gameId") != "board":
		return {}
	var sequence: Variant = descriptor.get("sequence")
	var size: Variant = descriptor.get("bytes")
	var sha: Variant = descriptor.get("sha256")
	if not _whole(sequence, minimum_sequence, 2147483647) or not _whole(size, 1, MAX_MANIFEST_BYTES):
		return {}
	if not sha is String or RegEx.create_from_string("^[0-9a-f]{64}$").search(sha) == null:
		return {}
	descriptor.sequence = int(sequence)
	descriptor.bytes = int(size)
	return descriptor

static func _whole(value: Variant, minimum: int, maximum: int) -> bool:
	return (value is int or value is float) and is_finite(value) and value >= minimum and value <= maximum and value == floor(value)
