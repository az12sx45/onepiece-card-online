extends Node
## Only pinned media is downloaded. Game scripts and save data never enter this cache.
signal resolved(ticket: String, result_json: String)
const BASE = "https://game-assets.rihdi.tw/desktop/blobs/sha256/"
const CLIENT_UA = "ONEPIECE_TABLETOP_IOS/0.1.0 (Electron/44.1.1 compatibility) PO-Native-Godot/0.1"
var catalog: Dictionary = {}
var _builtin_catalog: Dictionary = {}
var program_media_sha256 := ""
const MEDIA_INDEX_LIMIT := 2 * 1024 * 1024
const MEDIA_ROW_LIMIT := 4096
var queue: Array[Dictionary] = []
var active: Dictionary = {}
var sequence := 0
var tasks: Array[int] = []
var closed := false
var cache_root := "user://po-ios-media/blobs"
var native_download_backend: Object
var poll_elapsed := 0.0
var network_requests := 0

func _ready() -> void:
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://ios-media.json"))
	if data is Dictionary: _builtin_catalog=data;catalog=data.duplicate(true)
	DirAccess.make_dir_recursive_absolute(cache_root)

func _safe_image_path(value: Variant) -> bool:
	if not value is String or value.length()>240 or not value.begins_with("images/") or not value.get_extension() in ["png","webp","jpg","jpeg"]:return false
	for character in value:
		if not "abcdefghijklmnopqrstuvwxyz0123456789-_./".contains(character):return false
	for part in value.split("/"):
		if part.is_empty() or part.begins_with("."):return false
	return true

func parse_program_media(raw: PackedByteArray) -> Dictionary:
	if raw.is_empty() or raw.size()>MEDIA_INDEX_LIMIT:return {"ok":false}
	var text:=raw.get_string_from_utf8()
	if text.to_utf8_buffer()!=raw:return {"ok":false}
	if text.ends_with("\n"):text=text.left(-1)
	var data: Variant=JSON.parse_string(text)
	if not data is Dictionary or data.size()!=3 or not data.has_all(["schemaVersion","game","files"]):return {"ok":false}
	if data.schemaVersion!=1 or data.schemaVersion is bool or data.game!="board":return {"ok":false}
	if not data.files is Array or data.files.size()>MEDIA_ROW_LIMIT:return {"ok":false}
	var entries: Dictionary={}
	var canonical_rows: Array=[]
	for row in data.files:
		if not row is Dictionary or row.size()!=4 or not row.has_all(["path","kind","bytes","sha256"]):return {"ok":false}
		if not _safe_image_path(row.path) or entries.has(row.path) or row.kind!="image":return {"ok":false}
		if not (row.bytes is int or row.bytes is float) or row.bytes<1 or row.bytes>64*1024*1024 or row.bytes!=int(row.bytes):return {"ok":false}
		if not row.sha256 is String or row.sha256.length()!=64:return {"ok":false}
		for character in row.sha256:
			if not "0123456789abcdef".contains(character):return {"ok":false}
		entries[row.path]={"kind":"image","size":int(row.bytes),"sha256":row.sha256}
		canonical_rows.append({"path":row.path,"kind":"image","bytes":int(row.bytes),"sha256":row.sha256})
	# Godot JSON parses numbers as doubles. Normalize the schema's integers before
	# canonical comparison; duplicate keys/alternate numeric spellings still fail.
	if JSON.stringify({"schemaVersion":1,"game":"board","files":canonical_rows},"",true)!=text:return {"ok":false}
	return {"ok":true,"entries":entries}

