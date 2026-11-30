extends Control
## Isolated QA caller, no IOSServices, login, game bootstrap, keys or artwork.
var bridge:Object
var observer:Object
var binding:Dictionary={}
var checks:Array=[]
var events:Array=[]
var snapshots:Dictionary={}
var phase:="starting"
var frames:=0
var original_id:int
var ready_count:=0
var closed_count:=0
var error_seen:=false
var baseline_child_count:=0
var background:ColorRect
var label:Label
var provider_version:=""

func _process(_delta:float)->void:frames+=1
func check(id:String,condition:bool)->void:checks.append({"id":id,"passed":condition})
func save_json(path:String,value:Dictionary)->void:
	var temporary:=path+".tmp";var file:=FileAccess.open(temporary,FileAccess.WRITE)
	if file==null:return
	file.store_string(JSON.stringify(value,"  ")+"\n");file.flush();file.close();DirAccess.rename_absolute(temporary,path)
func snapshot(capture:bool=false)->Dictionary:
	var value:Variant=JSON.parse_string(observer.call("snapshot",capture))
	return value if value is Dictionary else {}
func set_phase(value:String)->void:
	phase=value;label.text="iOS native UI QA — "+value
	save_json("user://sim-ui-state.json",{"phase":phase,"frames":frames})
func poll_events()->void:
	var batch:Variant=JSON.parse_string(bridge.call("fighting_poll",JSON.stringify(binding)))
	if not batch is Array:error_seen=true;check("native-poll-json-array",false);return
	for event in batch:
		var typed:bool=event is Dictionary and event.get("protocol")==1 and event.get("eventId")==binding.eventId and event.get("matchId")==binding.matchId and event.get("nonce")==binding.nonce and event.get("data") is Dictionary
		check("actual-native-event-binding-"+str(events.size()),typed)
		if not typed:error_seen=true;continue
		var kind:String=str(event.get("type",""));events.append({"type":kind,"bindingMatched":true})
		if kind=="ready":
			ready_count+=1;provider_version=str(event.data.get("providerVersion",""))
			check("typed-ready-locale-and-provider",event.data.get("locale")=="zh-TW" and provider_version.length()>0 and provider_version.length()<=128)
		elif kind=="closed":
			closed_count+=1;check("native-generated-close-reason",event.data.get("reason")=="board-close")
		elif kind=="error":error_seen=true;events[-1].code=str(event.data.get("code","unknown"))
		elif kind in ["match-started","match-result"]:error_seen=true;check("no-gameplay-input-or-result-requested",false)
func finish()->void:
	var passed:=not error_seen
	for row in checks:passed=passed and row.passed
	background.color=Color("0b5030") if passed else Color("7d1327")
	set_phase("passed" if passed else "failed")
	var report:={"schemaVersion":1,"status":"ACTUAL_IOS_GODOT_NATIVE_UIKIT_VIEWER_LIFECYCLE_PASS" if passed else "ACTUAL_IOS_GODOT_NATIVE_UIKIT_VIEWER_LIFECYCLE_FAIL","passed":passed,"checks":checks,"events":events,"snapshots":snapshots,"providerVersionObserved":provider_version,"readyCount":ready_count,"closedCount":closed_count,"godotFrames":frames,"sameOriginalGodotNode":get_instance_id()==original_id,"godotJsLoaded":false,"fullBoardOrAccountInvoked":false,"characterLockUsed":false,"matchResultSynthesized":false,"sessionOrNonceValuesLogged":false,"scope":"Real simulator Godot GDScript→unchanged V8 native→fixed HTTPS original viewer. UIKit inspection is read-only; no engine/JS injection. Not complete Board, original match, online or physical phone/save acceptance."}
	save_json("user://sim-ui-result.json",report)
	print("PO_SIM_UI_RESULT "+JSON.stringify({"passed":passed,"checks":checks.size(),"ready":ready_count,"closed":closed_count}))
func _ready()->void:
	original_id=get_instance_id();background=ColorRect.new();background.color=Color("11243d");background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT);add_child(background)
	label=Label.new();label.position=Vector2(32,32);label.add_theme_font_size_override("font_size",28);add_child(label)
	call_deferred("run_probe")
