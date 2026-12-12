extends RefCounted
## Validates an exact built-in catalog before the installer or local HTTP host use it.

const MANIFEST := "res://opfa_device_manifest.json"
const ORIGINAL_OBJECTS := "res://opfa_origin_objects.json"
const MANIFEST_SHA := "d85792a54eff43c1cc0c47a2cda1d8a96f96fb15bc24cd81eaad72b40b2fff43"
const OBJECT_ORIGIN := "https://game-assets.rihdi.tw/"
const ENTRY := "/board-fighting/index.html"
const BYTE_COUNT := 2603242853

var resources: Dictionary = {}
var objects: Dictionary = {}
var engine_objects: Dictionary = {}
var version: String = ""
var total_bytes := 0
var local_entry := ""

func load_builtin() -> bool:
	resources.clear()
	objects.clear()
	engine_objects.clear()
	version = ""
	if FileAccess.get_sha256(MANIFEST) != MANIFEST_SHA or FileAccess.get_sha256(ORIGINAL_OBJECTS) != "6b0007840f77fe31a3f141ce5e1872b45f30a0b18306f5dd098e31baa9225182":
		return false
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(MANIFEST))
	var sources: Variant = JSON.parse_string(FileAccess.get_file_as_string(ORIGINAL_OBJECTS))
	if not data is Dictionary or not sources is Array:
		return false
	if not data.get("files") is Array or data.files.size() != 1457 or sources.size() != 1330:
		return false
	return _load(data, sources, BYTE_COUNT, 1447, "res://opfa_local_index.html")

func load_signed(raw: PackedByteArray, descriptor: Dictionary) -> bool:
	if raw.size() != descriptor.get("bytes"):
		return false
	var hash := HashingContext.new()
	if hash.start(HashingContext.HASH_SHA256) != OK or hash.update(raw) != OK or hash.finish().hex_encode() != descriptor.get("sha256"):
		return false
	var data: Variant = JSON.parse_string(raw.get_string_from_utf8())
	if not data is Dictionary or not data.get("engineObjects") is Array:
		return false
	return _load(data, data.engineObjects, data.get("totalBytes"), data.get("objectCount"), "")

func _load(data: Dictionary, sources: Array, expected_bytes: Variant, expected_count: Variant, entry: String) -> bool:
	if data.get("schema") != 1 or data.get("gameId") != "board":
		return false
	var rows: Variant = data.get("files")
	var provider: Variant = data.get("providerVersion")
	if not rows is Array or rows.is_empty() or rows.size() > 10000:
		return false
	if not provider is String or RegEx.create_from_string("^[A-Za-z0-9_.:+-]{1,180}$").search(provider) == null:
		return false
	var digest := RegEx.create_from_string("^[a-f0-9]{64}$")
	var key := RegEx.create_from_string("^/board-fighting/(?:[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*/)*[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*$")
	var pending_resources := {}
	var pending_objects := {}
	var pending_engine := {}
	var bytes := 0
	for row: Variant in rows:
		if not row is Dictionary:
			return false
		var name := str(row.get("path", ""))
		var sha := str(row.get("sha256", ""))
		var raw_size: Variant = row.get("bytes")
		if not (raw_size is int or raw_size is float) or not is_finite(raw_size) or raw_size != floor(raw_size) or raw_size < 1 or raw_size > 512 * 1024 * 1024:
			return false
		var size := int(raw_size)
		var mime: Variant = row.get("contentType")
		if not mime is String or RegEx.create_from_string("^[a-zA-Z0-9.+_-]+/[a-zA-Z0-9.+_-]+(?:; charset=utf-8)?$").search(mime) == null:
			return false
		if digest.search(sha) == null or key.search(name) == null or pending_resources.has(name) or size < 1 or size > 512 * 1024 * 1024:
			return false
		if pending_objects.has(sha):
			if pending_objects[sha] != size:
				return false
		else:
			pending_objects[sha] = size
			bytes += size
		pending_resources[name] = row
	for sha: Variant in sources:
		if not sha is String or not pending_objects.has(sha) or pending_engine.has(sha):
			return false
		pending_engine[sha] = true
	if bytes != expected_bytes or pending_objects.size() != expected_count or not pending_resources.has(ENTRY):
		return false
	if pending_resources[ENTRY].contentType not in ["text/html", "text/html; charset=utf-8"]:
		return false
	resources = pending_resources
	objects = pending_objects
	engine_objects = pending_engine
	version = provider
	total_bytes = bytes
	local_entry = entry
	return true

func source_for(digest: String) -> String:
	if not objects.has(digest):
		return ""
	if engine_objects.has(digest):
		return OBJECT_ORIGIN + "board-fighting/ikemen/sha256/" + digest
	return OBJECT_ORIGIN + "desktop/blobs/sha256/" + digest.left(2) + "/" + digest