func prepare_board_media(snapshot: Dictionary) -> bool:
	if snapshot.size()!=4 or not snapshot.has_all(["ok","body","sha256","source"]) or snapshot.ok!=true or not snapshot.body is PackedByteArray or not snapshot.source in ["bundled","signed-program"]:return false
	if snapshot.body.is_empty() or snapshot.body.size()>MEDIA_INDEX_LIMIT:return false
	var hash:=HashingContext.new();hash.start(HashingContext.HASH_SHA256);hash.update(snapshot.body)
	if hash.finish().hex_encode()!=snapshot.sha256:return false
	var parsed:=parse_program_media(snapshot.body)
	if parsed.get("ok")!=true:return false
	var next:=_builtin_catalog.duplicate(true)
	for path in parsed.entries:
		var row: Dictionary=parsed.entries[path].duplicate()
		var builtin: Dictionary=_builtin_catalog.get(path,{})
		# A signed replacement must not seed old bundled pixels under a new SHA.
		if builtin.get("bundled")==true and builtin.get("kind")=="image" and builtin.get("size")==row.size and builtin.get("sha256")==row.sha256:row.bundled=true
		next[path]=row
	catalog=next;program_media_sha256=str(snapshot.sha256)
	return true

func resolve_image(ticket: String, path: String) -> void: _resolve(ticket, path, "image")
func resolve_audio(ticket: String, path: String) -> void: _resolve(ticket, path, "audio")
func resolve_video(ticket: String, path: String) -> void: _resolve(ticket, path, "video")

func _resolve(ticket: String, path: String, kind: String) -> void:
	var entry: Variant = catalog.get(path)
	if closed: return
	if not entry is Dictionary or entry.get("kind") != kind or queue.size() >= 512:
		_reply.call_deferred(ticket, {"ok":false,"error":"media_unavailable"}); return
	var digest := str(entry.get("sha256", ""))
	var limit := 512*1024*1024 if kind == "video" else 64*1024*1024
	if digest.length() != 64 or not digest.is_valid_hex_number(false) or int(entry.get("size", 0)) <= 0 or int(entry.size) > limit:
		_reply.call_deferred(ticket, {"ok":false,"error":"invalid_media"}); return
	var item: Dictionary={"ticket":ticket,"path":path,"sha256":digest,"size":int(entry.size)}
	# A new host can carry exact media seeds. Requests still require the pinned
	# catalog and publish the same verified user-cache callback as remote media.
	if entry.get("bundled",false)==true and kind=="image" and path.begins_with("images/") and not path.is_absolute_path() and not ":" in path and not "\\" in path and not ".." in path.split("/"):
		item.bundled_file="res://"+path
	queue.append(item)
	_pump()

func _pump() -> void:
	while not closed and active.size() < 4 and not queue.is_empty():
		var item: Dictionary = queue.pop_front()
		sequence += 1
		var id := sequence
		item.file = cache_root.path_join(item.sha256)
		active[id] = item
		var task := WorkerThreadPool.add_task(func():
			var valid := false
			var handle := FileAccess.open(item.file, FileAccess.READ)
			if handle:
				valid = handle.get_length() == item.size
				handle.close()
			if valid: valid = FileAccess.get_sha256(item.file) == item.sha256
			if not valid and item.has("bundled_file"):
				var source:=FileAccess.open(item.bundled_file,FileAccess.READ)
				if source:
					var bytes:=source.get_buffer(source.get_length()) if source.get_length()==int(item.size) else PackedByteArray()
					source.close()
					var hash:=HashingContext.new();hash.start(HashingContext.HASH_SHA256);hash.update(bytes)
					if bytes.size()==int(item.size) and hash.finish().hex_encode()==str(item.sha256):
						var temporary: String=str(item.file)+".seed-"+str(get_instance_id())+"-"+str(id)
						var output:=FileAccess.open(temporary,FileAccess.WRITE)
						if output:
							output.store_buffer(bytes);output.close()
							valid=FileAccess.get_sha256(temporary)==str(item.sha256) and DirAccess.rename_absolute(temporary,item.file)==OK
						if FileAccess.file_exists(temporary):DirAccess.remove_absolute(temporary)
			_cached.call_deferred(id, valid)
		)
		tasks.append(task)

