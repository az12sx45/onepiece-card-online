extends RefCounted
## Narrow transport adapter. It never applies results, modifies saves or ends turns.

const PROTOCOL := 1
const MAX_REQUEST_BYTES := 8192
const MAX_MESSAGE_BYTES := 8192
const MAX_BATCH_BYTES := 1048576
const MAX_BATCH_MESSAGES := 128
const MESSAGE_TYPES := ["ready", "room-created", "match-started", "match-result", "closed", "error"]
const NATIVE_METHODS := ["fighting_available", "fighting_open", "fighting_poll", "fighting_close", "fighting_update_room"]

var _native: Object
var _binding: Dictionary = {}
var _mode := ""

func _init(native_bridge: Object = null) -> void:
	_native = native_bridge

func _notification(what: int) -> void:
	if what == NOTIFICATION_PREDELETE and not _binding.is_empty() and _has_native_method(_native, "fighting_close"):
		# The owning Stage may disappear before its next poll. Native retains the real
		# closed event in bounded history; never synthesize a Board result here.
		_native.call("fighting_close", JSON.stringify(_binding))

static func find_native(scene_root: Node = null) -> Object:
	if Engine.has_singleton("POFightingHost"):
		return Engine.get_singleton("POFightingHost")
	if scene_root != null:
		var services := scene_root.get_node_or_null("IOSServices")
		if services != null:
			var candidate: Variant = services.get("bridge")
			if candidate is Object:
				return candidate
	return null

func available() -> bool:
	if _native == null or not is_instance_valid(_native):
		return false
	for method: String in NATIVE_METHODS:
		if not _has_native_method(_native, method):
			return false
	return _native_boolean(_native.call("fighting_available"))

static func _has_native_method(native: Object, method: String) -> bool:
	if method not in NATIVE_METHODS or native == null or not is_instance_valid(native):
		return false
	if native.has_method(method):
		return true
	# Godot Android JNISingleton methods may exist only in its Java method table.
	if native.has_method("has_java_method"):
		return _native_boolean(native.call("has_java_method", method))
	return false

static func _native_boolean(value: Variant) -> bool:
	if typeof(value) == TYPE_BOOL:
		return bool(value)
	if typeof(value) == TYPE_INT and (value == 0 or value == 1):
		return value == 1
	return false

func open_json(request_json: String) -> String:
	if not available():
		return JSON.stringify({"opened": false, "error": "native_host_unavailable"})
	if not _binding.is_empty():
		return JSON.stringify({"opened": false, "error": "opening_not_drained"})
	var request: Variant = _parse(request_json, MAX_REQUEST_BYTES)
	if not request is Dictionary or not _version(request.get("protocol")) or not _id(request.get("eventId")) or not _id(request.get("matchId")):
		return JSON.stringify({"opened": false, "error": "invalid_request"})
	var result: Variant = _parse(_native.call("fighting_open", request_json), MAX_MESSAGE_BYTES)
	if not result is Dictionary:
		return JSON.stringify({"opened": false, "error": "invalid_native_reply"})
	if result.get("opened") != true:
		return JSON.stringify({"opened": false, "error": _safe_error(result.get("error"))})
	if not _nonce(result.get("nonce")):
		return JSON.stringify({"opened": false, "error": "invalid_native_nonce"})
	_binding = {"protocol": PROTOCOL, "eventId": request.eventId, "matchId": request.matchId, "nonce": result.nonce}
	_mode = str(request.get("mode", ""))
	return JSON.stringify({"opened": true, "nonce": result.nonce})

func poll_json(binding_json: String) -> String:
	var binding := _bound_input(binding_json)
	if binding.is_empty() or not available():
		return "[]"
	var batch: Variant = _parse(_native.call("fighting_poll", JSON.stringify(binding)), MAX_BATCH_BYTES)
	if not batch is Array or batch.size() > MAX_BATCH_MESSAGES:
		return "[]"
	var messages: Array = []
	var closed := false
	for message: Variant in batch:
		if closed or not _valid_message(message, binding):
			continue
		messages.append(message.duplicate(true))
		closed = message.type == "closed"
	if closed:
		_binding.clear()
		_mode = ""
	return JSON.stringify(messages)

