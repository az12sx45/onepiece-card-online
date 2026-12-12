extends Control
var game: Control
var bridge: Object
var preferences: Dictionary = {"gameDisplayMode":"fullscreen","minimizeToTrayOnGameLaunch":false}
var installed_version: String = "iOS"
var native_game_id: String = ""
var board_updates: Node
var opfa_installer: Node
var opfa_http: Node
var opfa_origin := ""
var board_update_generation := 0
var board_program_checking := false
var board_opfa_checking := false
var board_revision := ""
var board_config: Dictionary = {}
var launcher_retry: Timer
var launcher_retry_button: Button
var launcher_reload_pending := false

func _ready() -> void:
	var backdrop := ColorRect.new()
	backdrop.color=Color("061722"); backdrop.mouse_filter=Control.MOUSE_FILTER_IGNORE
	add_child(backdrop); backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bridge=get_node("/root/IOSServices").bridge
	board_updates=preload("res://ios_board_update.gd").new()
	add_child(board_updates)
	board_updates.connect("changed",_board_state_changed)
	var config: Variant=JSON.parse_string(FileAccess.get_file_as_string("res://ios-board-program-v1.json"))
	if config is Dictionary:board_config=config
	board_updates.setup(board_config)
	opfa_installer = preload("res://ios_opfa_install.gd").new()
	add_child(opfa_installer)
	opfa_http = preload("res://ios_opfa_loopback.gd").new()
	add_child(opfa_http)
	opfa_origin = opfa_http.setup(opfa_installer)
	opfa_installer.changed.connect(_opfa_state_changed)
	opfa_installer.setup(bridge, str(board_config.get("publicKey", "")))
	_opfa_state_changed()
	resized.connect(_layout)
	launcher_retry = Timer.new()
	launcher_retry.wait_time = 0.5
	launcher_retry.timeout.connect(_try_show_launcher)
	add_child(launcher_retry)
	launcher_retry_button = Button.new()
	launcher_retry_button.name = "LauncherStartupRetry"
	launcher_retry_button.text = "正在開啟啟動器・點此重試"
	launcher_retry_button.custom_minimum_size = Vector2(240, 48)
	launcher_retry_button.pressed.connect(_try_show_launcher)
	add_child(launcher_retry_button)
	launcher_retry_button.set_anchors_and_offsets_preset(Control.PRESET_CENTER, Control.PRESET_MODE_MINSIZE)
	_show_launcher(true)

func _show_launcher(reload: bool) -> void:
	launcher_reload_pending = launcher_reload_pending or reload
	_try_show_launcher()

func _try_show_launcher() -> void:
	if is_instance_valid(game) or (bridge != null and not str(bridge.call("web_game_active")).is_empty()):
		_cancel_launcher_retry()
		return
	# The native bridge needs both an active scene and its key window.
	if bridge != null and bool(bridge.call("launcher_show", launcher_reload_pending)):
		_cancel_launcher_retry()
		return
	launcher_retry_button.show()
	if launcher_retry.is_stopped():
		launcher_retry.start()

func _cancel_launcher_retry() -> void:
	launcher_retry.stop()
	launcher_retry_button.hide()
	launcher_reload_pending = false

func _process(_delta: float) -> void:
	if bridge==null:return
	var batch: Variant=JSON.parse_string(bridge.call("launcher_requests"))
	if not batch is Array:return
	for request in batch:
		if not request is Dictionary:continue
		var args: Variant=request.get("args",{})
		if not args is Dictionary:args={}
		var result:=_request(str(request.get("method","")),args)
		bridge.call("launcher_reply",str(request.get("id","")),JSON.stringify(result))

