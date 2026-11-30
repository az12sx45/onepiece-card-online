extends SceneTree
## Real Godot/RSA/PCK tests with a generated in-memory fixture key only.
## Never reads or writes the formal signing key, real account or player store.
class OfflineDownloads extends RefCounted:
	var attempts:=0
	func download_begin(_id:String,_sha:String,_file:String,_bytes:int)->bool:attempts+=1;return false
	func download_forget(_id:String)->void:pass
class FixtureBridge extends RefCounted:
	func session_request(_method:String,_args:String)->String:return '{"secret":"synthetic-fixture-only"}'
	func web_game_active()->String:return ""
class FailedUpdate extends Node:
	var failed:=false
	func prepare_board()->bool:return true
	func read_media_index()->Dictionary:return {"ok":false}
	func fail_board()->void:failed=true
class FailedAssets extends Node:
	func prepare_board_media(_snapshot:Dictionary)->bool:return false
class FixtureServices extends Node:
	var assets:Node

const INDEX:="native-media-index.json"
const STORE:="user://po-ios-board-program/fixture-media"
var rows:Array=[]
var phase:String
var report_path:String
var media_path:="images/board/fixture.png"
var builtin_row:Dictionary

func check(id:String,observed:bool)->void:rows.append({"id":id,"passed":observed})
func hash_bytes(body:PackedByteArray)->String:
	var hash:=HashingContext.new();hash.start(HashingContext.HASH_SHA256);hash.update(body);return hash.finish().hex_encode()
func write_file(path:String,body:PackedByteArray)->void:
	DirAccess.make_dir_recursive_absolute(path.get_base_dir());var file:=FileAccess.open(path,FileAccess.WRITE);file.store_buffer(body);file.close()
func body_for(files:Array)->PackedByteArray:return (JSON.stringify({"schemaVersion":1,"game":"board","files":files},"",true)+"\n").to_utf8_buffer()
func image_body(width:int,height:int)->PackedByteArray:
	var image:=Image.create(width,height,false,Image.FORMAT_RGBA8);image.fill(Color(1,0,0,1));return image.save_png_to_buffer()
func configuration(key:CryptoKey)->Dictionary:
	return {"hostBuild":72,"platform":"ios","base":"isolated-fixture-base","qaVersion":"Fixture72","bundledVersion":"Fixture base","publicKey":key.save_to_string(true),"resourceLimits":{INDEX:2*1024*1024},"manifestUrl":"https://game-assets.rihdi.tw/ios/board-program/v1/host-72/release.json","blobBaseUrl":"https://game-assets.rihdi.tw/ios/board-program/v1/host-72/blobs/","storeRoot":STORE}
func envelope(key:CryptoKey,body:PackedByteArray)->PackedByteArray:
	var manifest:={"schema":1,"game":"board","platform":"ios","hostBuild":72,"base":"isolated-fixture-base","sequence":1,"version":"Fixture1","files":[{"path":INDEX,"bytes":body.size(),"sha256":hash_bytes(body)}]}
	var raw:=JSON.stringify(manifest,"",true).to_utf8_buffer();var signed:="PO-IOS-BOARD-PROGRAM-V1\n".to_utf8_buffer();signed.append_array(raw)
	var hash:=HashingContext.new();hash.start(HashingContext.HASH_SHA256);hash.update(signed)
	var signature:=Crypto.new().sign(HashingContext.HASH_SHA256,hash.finish(),key)
	return JSON.stringify({"manifest":Marshalls.raw_to_base64(raw),"signature":Marshalls.raw_to_base64(signature)},"",true).to_utf8_buffer()

func _initialize()->void:call_deferred("run_test")
func finish()->void:
	var good:=true
	for row in rows:good=good and row.passed
	var report:={"schemaVersion":1,"phase":phase,"passed":good,"checks":rows,"formalSigningKeyUsed":false,"fixturePrivateKeyWrittenOrLogged":false,"realAccountOrSaveUsed":false,"physicalIOS":false,"linkedIPA":false,"scope":"Actual Godot4.7.2 RSA verification, fixed-target config, PCK mounting, catalog parsing, host failure gate and PNG cache decode using isolated fixtures only."}
	write_file(report_path,(JSON.stringify(report,"  ")+"\n").to_utf8_buffer());quit(0 if good else 1)

