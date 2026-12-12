extends Node
## Loopback-only read service for the isolated fighting WKWebView.

const ENTRY := "/board-fighting/index.html"
const ENTRY_CSP := "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob: 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' https://0.peerjs.com wss://0.peerjs.com; worker-src 'self'; font-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'"
const ICE_URL := "https://onepiece-card-online.onrender.com/board-fighting/ice"
const REQUEST_LIMIT := 8192
const CONNECTION_LIMIT := 32
const STREAM_SIZE := 64 * 1024

var installer: Node
var server := TCPServer.new()
var connections: Array[Dictionary] = []
var port := 0

func setup(source: Node) -> String:
	installer = source
	if server.listen(0, "127.0.0.1") != OK:
		return ""
	port = server.get_local_port()
	return "http://127.0.0.1:" + str(port)

func _process(_delta: float) -> void:
	while server.is_connection_available():
		var peer := server.take_connection()
		if connections.size() >= CONNECTION_LIMIT:
			peer.disconnect_from_host()
		else:
			connections.append({"peer":peer,"header":PackedByteArray(),"pending":PackedByteArray(),"deadline":Time.get_ticks_msec()+20000})
	for index in range(connections.size() - 1, -1, -1):
		if not _tick_client(connections[index]):
			connections[index].peer.disconnect_from_host()
			connections.remove_at(index)

func _tick_client(state: Dictionary) -> bool:
	var peer: StreamPeerTCP = state.peer
	peer.poll()
	if peer.get_status() != StreamPeerTCP.STATUS_CONNECTED or Time.get_ticks_msec() > state.deadline:
		return false
	if state.get("awaiting_ice",false):
		return true
	if not state.has("finished"):
		var count := mini(peer.get_available_bytes(), REQUEST_LIMIT)
		if count == 0:
			return true
		var incoming := peer.get_partial_data(count)
		if incoming[0] != OK:
			return false
		state.header.append_array(incoming[1])
		if state.header.size() > REQUEST_LIMIT:
			return false
		var text: String = state.header.get_string_from_ascii()
		if text.find("\r\n\r\n") < 0:
			return true
		_handle(state,text.get_slice("\r\n\r\n",0))
	if state.pending.is_empty() and state.get("remaining",0) > 0:
		state.pending = state.file.get_buffer(mini(STREAM_SIZE,state.remaining))
		if state.pending.is_empty():
			return false
		state.remaining -= state.pending.size()
	if state.pending.is_empty():
		return false
	var written := peer.put_partial_data(state.pending)
	if written[0] != OK:
		return false
	if written[1] > 0:
		state.pending = state.pending.slice(written[1])
		state.deadline = Time.get_ticks_msec() + 20000
	return true

func _reply(state: Dictionary, code: int, label: String, fields: Dictionary = {}, body: PackedByteArray = PackedByteArray()) -> void:
	var message := "HTTP/1.1 %d %s\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" % [code,label]
	if not fields.has("Content-Length"):
		fields["Content-Length"] = body.size()
	for name: String in fields:
		message += "%s: %s\r\n" % [name,str(fields[name])]
	state.pending = (message + "\r\n").to_ascii_buffer()
	state.pending.append_array(body)
	state.finished = true