func run_probe()->void:
	set_phase("waiting-for-native")
	await get_tree().create_timer(2.0).timeout
	check("running-actual-ios",OS.has_feature("ios"));check("native-class-registered",ClassDB.class_exists("PoIOSBridge"));check("read-only-inspector-registered",ClassDB.class_exists("PoFightingUIKitQA"))
	if not ClassDB.class_exists("PoIOSBridge") or not ClassDB.class_exists("PoFightingUIKitQA"):error_seen=true;finish();return
	bridge=ClassDB.instantiate("PoIOSBridge");observer=ClassDB.instantiate("PoFightingUIKitQA")
	check("native-available",bridge.call("fighting_available")==true)
	snapshots.before=snapshot(true);baseline_child_count=int(snapshots.before.get("rootChildCount",-1))
	check("original-root-baseline-captured",snapshots.before.get("baselineCaptured")==true)
	set_phase("before");await get_tree().create_timer(3.0).timeout
	var request:={"protocol":1,"eventId":"ios-simulator-ui-qa","matchId":"sim-ui-1","role":"host","mode":"versusCpu","roomCode":null,"p1":{"playerId":"qa-human","name":"Simulator human","controller":"human"},"p2":{"playerId":"qa-cpu","name":"Simulator CPU","controller":"cpu"}}
	var opening:Variant=JSON.parse_string(bridge.call("fighting_open",JSON.stringify(request)))
	check("native-opening-accepted",opening is Dictionary and opening.get("opened")==true and opening.get("nonce") is String and not opening.nonce.is_empty())
	if not opening is Dictionary or opening.get("opened")!=true:error_seen=true;finish();return
	binding={"protocol":1,"eventId":request.eventId,"matchId":request.matchId,"nonce":opening.nonce};set_phase("opening")
	var deadline:=Time.get_ticks_msec()+35000
	while ready_count==0 and not error_seen and closed_count==0 and Time.get_ticks_msec()<deadline:
		poll_events();await get_tree().create_timer(0.1).timeout
	check("actual-typed-ready-received",ready_count==1 and not error_seen and closed_count==0)
	if ready_count==1 and not error_seen and closed_count==0:
		snapshots.ready=snapshot();var state:Dictionary=snapshots.ready
		for key in ["sameWindow","sameRootController","sameRootView","originalViewStillInWindow","initialSubviewsStillAttached","fightingChildParentIsRoot","fightingSurfaceInRootView","entryIsExactFixedURL"]:check("ready-"+key,state.get(key)==true)
		check("no-new-presented-controller",state.get("presentedController")==false)
		check("one-child-overlay",int(state.get("fightingChildCount",0))==1 and int(state.get("rootChildCount",-1))==baseline_child_count+1)
		check("one-nonpersistent-webview",int(state.get("fightingWebViewCount",0))==1 and state.get("websiteDataStorePersistent") is bool and state.websiteDataStorePersistent==false)
		set_phase("ready");await get_tree().create_timer(5.0).timeout;poll_events()
	var close_result:Variant=JSON.parse_string(bridge.call("fighting_close",JSON.stringify(binding)));check("actual-native-close-accepted",close_result is Dictionary and close_result.get("closed")==true)
	poll_events();await get_tree().process_frame;await get_tree().process_frame
	check("actual-closed-ledger-event",closed_count==1);check("native-inactive-after-close",bridge.call("fighting_active")==false)
	snapshots.after=snapshot();var after:Dictionary=snapshots.after
	for key in ["sameWindow","sameRootController","sameRootView","originalViewStillInWindow","initialSubviewsStillAttached"]:check("after-"+key,after.get(key)==true)
	check("child-and-webview-detached-before-closed",int(after.get("fightingChildCount",-1))==0 and int(after.get("fightingWebViewCount",-1))==0 and int(after.get("rootChildCount",-1))==baseline_child_count)
	check("godot-original-node-still-live",get_instance_id()==original_id and is_inside_tree() and frames>5)
	set_phase("closed");await get_tree().create_timer(3.0).timeout;finish()
func _exit_tree()->void:
	if bridge!=null and not binding.is_empty():bridge.call("fighting_close",JSON.stringify(binding))