func run_test()->void:
	var args:=OS.get_cmdline_user_args();if args.size()!=2:quit(2);return
	phase=args[0];report_path=args[1]
	# Generated key exists only in this process. No real public/private key is read.
	var key:=Crypto.new().generate_rsa(2048)
	if key==null:check("fixture-rsa-generation",false);finish();return
	var base_pixels:=image_body(3,2)
	builtin_row={"path":media_path,"kind":"image","bytes":base_pixels.size(),"sha256":hash_bytes(base_pixels)}
	write_file("res://"+media_path,base_pixels)
	write_file("res://ios-media.json",JSON.stringify({media_path:{"kind":"image","size":base_pixels.size(),"sha256":hash_bytes(base_pixels),"bundled":true}},"",true).to_utf8_buffer())
	write_file("res://"+INDEX,body_for([builtin_row]))
	var resolver:Node=load("res://ios_assets.gd").new();var downloads:=OfflineDownloads.new();resolver.set("native_download_backend",downloads);resolver.set("cache_root","user://fixture-media/blobs");get_root().add_child(resolver)
	var transport_script:GDScript=load("res://ios_board_transport.gd")
	var config:=configuration(key)
	for case in [{"id":"host72-exact-json-allowed","build":72,"platform":"ios","target":INDEX,"limit":2*1024*1024,"accept":true},{"id":"host71-json-rejected","build":71,"platform":"ios","target":INDEX,"limit":1024,"accept":false},{"id":"android-json-rejected","build":72,"platform":"android","target":INDEX,"limit":1024,"accept":false},{"id":"generic-json-rejected","build":72,"platform":"ios","target":"other.json","limit":1024,"accept":false},{"id":"oversize-index-limit-rejected","build":72,"platform":"ios","target":INDEX,"limit":2*1024*1024+1,"accept":false}]:
		var candidate:=config.duplicate(true);candidate.hostBuild=case.build;candidate.platform=case.platform;candidate.resourceLimits={case.target:case.limit}
		var transport:Node=transport_script.new();check(case.id,bool(transport.call("configure",candidate))==case.accept);transport.free()
	check("canonical-valid-index",resolver.call("parse_program_media",body_for([builtin_row])).get("ok")==true)
	for bad in ["../x.png","images/../x.png","images//x.png","images/.hidden.png","images/x.png?x=1","https://evil/x.png","file:///x.png","images/x.svg","images/X.png"]:
		var row:=builtin_row.duplicate();row.path=bad;check("path-reject-"+bad,resolver.call("parse_program_media",body_for([row])).get("ok")!=true)
	for field in ["url","file","bundled","unknown"]:
		var row:=builtin_row.duplicate();row[field]=true;check("unknown-row-"+field,resolver.call("parse_program_media",body_for([row])).get("ok")!=true)
	for bad in [true,0,-1,64*1024*1024+1,1.5]:
		var row:=builtin_row.duplicate();row.bytes=bad;check("bad-byte-count-"+str(bad),resolver.call("parse_program_media",body_for([row])).get("ok")!=true)
	for bad in ["audio","video","",true]:
		var row:=builtin_row.duplicate();row.kind=bad;check("bad-kind-"+str(bad),resolver.call("parse_program_media",body_for([row])).get("ok")!=true)
	for bad in ["","a".repeat(63),"a".repeat(65),"A".repeat(64),"g".repeat(64),true]:
		var row:=builtin_row.duplicate();row.sha256=bad;check("bad-sha-shape-"+str(rows.size()),resolver.call("parse_program_media",body_for([row])).get("ok")!=true)
	var too_many:Array=[];too_many.resize(4097);too_many.fill(builtin_row)
	check("row-count-bound",resolver.call("parse_program_media",body_for(too_many)).get("ok")!=true)
	var oversized:=PackedByteArray();oversized.resize(2*1024*1024+1)
	check("raw-index-byte-bound",resolver.call("parse_program_media",oversized).get("ok")!=true)
	var wrong_top:={"schemaVersion":1,"game":"other","files":[]}
	check("wrong-game-rejected",resolver.call("parse_program_media",JSON.stringify(wrong_top,"",true).to_utf8_buffer()).get("ok")!=true)
	check("duplicate-image-path-rejected",resolver.call("parse_program_media",body_for([builtin_row,builtin_row])).get("ok")!=true)
	var duplicate:='{\"files\":[],\"game\":\"board\",\"game\":\"board\",\"schemaVersion\":1}'
	check("duplicate-json-field-rejected",resolver.call("parse_program_media",duplicate.to_utf8_buffer()).get("ok")!=true)
	var updater:Node=load("res://ios_board_update.gd").new();get_root().add_child(updater);updater.call("setup",config);updater.set("_next_check_ms",2147483647)
	check("unprepared-index-unavailable",updater.call("read_media_index").get("ok")!=true)
	check("base-prepared",updater.call("prepare_board")==true)
	var base_snapshot:Dictionary=updater.call("read_media_index")
	check("base-row-hash-reread",base_snapshot.get("ok")==true and base_snapshot.get("source")=="bundled")
	check("base-catalog-applied",resolver.call("prepare_board_media",base_snapshot)==true)
	var wrong_snapshot:=base_snapshot.duplicate();wrong_snapshot.sha256="0".repeat(64)
	check("snapshot-body-hash-reread",resolver.call("prepare_board_media",wrong_snapshot)==false)
	check("matching-builtin-seed-preserved",resolver.get("catalog")[media_path].get("bundled")==true)
	if phase=="rollback-readback":
		check("previous-failed-active-restored-base",updater.get("_disk").active=="" and updater.get("_disk").pending=="")
		resolver.free();updater.free();finish();return
	var new_pixels:=image_body(5,4);var new_row:=builtin_row.duplicate();new_row.bytes=new_pixels.size();new_row.sha256=hash_bytes(new_pixels)
	var index_body:=body_for([new_row])
	if phase=="invalid-catalog":
		var invalid:={"schemaVersion":1,"game":"board","files":[new_row],"url":"https://evil.invalid"};index_body=(JSON.stringify(invalid,"",true)+"\n").to_utf8_buffer()
	var raw_envelope:=envelope(key,index_body);var transport:Node=updater.get("_transport")
	check("real-rsa-envelope-verifies",transport.call("verify_envelope",raw_envelope).has("manifest"))
	var altered:Dictionary=JSON.parse_string(raw_envelope.get_string_from_utf8());var signature:=Marshalls.base64_to_raw(altered.signature);signature[0]^=1;altered.signature=Marshalls.raw_to_base64(signature)
	check("real-rsa-bad-signature-rejected",transport.call("verify_envelope",JSON.stringify(altered,"",true).to_utf8_buffer()).get("error")=="invalid_signature")
	var encoded:=Marshalls.raw_to_base64(raw_envelope);var index_sha:=hash_bytes(index_body)
	var disk:Dictionary=updater.get("_disk");disk.highWater=1;disk.active=encoded;disk.previous="";disk.pending="";disk.trial=false;updater.set("_disk",disk)
	write_file(STORE+"/cas/"+index_sha,"corrupt".to_utf8_buffer())
	check("corrupt-signed-row-cas-rejected",updater.call("_prepare_overlay",encoded,false)==ERR_INVALID_DATA)
	write_file(STORE+"/cas/"+index_sha,index_body);updater.set("_prepared",false)
	check("real-signed-pck-mount",updater.call("prepare_board")==true)
	var snapshot:Dictionary=updater.call("read_media_index")
	check("active-rsa-row-size-sha-reread",snapshot.get("ok")==true and snapshot.get("source")=="signed-program" and snapshot.get("body")==index_body)
	if phase=="invalid-catalog":
		check("signed-but-invalid-index-rejected",resolver.call("prepare_board_media",snapshot)==false)
		updater.call("fail_board");check("failed-index-keeps-base-and-restart-boundary",updater.get("_disk").active=="" and updater.get("_blocked_until_restart")==true and updater.call("read_media_index").get("ok")!=true)
	else:
		check("signed-replacement-catalog-applied",resolver.call("prepare_board_media",snapshot)==true)
		check("new-sha-never-seeds-old-builtin",resolver.get("catalog")[media_path].get("bundled",false)==false)
		write_file("user://fixture-media/blobs/"+new_row.sha256,new_pixels)
		var cache:Node=load("res://native_asset_cache.gd").new();cache.set("native_backend_required",true);cache.set("native_backend",resolver);get_root().add_child(cache)
		var textures:Dictionary={};var failed:Array=[]
		cache.connect("asset_ready",func(path:String,texture:Texture2D):textures[path]={"width":texture.get_width(),"height":texture.get_height()})
		cache.connect("asset_failed",func(path:String,error:int):failed.append({"path":path,"error":error}))
		cache.call("request",media_path);var deadline:=Time.get_ticks_msec()+10000
		while not textures.has(media_path) and failed.is_empty() and Time.get_ticks_msec()<deadline:await process_frame
		check("signed-new-sha-reaches-real-png-texture",textures.get(media_path,{}).get("width")==5 and textures.get(media_path,{}).get("height")==4 and downloads.attempts==0)
		cache.free();updater.set("_mounted",Marshalls.raw_to_base64(JSON.stringify(altered,"",true).to_utf8_buffer()))
		check("active-rsa-authority-reverified-not-caller-asserted",updater.call("read_media_index").get("ok")!=true)
		updater.set("_mounted",encoded);updater.call("fail_board");check("failed-active-rolls-back-next-process",updater.get("_disk").active=="" and updater.get("_blocked_until_restart")==true)
	# Exercise the real host failure branch without running _ready/login/Stage.
	var service:=FixtureServices.new();service.name="IOSServices";service.assets=FailedAssets.new();get_root().add_child(service)
	var host:=Control.new();get_root().add_child(host);host.set_script(load("res://ios_host.gd"));host.set("bridge",FixtureBridge.new());var failing:=FailedUpdate.new();host.set("board_updates",failing)
	var response:Dictionary=host.call("_request","launchGame",{"gameId":"board"})
	check("actual-host-refuses-stage-and-fails-invalid-index",response.get("ok")==false and failing.failed and host.get("game")==null)
	host.free();failing.free();service.assets.free();service.free();resolver.free();updater.free();finish()