func _request(method: String,args: Dictionary) -> Dictionary:
	if method in ["getNativeState","saveSession","clearSession"]:
		var value: Variant=JSON.parse_string(bridge.call("session_request",method,JSON.stringify(args)))
		if not value is Dictionary:return {"ok":false,"error":"secure storage unavailable"}
		if method=="getNativeState":
			installed_version=str(value.get("appVersion","iOS"))
			value.preferences=preferences;value.cacheRoot="iPhone App 儲存空間";value.freeBytes=null
			var board_state: Dictionary=board_updates.state()
			var media: Dictionary = opfa_installer.snapshot()
			media.checkingUpdate = board_opfa_checking
			board_state.opfa = media
			board_state.checkingUpdate = board_program_checking
			board_state.programRevision=board_revision
			board_state.appVersion=installed_version
			value.games={"marineford":_marineford_request("state"),"board":board_state,"card":{"status":"installed","hasInstalled":true,"removable":false,"onlineOnly":true,"installedVersion":"線上版","remoteVersion":"線上版"},"chess":{"status":"installed","hasInstalled":true,"removable":false,"onlineOnly":true,"installedVersion":"線上版","remoteVersion":"線上版"}}
		return value
	if method in ["installOpfa", "pauseOpfa"]:
		var session: Variant=JSON.parse_string(bridge.call("session_request","getNativeState","{}"))
		if not session is Dictionary or str(session.get("secret","")).is_empty():
			return {"ok":false,"error":"請先登入。"}
		if is_instance_valid(game):
			return {"ok":false,"error":"請先回到啟動器。"}
		if method=="installOpfa":
			if opfa_installer.status=="installed":
				_check_opfa_update()
				return {"ok":true}
			return {"ok":opfa_installer.install(),"error":"請等目前的素材檢查完成。"}
		return {"ok":opfa_installer.pause()}
	if method=="savePreferences":
		if args.get("gameDisplayMode","fullscreen")!="fullscreen":return {"ok":false,"error":"iPhone 使用系統管理的橫向全螢幕。"}
		return {"ok":true,"preferences":preferences}
	if method in ["installGame","cancelInstall","uninstallGame"] and args.get("gameId")=="marineford":
		return _marineford_request(method)
	if args.get("gameId")=="board" and method in ["installGame","cancelInstall","rollbackBoardProgram","checkBoardProgram","checkBoardProgramQa"]:
		return _board_request(method,args)
	if method=="launchGame":
		var target:=str(args.get("gameId",""))
		if not target in ["board","card","chess","marineford"]:return {"ok":false,"error":"無效的遊戲。"}
		var session: Variant=JSON.parse_string(bridge.call("session_request","getNativeState","{}"))
		if not session is Dictionary or str(session.get("secret","")).is_empty():return {"ok":false,"error":"請先登入"}
		var active:=str(bridge.call("web_game_active"))
		if not active.is_empty() and active!=target:return {"ok":false,"error":"請先回到原遊戲並按「結束遊戲」，再開另一款。"}
		if is_instance_valid(game) and native_game_id!=target:return {"ok":false,"error":"請先結束目前遊戲，再開另一款。"}
		if target!="board":
			if is_instance_valid(game):return {"ok":false,"error":"請先結束航海錄，再開另一款。"}
			if not bridge.call("web_game_open",target):
				return {"ok":false,"error":"遊戲無法開啟，請稍後再試。"}
			_cancel_launcher_retry()
			return {"ok":true}
		if not board_updates.prepare_board():return {"ok":false,"error":"請關閉並重新開啟 App，以回到可用的航海錄版本。"}
		var assets: Node=get_node("/root/IOSServices").assets
		if assets==null or not assets.call("prepare_board_media",board_updates.read_media_index()):
			board_updates.fail_board()
			return {"ok":false,"error":"遊戲圖片更新索引驗證失敗，請重新開啟 App 回到可用版本。"}
		_start_game.call_deferred(target);return {"ok":true}
	if method=="chooseCacheLocation":return {"ok":bool(bridge.call("open_settings")),"cacheRoot":"iPhone App 儲存空間","managedSandbox":true}
	if "Update" in method:return {"ok":true,"state":{"status":"unavailable","currentVersion":installed_version,"message":"iOS 測試版請透過 iloader 安裝新版；遊戲圖片會按需下載。","error":"iOS 測試版請透過 iloader 安裝新版。"}}
	return {"ok":false,"error":"此操作目前不適用於 iOS 航海錄測試版。"}

func _marineford_request(method: String) -> Dictionary:
	var result: Variant=JSON.parse_string(bridge.call("marineford_request",method))
	return result if result is Dictionary else {"ok":false,"status":"error","error":"素材儲存空間無法使用。"}

func _board_request(method: String,args: Dictionary) -> Dictionary:
	if method in ["installGame", "cancelInstall", "checkBoardProgram"]:
		var session: Variant = JSON.parse_string(bridge.call("session_request", "getNativeState", "{}"))
		if not session is Dictionary or str(session.get("secret", "")).is_empty():
			return {"ok":false, "error":"請先登入。"}
		if is_instance_valid(game) or not str(bridge.call("web_game_active")).is_empty():
			return {"ok":false, "error":"請先結束目前遊戲。"}
		if method == "cancelInstall":
			board_update_generation += 1
			var paused_program: bool = board_updates.cancel()
			var paused_opfa: bool = opfa_installer.pause()
			return {"ok":paused_program or paused_opfa}
		if board_program_checking or board_opfa_checking or board_updates.state().status == "downloading" or opfa_installer.status == "downloading":
			return {"ok":true}
		board_update_generation += 1
		board_program_checking = true
		board_opfa_checking = true
		_board_state_changed()
		_update_board_program.call_deferred(board_update_generation)
		_update_board_opfa.call_deferred(board_update_generation)
		return {"ok":true}
	if is_instance_valid(game):return {"ok":false,"error":"請先結束航海錄。"}
	if method=="checkBoardProgramQa":
		var invite: Variant=args.get("invite")
		if invite is String and board_updates.check_qa(invite):
			return {"ok":true}
		return {"ok":false,"error":"請確認測試邀請連結，並等目前的檢查完成後再試。"}
	var began: bool=board_updates.rollback() if method=="rollbackBoardProgram" else board_updates.install()
	return {"ok":true} if began else {"ok":false,"error":"目前沒有可套用的航海錄更新，請稍後再試。"}

