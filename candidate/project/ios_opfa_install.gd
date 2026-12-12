extends Node
signal changed

const ROOT := "user://po-opfa-assets/v1"
const Catalog := preload("res://ios_opfa_catalog.gd")

const Release := preload("res://ios_opfa_release.gd")
const CHANNEL := "https://game-assets.rihdi.tw/ios/opfa-catalog/v1/release.json"
const ACTIVE := ROOT + "/active-release.json"
const MANIFESTS := ROOT + "/catalogs"

var catalog := Catalog.new()
var served_catalog: RefCounted
var served_ready := false
var _public_key := ""
var _sequence := 0
var _pending_release := PackedByteArray()
var _checking_release := false
var _last_catalog_http := 0
var _catalog_error := ""
var bridge: Object
var status := "checking"
var error := ""
var verified_bytes := 0
var _paths: Array[String] = []
var _pending_id := ""
var _audit_id := -1
var _audit_result: Dictionary = {}

func setup(native_bridge: Object, public_key: String = "") -> void:
	bridge = native_bridge
	_public_key = public_key
	if catalog.load_builtin():
		var active := FileAccess.get_file_as_bytes(ACTIVE)
		if not active.is_empty():
			var descriptor := Release.verify(active, _public_key, 1)
			var restored := _read_catalog(descriptor)
			if restored == null:
				_fail("已啟用的 OPFA 清單驗證失敗。")
				return
			catalog = restored
			_sequence = descriptor.sequence
		served_catalog = catalog
		_begin_audit()
	else:
		status = "error"
		error = "OPFA 安裝清單驗證失敗。"

func snapshot() -> Dictionary:
	return {"status":status, "error":error, "verifiedBytes":verified_bytes, "totalBytes":catalog.total_bytes, "updateError":_catalog_error,
		"verifiedFiles":catalog.objects.size()-_paths.size(), "totalFiles":catalog.objects.size()}

func check_for_update() -> bool:
	if _checking_release or _audit_id >= 0 or status == "downloading" or not _pending_release.is_empty():
		return false
	_catalog_error = ""
	_checking_release = true
	var envelope := await _fetch_catalog_bytes(CHANNEL, Release.LIMIT)
	_checking_release = false
	if envelope.is_empty():
		if _last_catalog_http != 404:
			_catalog_error = "無法確認 OPFA 素材版本，請重試。"
		return false
	var descriptor := Release.verify(envelope, _public_key, 1)
	if descriptor.is_empty() or int(descriptor.sequence) < _sequence:
		_catalog_error = "OPFA 素材版本或簽章無效。"
		return false
	if int(descriptor.sequence) == _sequence:
		if FileAccess.get_file_as_bytes(ACTIVE) != envelope:
			_catalog_error = "OPFA 素材版本內容不符。"
		return false
	_checking_release = true
	var raw := await _fetch_catalog_bytes(Catalog.OBJECT_ORIGIN + "ios/opfa-catalog/v1/sha256/" + descriptor.sha256, int(descriptor.bytes))
	_checking_release = false
	var next := Catalog.new()
	if not next.load_signed(raw, descriptor):
		_catalog_error = "OPFA 素材清單下載或驗證失敗。"
		return false
	if DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(MANIFESTS)) != OK:
		return false
	bridge.call("opfa_exclude_from_backup", ProjectSettings.globalize_path(ROOT))
	if not _write(MANIFESTS + "/" + descriptor.sha256, raw):
		return false
	_pending_release = envelope
	catalog = next
	_begin_audit()
	return true

func _fetch_catalog_bytes(url: String, limit: int) -> PackedByteArray:
	_last_catalog_http = 0
	var request := HTTPRequest.new()
	request.max_redirects = 0
	request.body_size_limit = limit
	request.timeout = 25.0
	add_child(request)
	if request.request(url, ["Accept-Encoding: identity"]) != OK:
		request.queue_free()
		return PackedByteArray()
	var response: Array = await request.request_completed
	var expected_missing: bool = response[0] == HTTPRequest.RESULT_BODY_SIZE_LIMIT_EXCEEDED and response[1] == 404
	_last_catalog_http = int(response[1]) if response[0] == HTTPRequest.RESULT_SUCCESS or expected_missing else 0
	request.queue_free()
	if response[0] != HTTPRequest.RESULT_SUCCESS or response[1] != 200:
		return PackedByteArray()
	return response[3]

func _read_catalog(descriptor: Dictionary) -> RefCounted:
	if descriptor.is_empty():
		return null
	var path: String = MANIFESTS + "/" + descriptor.sha256
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null or file.get_length() != int(descriptor.bytes):
		return null
	var next := Catalog.new()
	return next if next.load_signed(file.get_buffer(file.get_length()), descriptor) else null

func _write(path: String, body: PackedByteArray) -> bool:
	var file := FileAccess.open(path + ".part", FileAccess.WRITE)
	if file == null:
		return false
	file.store_buffer(body)
	file.flush()
	var result := file.get_error()
	file.close()
	return result == OK and DirAccess.rename_absolute(path + ".part", path) == OK

func _complete_install() -> void:
	if _pending_release.is_empty():
		served_ready = true
		status = "installed"
	else:
		if not _write(ACTIVE, _pending_release):
			_fail("無法啟用新素材。仍可使用原有素材。")
			return
		status = "restart_required"
	changed.emit()

func refresh_for_install() -> void:
	while status == "checking":
		await changed
	if status in ["downloading", "restart_required"]:
		return
	if await check_for_update():
		while status == "checking":
			await changed
	elif status == "installed":
		_begin_audit()
		while status == "checking":
			await changed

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
	if bridge == null or _audit_id >= 0 or _checking_release or status in ["downloading", "restart_required"] or catalog.objects.is_empty():
		return false
	if _paths.is_empty():
		_begin_audit()
		return true
	var volume := DirAccess.open("user://")
	if volume == null or volume.get_space_left() < catalog.total_bytes - verified_bytes + 16 * 1024 * 1024:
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
		if _paths.is_empty():
			_complete_install()
		else:
			status = "missing"
			changed.emit()
	if status != "downloading":
		return
	if _paths.is_empty():
		_complete_install()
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
