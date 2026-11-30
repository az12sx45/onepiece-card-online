extends SceneTree
## Execute the real packed scripts without starting IOSServices, login or Stage.
## No entropy values, account values or credentials are written to diagnostics.
class OfflineDownloads extends RefCounted:
	var attempts:=0
	func download_begin(_id: String,_sha: String,_file: String,_bytes: int) -> bool:
		attempts+=1
		return false
	func download_forget(_id: String) -> void:pass

var report: Dictionary={"schemaVersion":1,"scope":"Actual packed scripts under desktop Godot; no iOS UIKit, phone, account, full gameplay or visual acceptance.","compiledRootExecuted":false,"assetPipelineTextureCallbacks":false,"physicalIOS":false,"entropyValuesLogged":false}
var report_path: String

func _initialize() -> void:
	call_deferred("_probe")

func _stop(code: int,phase: String) -> void:
	report.phase=phase
	report.passed=code==0
	var output:=FileAccess.open(report_path,FileAccess.WRITE)
	if output:output.store_string(JSON.stringify(report,"  ")+"\n");output.close()
	quit(code)

func _probe() -> void:
	var args:=OS.get_cmdline_user_args()
	if args.size()!=3:quit(2);return
	report_path=args[2]
	var input: Variant=JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	if not input is Dictionary or FileAccess.get_sha256(args[0])!=input.packSha256:
		_stop(2,"pack-authority-mismatch");return
	if not input.get("checkpoint") in ["full","root-only"]:
		_stop(2,"unknown-checkpoint");return
	report.checkpoint=input.checkpoint
	var isolated_identity: Variant=ProjectSettings.get_setting("application/config/name")
	if not ProjectSettings.load_resource_pack(args[0],true):
		_stop(2,"actual-pack-mount-failed");return
	if ProjectSettings.get_setting("application/config/name")!=isolated_identity:
		_stop(2,"isolated-project-identity-changed");return
	var packed_profile: Variant=JSON.parse_string(FileAccess.get_file_as_string("res://ios-board-program-v1.json"))
	report.sourceHostBuild=packed_profile.get("hostBuild",0) if packed_profile is Dictionary else 0
	for path in input.compiledScripts:
		var fact: Dictionary=input.compiledScripts[path]
		var body:=FileAccess.get_file_as_bytes(path)
		if body.size()!=int(fact.bytes) or FileAccess.get_sha256(path)!=fact.sha256 or body.slice(0,4).get_string_from_ascii()!="GDSC":
			_stop(2,"compiled-script-authority-mismatch");return
	report.compiledScripts=input.compiledScripts
	report.packSha256=input.packSha256
	var root_script:=ResourceLoader.load("res://ios_product_root.gd","GDScript",ResourceLoader.CACHE_MODE_IGNORE)
	if root_script is GDScript and root_script.can_instantiate():
		var chain: Array=[];var base: GDScript=root_script
		while base!=null and chain.size()<8:
			chain.append({"path":base.resource_path,"sourceLength":base.source_code.length()});base=base.get_base_script()
		report.rootScriptChain=chain
		var product: Object=root_script.new()
		report.rootDetached=product is Node and not product.is_inside_tree()
		report.rootReadyInvoked=product is Node and product.is_node_ready()
		if product is Node and report.rootDetached and not report.rootReadyInvoked and product.has_method("random_hex"):
			report.entropyClass=product.get("entropy").get_class()
			var unique: Dictionary={};var valid:=true
			for row in chain:
				if row.sourceLength!=0:valid=false
			for index in range(8):
				var sample: Variant=product.call("random_hex",32)
				if not sample is String or sample.length()!=64 or not sample.is_valid_hex_number(false):valid=false;break
				unique[sample]=true
			report.compiledRootExecuted=valid and unique.size()==8
			report.entropyCallCount=8
			report.entropyBytesPerCall=32
			unique.clear()
		if product is Node:
			var released: Dictionary={}
			for property in product.get_property_list():
				var value: Variant=product.get(property.name)
				if value is Node and value!=product and is_instance_valid(value) and value.get_parent()==null and not value.is_inside_tree():
					var id: int=value.get_instance_id()
					if not released.has(id):released[id]=true;value.free()
			report.detachedMemberNodesFreed=released.size()
		if product!=null:product.free()
	report.compiledRootScope="Exact compiled inherited method exercised; byte shape/distinctness is not a cryptographic-strength test. No _ready/Stage instance/game/login invoked."
	if not report.compiledRootExecuted:
		_stop(2,"actual-compiled-root-checkpoint-failed");return
	if input.checkpoint=="root-only":
		report.scope="Root-only checkpoint for actual tokenized script bytes; does not execute or accept host72 media/update/IPA/device gates."
		_stop(0,"root-only-complete");return
	if report.sourceHostBuild!=72:
		_stop(2,"full-checkpoint-requires-host72");return
	var resolver_script:=ResourceLoader.load("res://ios_assets.gd","GDScript",ResourceLoader.CACHE_MODE_IGNORE)
	var cache_script:=ResourceLoader.load("res://native_asset_cache.gd","GDScript",ResourceLoader.CACHE_MODE_IGNORE)
	if not resolver_script is GDScript or not cache_script is GDScript or not resolver_script.can_instantiate() or not cache_script.can_instantiate():
		_stop(2,"actual-image-pipeline-script-unavailable");return
	var downloads:=OfflineDownloads.new()
	var assets: Node=resolver_script.new();assets.set("native_download_backend",downloads);get_root().add_child(assets)
	var update_script:=ResourceLoader.load("res://ios_board_update.gd","GDScript",ResourceLoader.CACHE_MODE_IGNORE)
	if not update_script is GDScript or not update_script.can_instantiate():
		assets.free();_stop(2,"actual-program-resolver-unavailable");return
	var updates: Node=update_script.new();get_root().add_child(updates)
	updates.call("setup",JSON.parse_string(FileAccess.get_file_as_string("res://ios-board-program-v1.json")));updates.set("_next_check_ms",2147483647)
	var prepared: bool=updates.call("prepare_board")==true and assets.call("prepare_board_media",updates.call("read_media_index"))==true
	report.mediaIndexPrepared=prepared
	report.mediaIndexSha256=assets.get("program_media_sha256")
	if not prepared:
		updates.free();assets.free();_stop(2,"actual-verified-media-index-failed");return
	var cache: Node=cache_script.new();cache.set("native_backend_required",true);cache.set("native_backend",assets);get_root().add_child(cache)
	var published: Dictionary={};var failures: Array=[]
	cache.connect("asset_ready",func(path: String,texture: Texture2D):published[path]={"width":texture.get_width(),"height":texture.get_height(),"isImageTexture":texture is ImageTexture})
	cache.connect("asset_failed",func(path: String,error: int):failures.append({"path":path,"error":error}))
	for row in input.bundledAssets:cache.call("request",row.path)
	var deadline:=Time.get_ticks_msec()+15000
	while published.size()<input.bundledAssets.size() and failures.is_empty() and Time.get_ticks_msec()<deadline:
		await process_frame
	var good: bool=published.size()==input.bundledAssets.size() and failures.is_empty() and downloads.attempts==0 and int(assets.get("network_requests"))==0
	for path in published:
		if int(published[path].width)<=0 or int(published[path].height)<=0 or published[path].isImageTexture!=true:good=false
	report.assetPipelineTextureCallbacks=good
	report.artworkTextures=published
	report.assetFailures=failures
	report.networkFallbackAttempts=downloads.attempts
	report.assetScope="Actual compiled ios_assets PCK seed -> verified user blob -> actual compiled native_asset_cache PNG decoder -> ImageTexture -> asset_ready callback. Headless renderer, no screen appearance claim."
	cache.free();updates.free();assets.free()
	_stop(0 if good else 1,"complete" if good else "actual-image-pipeline-failed")