func _cached(id: int, valid: bool) -> void:
	if closed or not active.has(id): return
	if valid: _finish(id, true); return
	var item: Dictionary = active[id]
	if native_download_backend==null and Engine.has_singleton("PoNativeSession"):
		native_download_backend=Engine.get_singleton("PoNativeSession").get("bridge")
	if native_download_backend!=null:
		item.partial=str(item.file)+".part-"+str(get_instance_id())+"-"+str(id)
		if FileAccess.file_exists(item.partial):DirAccess.remove_absolute(item.partial)
		item.native_id=str(get_instance_id())+"-"+str(id)
		if native_download_backend.call("download_begin",item.native_id,item.sha256,ProjectSettings.globalize_path(item.partial),item.size): network_requests+=1
		else: _finish(id,false)
		return
	if OS.get_name()=="iOS": _finish(id,false); return
	var request := HTTPRequest.new()
	request.use_threads = true
	request.timeout = 120
	request.max_redirects = 0
	request.body_size_limit = int(item.size)
	request.download_file = str(item.file) + ".part-" + str(id)
	item.request = request
	add_child(request)
	request.request_completed.connect(func(result: int, code: int, _headers: PackedStringArray, _body: PackedByteArray):
		if closed or not active.has(id): return
		if result != HTTPRequest.RESULT_SUCCESS or code != 200: _finish(id, false); return
		_verify_download(id,request.download_file)
	)
	network_requests+=1
	if request.request(BASE + str(item.sha256).left(2) + "/" + str(item.sha256),PackedStringArray(["User-Agent: "+CLIENT_UA])) != OK: _finish(id, false)

func _process(delta: float) -> void:
	poll_elapsed+=delta
	if poll_elapsed<0.1 or native_download_backend==null:return
	poll_elapsed=0
	for id in active.keys():
		if not active.has(id):continue
		var item: Dictionary=active[id]
		if not item.has("native_id") or item.get("verifying",false):continue
		var result: Variant=JSON.parse_string(native_download_backend.call("download_poll",item.native_id))
		if not result is Dictionary or result.get("state")=="failed":_finish(id,false)
		elif result.get("state")=="complete":
			item.verifying=true
			native_download_backend.call("download_forget",item.native_id)
			_verify_download(id,item.partial)

func _verify_download(id: int, filename: String) -> void:
	var item: Dictionary=active[id]
	item.partial=filename
	var task := WorkerThreadPool.add_task(func():
		var handle := FileAccess.open(filename, FileAccess.READ)
		var matches := handle != null and handle.get_length() == int(item.size)
		if handle: handle.close()
		if matches: matches = FileAccess.get_sha256(filename) == item.sha256
		_downloaded.call_deferred(id, matches)
	)
	tasks.append(task)

func _downloaded(id: int, valid: bool) -> void:
	if closed or not active.has(id): return
	var item: Dictionary = active[id]
	if valid:
		# Only replace a cache blob after exact size and SHA verification.
		valid = DirAccess.rename_absolute(item.partial, item.file) == OK
	_finish(id, valid)

func _finish(id: int, success: bool) -> void:
	var item: Dictionary = active[id]
	active.erase(id)
	if item.has("native_id"):native_download_backend.call("download_forget",item.native_id)
	if item.has("partial") and FileAccess.file_exists(item.partial):DirAccess.remove_absolute(item.partial)
	if item.has("request"):
		var request: HTTPRequest = item.request
		request.cancel_request()
		if FileAccess.file_exists(request.download_file): DirAccess.remove_absolute(request.download_file)
		request.queue_free()
	_reply(item.ticket, {"ok":true,"path":item.path,"file":ProjectSettings.globalize_path(item.file),"size":item.size,"sha256":item.sha256} if success else {"ok":false,"error":"media_download_failed"})
	for task in tasks.duplicate():
		if WorkerThreadPool.is_task_completed(task): WorkerThreadPool.wait_for_task_completion(task); tasks.erase(task)
	_pump()

func _reply(ticket: String, result: Dictionary) -> void:
	if not closed: resolved.emit(ticket, JSON.stringify(result))

func _exit_tree() -> void:
	closed = true
	for item in active.values():
		if item.has("request"): item.request.cancel_request()
		if item.has("native_id"):native_download_backend.call("download_forget",item.native_id)
	for task in tasks: WorkerThreadPool.wait_for_task_completion(task)
	queue.clear(); active.clear(); tasks.clear()
