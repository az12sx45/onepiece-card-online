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

func load_builtin() -> bool:
	resources.clear()
	objects.clear()
	engine_objects.clear()
	version = ""
	if FileAccess.get_sha256(MANIFEST) != MANIFEST_SHA or FileAccess.get_sha256(ORIGINAL_OBJECTS) != "6b0007840f77fe31a3f141ce5e1872b45f30a0b18306f5dd098e31baa9225182":
		return false
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(MANIFEST))
	var sources: Variant = JSON.parse_string(FileAccess.get_file_as_string(ORIGINAL_OBJECTS))
	if not data is Dictionary or data.get("schema") != 1 or data.get("gameId") != "board" or not sources is Array:
		return false
	var rows: Variant = data.get("files")
	if not rows is Array or rows.size() != 1457 or sources.size() != 1330:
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
		var size := int(row.get("bytes", 0))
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
	if bytes != BYTE_COUNT or pending_objects.size() != 1447 or not pending_resources.has(ENTRY):
		return false
	resources = pending_resources
	objects = pending_objects
	engine_objects = pending_engine
	version = str(data.get("providerVersion", ""))
	return not version.is_empty()

func source_for(digest: String) -> String:
	if not objects.has(digest):
		return ""
	if engine_objects.has(digest):
		return OBJECT_ORIGIN + "board-fighting/ikemen/sha256/" + digest
	return OBJECT_ORIGIN + "desktop/blobs/sha256/" + digest.left(2) + "/" + digest