func _board_install_allowed(generation: int) -> bool:
	if generation != board_update_generation or is_instance_valid(game) or not str(bridge.call("web_game_active")).is_empty():
		return false
	var session: Variant = JSON.parse_string(bridge.call("session_request", "getNativeState", "{}"))
	return session is Dictionary and not str(session.get("secret", "")).is_empty()

func _update_board_program(generation: int) -> void:
	await board_updates.refresh_for_install()
	if _board_install_allowed(generation) and board_updates.state().status == "update":
		board_updates.install()
	board_program_checking = false
	_board_state_changed()

func _update_board_opfa(generation: int) -> void:
	await opfa_installer.refresh_for_install()
	if _board_install_allowed(generation) and opfa_installer.status in ["missing", "paused", "error"]:
		opfa_installer.install()
	board_opfa_checking = false
	_board_state_changed()

func _board_state_changed() -> void:
	if bridge!=null:bridge.call("launcher_games_changed")

func board_program_preflight() -> bool:
	var script := load("res://native_battle_stage.gd") as GDScript
	if script==null or not script.can_instantiate():return false
	var stage: Variant=script.new()
	if not stage is Control:return false
	stage.free()
	if not board_updates.needs_full_preflight():return true
	for path: String in board_config.resourceLimits:
		if path.ends_with(".gdc"):
			var checked := ResourceLoader.load("res://"+path.trim_suffix(".gdc")+".gd","GDScript") as GDScript
			if checked==null or not checked.can_instantiate():return false
		elif path.ends_with(".gdshader"):
			var shader := ResourceLoader.load("res://"+path,"Shader") as Shader
			if shader==null or shader.code.is_empty():return false
	return true

func board_program_preflight_modules() -> String:
	var modules: Array[String] = []
	if board_updates.needs_full_preflight():
		for path: String in board_config.resourceLimits:
			if path.ends_with(".js"):modules.append(path.trim_suffix(".js"))
	return JSON.stringify(modules)

func board_program_failed() -> void:
	board_updates.fail_board()
	return_to_launcher()
	bridge.call("launcher_game_failed")

func board_program_ready(revision: String) -> void:
	if native_game_id!="board" or not is_instance_valid(game):return
	board_revision=revision.left(48)
	board_updates.confirm_board()
	_board_state_changed()

func _start_game(target: String="board") -> void:
	if is_instance_valid(game):return
	var scene := load("res://native-product.tscn") as PackedScene
	if scene==null or not scene.can_instantiate():
		board_updates.fail_board()
		bridge.call("launcher_game_failed")
		return
	game=scene.instantiate() as Control
	if game==null:
		board_updates.fail_board()
		bridge.call("launcher_game_failed")
		return
	_cancel_launcher_retry()
	bridge.call("launcher_hide")
	native_game_id=target
	add_child(game);game.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT);_layout()

func return_to_launcher() -> void:
	if is_instance_valid(game):game.queue_free()
	game=null
	native_game_id=""
	_show_launcher(false)

func _layout() -> void:
	if not is_instance_valid(game): return
	var area := Rect2(Vector2.ZERO,size)
	if OS.get_name()=="iOS":
		var safe := DisplayServer.get_display_safe_area()
		var inverse := get_viewport().get_final_transform().affine_inverse()
		if safe.size.x>0 and safe.size.y>0:
			area = (inverse * Rect2(safe)).intersection(area)
	game.position=area.position; game.size=area.size

func _opfa_state_changed() -> void:
	bridge.call("fighting_set_local_pack",opfa_origin,opfa_installer.served_catalog.version if opfa_installer.served_catalog != null else "",opfa_installer.served_ready)
	_board_state_changed()

func _check_opfa_update() -> void:
	if not await opfa_installer.check_for_update() and opfa_installer.status == "installed":
		opfa_installer.install()