func _handle(state: Dictionary, text: String) -> void:
	var lines := text.split("\r\n")
	var request := lines[0].split(" ",false)
	if request.size() != 3 or request[2] != "HTTP/1.1":
		_reply(state,400,"Bad Request")
		return
	var method := request[0]
	var target := request[1]
	if method not in ["GET","HEAD"]:
		_reply(state,405,"Method Not Allowed",{"Allow":"GET, HEAD"})
		return
	var headers := {}
	for line in lines.slice(1):
		var sep := line.find(":")
		if sep < 1:
			_reply(state,400,"Bad Request")
			return
		var key := line.left(sep).to_lower()
		if headers.has(key):
			_reply(state,400,"Bad Request")
			return
		headers[key] = line.substr(sep+1).strip_edges()
	if headers.get("host") != "127.0.0.1:" + str(port):
		_reply(state,400,"Bad Request")
		return
	if target == "/board-fighting/ice" and method == "GET" and bool(installer.bridge.call("fighting_online_active")):
		_fetch_ice(state)
		return
	if installer.served_catalog == null:
		_reply(state,503,"Service Unavailable")
		return
	var resource: Variant = installer.served_catalog.resources.get(target)
	if not resource is Dictionary:
		_reply(state,404,"Not Found")
		return
	if not installer.served_ready:
		_reply(state,503,"Service Unavailable")
		return
	var file := FileAccess.open(installer.asset_path(resource.sha256), FileAccess.READ)
	var size := int(resource.bytes)
	if file == null or file.get_length() != size:
		_reply(state,503,"Service Unavailable")
		return
	var tag := '"' + str(resource.sha256) + '"'
	var reply_headers := {"Content-Type":str(resource.contentType),"ETag":tag,"Accept-Ranges":"bytes"}
	if target == ENTRY:
		reply_headers["Content-Security-Policy"] = ENTRY_CSP
	if target == ENTRY and not installer.served_catalog.local_entry.is_empty():
		# Keep the signed disk object unchanged. Its only formerly remote CSS URL stays on loopback.
		var body := FileAccess.get_file_as_bytes(installer.served_catalog.local_entry)
		reply_headers.erase("ETag")
		reply_headers.erase("Accept-Ranges")
		reply_headers["Content-Length"] = body.size()
		_reply(state,200,"OK",reply_headers,body if method=="GET" else PackedByteArray())
		return
	var first := 0
	var last := size - 1
	var partial := false
	if headers.has("range") and headers.get("if-range",tag) == tag:
		var value: String = headers.range
		var pattern := RegEx.create_from_string("^bytes=([0-9]{0,12})-([0-9]{0,12})$")
		var span := pattern.search(value)
		if span == null or (span.get_string(1).is_empty() and span.get_string(2).is_empty()):
			_reply(state,416,"Range Not Satisfiable",{"Content-Range":"bytes */" + str(size)})
			return
		if span.get_string(1).is_empty():
			first = maxi(0,size-int(span.get_string(2)))
		else:
			first = int(span.get_string(1))
			if not span.get_string(2).is_empty():
				last = mini(last,int(span.get_string(2)))
		if first > last:
			_reply(state,416,"Range Not Satisfiable",{"Content-Range":"bytes */" + str(size)})
			return
		partial = true
		reply_headers["Content-Range"] = "bytes %d-%d/%d" % [first,last,size]
	reply_headers["Content-Length"] = last-first+1
	_reply(state,206 if partial else 200,"Partial Content" if partial else "OK",reply_headers)
	if method != "HEAD":
		file.seek(first)
		state.file = file
		state.remaining = last-first+1

func _exit_tree() -> void:
	for state in connections:
		state.peer.disconnect_from_host()
	server.stop()

func _fetch_ice(state: Dictionary) -> void:
	var fetch := HTTPRequest.new()
	fetch.timeout = 12.0
	fetch.body_size_limit = 65536
	fetch.max_redirects = 0
	add_child(fetch)
	state.awaiting_ice = true
	fetch.request_completed.connect(func(result: int, code: int, _headers: PackedStringArray, payload: PackedByteArray) -> void:
		state.awaiting_ice = false
		if result == HTTPRequest.RESULT_SUCCESS and code == 200 and bool(installer.bridge.call("fighting_online_active")):
			_reply(state,200,"OK",{"Content-Type":"application/json"},payload)
		else:
			_reply(state,503,"Service Unavailable")
		fetch.queue_free()
	)
	if fetch.request(ICE_URL,["Accept: application/json"]) != OK:
		state.awaiting_ice = false
		_reply(state,503,"Service Unavailable")
		fetch.queue_free()
