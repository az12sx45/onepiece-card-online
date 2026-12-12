extends Node
signal changed

const ROOT := "user://po-opfa-assets/v1"
const Catalog := preload("res://ios_opfa_catalog.gd")

var catalog := Catalog.new()
var bridge: Object
var status := "checking"
var error := ""
var verified_bytes := 0
var _paths: Array[String] = []
var _pending_id := ""
var _audit_id := -1
var _audit_result: Dictionary = {}

func setup(native_bridge: Object) -> void:
	bridge = native_bridge
	if catalog.load_builtin():
		_begin_audit()
	else:
		status = "error"
		error = "OPFA 安裝清單驗證失敗。"

func snapshot() -> Dictionary:
	return {"status":status, "error":error, "verifiedBytes":verified_bytes, "totalBytes":Catalog.BYTE_COUNT,
		"verifiedFiles":catalog.objects.size()-_paths.size(), "totalFiles":catalog.objects.size()}

func asset_path(digest: String) -> String:
	return ProjectSettings.globalize_path(ROOT + "/blobs/sha256/" + digest.left(2) + "/" + digest)

func _begin_audit() -> void:
	status = "checking"
	error = ""
	_audit_id = WorkerThreadPool.add_task(_audit)
	changed.emit()

func _audit() -> void:
	var missing: Array[String] = []
	var bytes := 0
	for sha: String in catalog.objects:
		var target := asset_path(sha)
		if FileAccess.file_exists(target) and FileAccess.get_sha256(target) == sha:
			bytes += int(catalog.objects[sha])
		else:
			missing.append(sha)
	_audit_result = {"missing":missing,"bytes":bytes}

func install() -> bool:
	if bridge == null or _audit_id >= 0 or status == "downloading" or catalog.objects.is_empty():
		return false
	if _paths.is_empty():
		_begin_audit()
		return true
	var volume := DirAccess.open("user://")
	if volume == null or volume.get_space_left() < Catalog.BYTE_COUNT - verified_bytes + 16 * 1024 * 1024:
		_fail("iPhone 儲存空間不足。")
		return false
	if DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(ROOT)) != OK:
		_fail("無法建立 OPFA 素材資料夾。")
		return false
	bridge.call("opfa_exclude_from_backup",ProjectSettings.globalize_path(ROOT))
	error = ""
	status = "downloading"
	changed.emit()
	return true

func pause() -> bool:
	if status != "downloading":
		return false
	if not _pending_id.is_empty():
		bridge.call("download_forget", _pending_id)
		_pending_id = ""
	status = "paused"
	changed.emit()
	return true

func _fail(message: String) -> void:
	error = message
	status = "error"
	changed.emit()

func _process(_delta: float) -> void:
	if _audit_id >= 0 and WorkerThreadPool.is_task_completed(_audit_id):
		WorkerThreadPool.wait_for_task_completion(_audit_id)
		_audit_id = -1
		_paths = _audit_result.missing
		verified_bytes = _audit_result.bytes
		status = "installed" if _paths.is_empty() else "missing"
		changed.emit()
	if status != "downloading":
		return
	if _paths.is_empty():
		status = "installed"
		changed.emit()
		return
	var sha := _paths[0]
	var destination := asset_path(sha)
	var part := destination + ".part"
	if _pending_id.is_empty():
		var dir_error := DirAccess.make_dir_recursive_absolute(destination.get_base_dir())
		if dir_error != OK:
			_fail("無法建立 OPFA 素材資料夾。")
			return
		if FileAccess.file_exists(part):
			DirAccess.remove_absolute(part)
		_pending_id = "opfa-" + sha.left(56)
		var from_engine: bool = catalog.engine_objects.has(sha)
		if not bool(bridge.call("download_opfa_begin", _pending_id, sha, part, int(catalog.objects[sha]), from_engine)):
			_pending_id = ""
			_fail("無法開始下載 OPFA 素材。")
		return
	var reply: Variant = JSON.parse_string(str(bridge.call("download_poll", _pending_id)))
	if not reply is Dictionary:
		return
	var outcome := str(reply.get("state", "failed"))
	if outcome == "pending":
		return
	bridge.call("download_forget", _pending_id)
	_pending_id = ""
	if outcome != "complete" or FileAccess.get_sha256(part) != sha:
		_fail("下載中斷或雜湊不符。請接續下載以修復。")
		return
	if DirAccess.rename_absolute(part, destination) != OK:
		_fail("無法完成素材安裝。請確認儲存空間。")
		return
	verified_bytes += int(catalog.objects[sha])
	_paths.pop_front()
	changed.emit()

func _exit_tree() -> void:
	if not _pending_id.is_empty():
		bridge.call("download_forget", _pending_id)
	if _audit_id >= 0:
		WorkerThreadPool.wait_for_task_completion(_audit_id)