func close_json(binding_json: String) -> String:
	var binding := _bound_input(binding_json)
	if binding.is_empty() or not available():
		return JSON.stringify({"closed": false, "error": "opening_mismatch"})
	var result: Variant = _parse(_native.call("fighting_close", JSON.stringify(binding)), MAX_MESSAGE_BYTES)
	if not result is Dictionary or result.get("closed") != true:
		return JSON.stringify({"closed": false, "error": "native_close_rejected"})
	# Keep the binding until its real native closed event is delivered by poll.
	return JSON.stringify({"closed": true})

func update_room_json(binding_json: String) -> String:
	var binding := _bound_input(binding_json, true)
	if binding.is_empty() or not available() or _mode != "online":
		return JSON.stringify({"updated": false, "error": "opening_mismatch"})
	var result: Variant = _parse(_native.call("fighting_update_room", JSON.stringify(binding)), MAX_MESSAGE_BYTES)
	return JSON.stringify({"updated": result is Dictionary and result.get("updated") == true})

func active_binding_json() -> String:
	return JSON.stringify(_binding.duplicate(true))

func _bound_input(raw: String, room_update := false) -> Dictionary:
	var value: Variant = _parse(raw, MAX_REQUEST_BYTES)
	if _binding.is_empty() or not value is Dictionary:
		return {}
	for key: Variant in value:
		if key not in ["protocol", "eventId", "matchId", "nonce", "roomCode"] or (key == "roomCode" and not room_update):
			return {}
	if value.has("protocol") and not _version(value.protocol):
		return {}
	if value.get("eventId") != _binding.eventId or value.get("matchId") != _binding.matchId:
		return {}
	if value.has("nonce") and value.nonce != _binding.nonce:
		return {}
	var result := _binding.duplicate(true)
	if room_update:
		if not _room(value.get("roomCode")):
			return {}
		result.roomCode = value.roomCode
	return result

func _valid_message(value: Variant, binding: Dictionary) -> bool:
	if not value is Dictionary or JSON.stringify(value).to_utf8_buffer().size() > MAX_MESSAGE_BYTES:
		return false
	if value.size() != 6 or not _version(value.get("protocol")) or value.get("eventId") != binding.eventId or value.get("matchId") != binding.matchId or value.get("nonce") != binding.nonce:
		return false
	if value.get("type") not in MESSAGE_TYPES or not value.get("data") is Dictionary:
		return false
	if value.type == "match-result":
		var result: Dictionary = value.data
		if not _integer(result.get("winnerSide"), 0, 2) or result.get("mode") != _mode or result.get("mode") not in ["online", "local", "versusCpu", "cpuVsCpu"]:
			return false
		for key: String in ["p1Character", "p2Character", "stage", "providerVersion"]:
			if not _text(result.get(key), 128):
				return false
	return true

func _parse(value: Variant, max_bytes: int) -> Variant:
	if not value is String or value.to_utf8_buffer().size() > max_bytes:
		return null
	var parser := JSON.new()
	return parser.data if parser.parse(value) == OK else null

func _version(value: Variant) -> bool:
	return _integer(value, PROTOCOL, PROTOCOL)

func _integer(value: Variant, minimum: int, maximum: int) -> bool:
	return (value is int or value is float) and is_finite(float(value)) and floor(float(value)) == float(value) and value >= minimum and value <= maximum

func _text(value: Variant, max_bytes: int) -> bool:
	if not value is String or value.is_empty() or value.to_utf8_buffer().size() > max_bytes:
		return false
	for index in value.length():
		if value.unicode_at(index) < 32 or value.unicode_at(index) == 127:
			return false
	return true

func _id(value: Variant) -> bool:
	return _text(value, 128)

func _nonce(value: Variant) -> bool:
	return _text(value, 128) and value.length() >= 16

func _room(value: Variant) -> bool:
	if not _text(value, 64):
		return false
	var pattern := RegEx.new()
	pattern.compile("^[A-Za-z0-9_-]+$")
	return pattern.search(value) != null

func _safe_error(value: Variant) -> String:
	return value if _text(value, 128) else "native_open_rejected"
