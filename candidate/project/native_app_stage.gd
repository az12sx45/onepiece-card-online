extends Control
## Native scene ownership for integration; production account/save/network entry
## is not provided by this stage or by the fixture-based probe beneath it.
signal map_command_json(value: String)
signal helm_command_json(value: String)
signal map_controls_visibility_changed
signal board_dice_finished(id: String, result: int, error: String)
signal modal_command(key: String)
signal audio_unlock_requested
signal ui_control_activated(value: String)

func report_cpu_diagnostic(value: String) -> void:
	print("[PO_CPU] ", value)

func report_native_perf(area: String, milliseconds: float) -> void:
	if milliseconds>=40:print("[PO_PERF] ",JSON.stringify({"area":area,"ms":milliseconds}))

# Keep these adapters in the Board stage so existing mobile hosts can deliver
# them through their Board-only resource profile. The bundled controls retain
# their command handlers, layout and optional art.
class GuardedBossPanel extends "res://native_boss_mechanics.gd":
	var battle_stage: Control
	var disarm_button: Button
	func _render() -> void:
		super._render()
		if not is_instance_valid(disarm_button) or disarm_button.get_parent()!=content:
			disarm_button=Button.new();disarm_button.text="解除炸藥岩（取代本次攻擊）"
			disarm_button.custom_minimum_size.y=52;disarm_button.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
			content.add_child(disarm_button);battle_view._button_art(disarm_button)
			disarm_button.pressed.connect(func():battle_stage.request_zephyr_disarm())
		content.move_child(disarm_button,0)
		refresh_disarm()
	func refresh_disarm() -> void:
		if not is_instance_valid(disarm_button):return
		var source: Dictionary=battle_stage.view.model.get("battle",{})
		var mechanic: Dictionary=(source.get("postgameBossMechanic") if source.get("postgameBossMechanic") is Dictionary else {})
		disarm_button.visible=mechanic.get("key","")=="postgame_zephyr"
		disarm_button.disabled=not battle_stage.can_zephyr_disarm()

class GuardedBossPrompt extends "res://native_boss_prompt_stage.gd":
	var battle_stage: Control
	var cancel_button: Button
	func _build() -> void:
		super._build()
		cancel_button=Button.new();cancel_button.text="暫不挑戰／回地圖"
		cancel_button.custom_minimum_size=Vector2(160,40);cancel_button.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;cancel_button.add_theme_font_size_override("font_size",14)
		footer.add_child(cancel_button);battle_view._button_art(cancel_button)
		var style: StyleBox=cancel_button.get_theme_stylebox("normal")
		style.content_margin_left=6;style.content_margin_right=6;style.content_margin_top=4;style.content_margin_bottom=4
		cancel_button.pressed.connect(func():battle_stage.request_tot_cancel())
		refresh_cancel()
	func apply_source_json(value: String) -> void:
		super.apply_source_json(value);refresh_cancel()
	func refresh_cancel() -> void:
		if not is_instance_valid(cancel_button):return
		var source: Dictionary=battle_stage.view.model.get("battle",{})
		var prompt: Variant=(source.get("postgameBossMechanic") if source.get("postgameBossMechanic") is Dictionary else {}).get("prompt")
		cancel_button.visible=packet.get("type","")=="tot_team_setup" and prompt is Dictionary and prompt.get("canCancelBeforeAssignment",false)
		cancel_button.disabled=not battle_stage.can_tot_cancel()

class AlignedLineageOutcome extends "res://native_lineage_outcome.gd":
	var emitter:=Vector2.ZERO
	func paint_aligned(value: Dictionary,enemy_box: Rect2,launcher_box: Rect2,time: float,muzzle: Vector2) -> void:
		packet=value;enemy=enemy_box;showcase=launcher_box;elapsed=time;emitter=muzzle
		queue_redraw()
	func clear_visual() -> void:
		packet={};queue_redraw();hide()
	func _draw() -> void:
		if packet.is_empty() or packet.get("mode","")!="outcome":return
		var track: Dictionary=packet.outcome.track;var beam: Dictionary=packet.outcome.beam
		if track.is_empty() or beam.is_empty():return
		var target:=Vector2(enemy.get_center().x,emitter.y)
		_beam(emitter,target,false)
		if elapsed<2.56:return
		var name:="lineage-impact-in";var age:=elapsed-2.56
		if "is-outcome-failure" in packet.classes:name="lineage-impact-failure";age=elapsed-5.8
		elif "is-outcome-success" in packet.classes:name="lineage-impact-success";age=fmod(elapsed-5.8,1.35)
		elif "is-outcome-testing" in packet.classes:name="lineage-containment-test";age=elapsed-3.1
		var edge:=clampf(size.x*.13,105,185);var sample:=Motion.sample(name,age,Vector2.ONE*edge)
		# CSS transforms are applied around center after the authored -50% placement.
		var move: Transform2D=sample.transform
		var matrix:=Transform2D(0,target+Vector2.ONE*edge*.5)*move*Transform2D(0,-Vector2.ONE*edge*.5)
		draw_set_transform_matrix(matrix)
		var color:=Color("ff776d") if "is-outcome-failure" in packet.classes else Color(str(packet.theme.get("--lineage-beam-mid","#57eee1")))
		color.a*=sample.opacity
		for index in range(4,0,-1):draw_arc(Vector2.ONE*edge*.5,edge*.5,0,TAU,96,Color(color,color.a*.065),4+index*4,true)
		draw_arc(Vector2.ONE*edge*.5,edge*.5,0,TAU,96,color,clampf(size.x*.0032,3,5),true)
		draw_arc(Vector2.ONE*edge*.5,edge*.37,0,TAU,96,Color(1,.97,.79,color.a),2,true)
		draw_arc(Vector2.ONE*edge*.5,edge*.24,0,TAU,96,Color(color,color.a*.8),2,true)
		draw_set_transform_matrix(Transform2D.IDENTITY)
		if "is-outcome-testing" in packet.classes:
			var pip:=clampf(size.x*.011,10,16);var center:=enemy.position+enemy.size*Vector2(.5,.66)
			for index in range(3):
				var delay: float=[.26,1.12,1.98][index];var motion:=Motion.sample("lineage-pip-lock",maxf(0,elapsed-3.1-delay),Vector2.ONE*pip)
				var locked: bool=elapsed-3.1>=delay
				draw_set_transform_matrix(Transform2D(0,center+Vector2((index-1)*(pip+8),0))*motion.transform)
				draw_rect(Rect2(-Vector2.ONE*pip*.5,Vector2.ONE*pip),Color("64f5e9") if locked else Color("02121e"));draw_rect(Rect2(-Vector2.ONE*pip*.5,Vector2.ONE*pip),color,false,2)
		draw_set_transform_matrix(Transform2D.IDENTITY)

class RecoverableLineage extends "res://native_lineage_stage.gd":
	var battle_stage: Control
	var source_view: Dictionary={}
	var source_packet: Dictionary={}
	var recovery:=PanelContainer.new()
	var message:=Label.new()
	var retry_button:=Button.new()
	var decline_button:=Button.new()
	var warm_timer:=Timer.new()
	var ready_scope:=""
	var suppressed_scope:=""
	var declining:=false
	var wanted_paths: Array=[]
	func _ready() -> void:
		super._ready()
		recovery.mouse_filter=Control.MOUSE_FILTER_STOP;recovery.z_index=1000
		var stack:=VBoxContainer.new();stack.add_theme_constant_override("separation",14)
		message.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;message.text="血統因子抽取畫面未能完成載入。可以重試，或略過本次抽取。"
		stack.add_child(message)
		retry_button.text="重試載入";retry_button.custom_minimum_size.y=48;retry_button.pressed.connect(_retry);stack.add_child(retry_button)
		decline_button.text="略過本次抽取（不消耗抽取器）";decline_button.custom_minimum_size.y=48;decline_button.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
		decline_button.pressed.connect(_decline);stack.add_child(decline_button)
		recovery.add_child(stack);add_child(recovery);recovery.hide()
		warm_timer.one_shot=true;warm_timer.wait_time=21;add_child(warm_timer)
		warm_timer.timeout.connect(func():
			if ready_scope!=prepare_scope and not source_packet.is_empty():
				epoch+=1;_show_recovery())
		source_assets_ready.connect(func(scope):
			if scope!=prepare_scope:return
			ready_scope=scope;warm_timer.stop();recovery.hide())
		resized.connect(_layout_recovery);_layout_recovery()
	func _layout_recovery() -> void:
		recovery.position=Vector2(20,20);recovery.size=Vector2(maxf(180,size.x-40),maxf(180,size.y-40))
	func observe_source(value: Dictionary) -> void:
		source_view=value
		var extraction: Dictionary=value.get("battle",{}).get("lineageExtraction",{}) if value.get("battle",{}).get("lineageExtraction") is Dictionary else {}
		var terminal:=false
		for participant in extraction.get("participants",[]):
			if str(participant.get("playerId",""))==str(extraction.get("playerId","")):terminal=participant.get("terminal",false)
		if extraction.is_empty() or extraction.get("allResolved",false) or terminal:
			suppressed_scope=str(extraction.get("scopeKey",""));warm_timer.stop();epoch+=1
			if recovery.visible or declining or ready_scope!=suppressed_scope:
				recovery.hide();declining=false;super.close_surface()
				battle_stage.timeline.sync_result(value)
		else:
			if suppressed_scope!=str(extraction.get("scopeKey","")):suppressed_scope=""
			declining=false
			_refresh_buttons()
	func prepare_source_json(value: String) -> void:
		var next: Dictionary=JSON.parse_string(value)
		if str(next.get("scope",""))==suppressed_scope and not suppressed_scope.is_empty():return
		source_packet=next
		super.prepare_source_json(value)
	func _prepare(scope: String,ticket: int,extra: Array) -> void:
		ready_scope="";recovery.hide();wanted_paths=manifest.paths.duplicate()
		for path in extra:
			if not str(path).is_empty() and not wanted_paths.has(path):wanted_paths.append(path)
		warm_timer.start()
		await super._prepare(scope,ticket,extra)
		if ticket!=epoch:return
		if ready_scope!=scope:_show_recovery()
	func _show_recovery() -> void:
		warm_timer.stop();set_process(false);show();_hide_battle_controls();_layout_recovery();recovery.show();recovery.move_to_front();_refresh_buttons()
	func _hide_battle_controls() -> void:
		# Warmup can fail before the original controller creates its presentation.
		# The recovery owner already blocks the full viewport in that state.
		if model.has("stageClasses"):super._hide_battle_controls()
	func _extraction() -> Dictionary:
		var value: Variant=source_view.get("battle",{}).get("lineageExtraction")
		return value if value is Dictionary else {}
	func _current_scope() -> bool:
		var value:=_extraction()
		return not value.is_empty() and str(value.get("scopeKey",""))==prepare_scope and not value.get("allResolved",false) and battle_stage.visible
	func _refresh_buttons() -> void:
		var value:=_extraction()
		retry_button.disabled=declining or not _current_scope()
		decline_button.disabled=declining or not _current_scope() or not source_view.get("battle",{}).get("canControl",false) or not value.get("canControl",false) or value.get("entry",{}).get("status","")!="offered"
	func _retry() -> void:
		if retry_button.disabled or not recovery.visible:return
		for path in wanted_paths:
			if cache.failed.has(path):cache.invalidate(path)
		epoch+=1;prepare_scope="";recovery.hide();super.prepare_source_json(JSON.stringify(source_packet))
	func _decline() -> void:
		_refresh_buttons()
		if decline_button.disabled or not recovery.visible:return
		declining=true;_refresh_buttons()
		var player_id: String=str(_extraction().get("playerId",""))
		battle_stage.command_json.emit(JSON.stringify({"type":"lineage-extraction-decline","payload":{"playerId":player_id}}))
	func close_surface() -> void:
		warm_timer.stop();recovery.hide();declining=false;super.close_surface()
		if is_instance_valid(aligned_outcome):aligned_outcome.clear_visual()
	func reset_surface() -> void:
		warm_timer.stop();recovery.hide();source_packet={};source_view={};ready_scope="";suppressed_scope="";declining=false;super.reset_surface()

	# Mobile presentation only. Original source bounds, drawing and inputs share
	# these rectangles; no root scaling, gameplay values or original timers change.
	func _lineage_safe_rect() -> Rect2:
		var bounds:=Rect2(Vector2.ZERO,size)
		if is_inside_tree() and OS.get_name() in ["Android","iOS"]:
			var physical:=DisplayServer.get_display_safe_area()
			if physical.size.x>0 and physical.size.y>0:
				var local:=get_screen_transform().affine_inverse()*Rect2(physical)
				var clipped:=bounds.intersection(local)
				if clipped.size.x>0 and clipped.size.y>0:bounds=clipped
		return bounds.grow(-8)
	func _lineage_geometry(operation: bool=true) -> Dictionary:
		var safe:=_lineage_safe_rect()
		var portrait:=safe.size.y>safe.size.x
		var title:=Rect2(safe.position,Vector2(safe.size.x,30))
		var enemy: Rect2
		var showcase: Rect2
		var detail: Rect2
		var stats: Rect2
		var hint: Rect2
		if portrait:
			var edge:=minf(safe.size.x,safe.size.y*.43)
			enemy=Rect2(Vector2(safe.get_center().x-edge*.5,safe.position.y+34),Vector2.ONE*edge)
			var top:=enemy.end.y+8
			var footer:=104.0
			var edge2:=minf(safe.size.x*.65,maxf(96,safe.end.y-top-footer))
			showcase=Rect2(Vector2(safe.get_center().x-edge2*.5,top),Vector2.ONE*edge2)
			detail=Rect2(Vector2(safe.position.x,showcase.end.y+4),Vector2(safe.size.x,24))
			stats=Rect2(Vector2(safe.position.x,detail.end.y+4),Vector2(safe.size.x,44))
			hint=Rect2(Vector2(safe.position.x,stats.end.y+4),Vector2(safe.size.x,maxf(44,safe.end.y-stats.end.y-4)))
		else:
			var edge:=minf(safe.size.y-36,safe.size.x*.48) if operation else minf(safe.size.y*.43,safe.size.x*.32)
			enemy=Rect2(Vector2(safe.end.x-edge,safe.position.y+(34 if operation else 2)),Vector2.ONE*edge)
			var width:=enemy.position.x-safe.position.x-12
			title.size.x=width
			hint=Rect2(Vector2(safe.position.x,safe.end.y-48),Vector2(width,48))
			stats=Rect2(Vector2(safe.position.x,hint.position.y-48),Vector2(width,44))
			detail=Rect2(Vector2(safe.position.x,stats.position.y-28),Vector2(width,24))
			if operation and model.get("mode","") in ["cylinder","locking"]:
				detail.position.y=safe.end.y-78
				stats.position.y=detail.end.y+4
			var edge2:=minf(width-8,maxf(96,detail.position.y-title.end.y-8))
			showcase=Rect2(Vector2(safe.position.x+(width-edge2)*.5,title.end.y+4),Vector2.ONE*edge2)
		return {"safe":safe,"portrait":portrait,"title":title,"enemy":enemy,"showcase":showcase,"detail":detail,"stats":stats,"hint":hint}

	func _enemy() -> Rect2:
		return _lineage_geometry("lineage-extraction-operation" in model.get("stageClasses",[])).enemy
	func _showcase() -> Rect2:
		return _lineage_geometry().showcase
	var aligned_outcome: Control
	func _layout() -> void:
		super._layout()
		if model.is_empty() or not visible:
			if is_instance_valid(aligned_outcome):aligned_outcome.clear_visual()
			return
		if controls.has("title") and "lineage-extraction-operation" in model.get("stageClasses",[]):
			var g:=_lineage_geometry()
			var label: Label=controls.title
			_place(label,g.title);label.add_theme_font_size_override("font_size",16)
			label.autowrap_mode=TextServer.AUTOWRAP_OFF;label.clip_text=true;label.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
		# Base layout forces the wheel visible in every operation. Keep it only
		# while selecting, so there is no second copy behind the selected device.
		rotator.visible=model.mode in ["cylinder","locking"]
		outcome_layer.hide()
		if not is_instance_valid(aligned_outcome):
			aligned_outcome=AlignedLineageOutcome.new();add_child(aligned_outcome)
		aligned_outcome.size=size
		if model.mode!="outcome":aligned_outcome.clear_visual();return
		var hero: Rect2=_lineage_geometry().showcase
		var muzzle:=hero.get_center()+Vector2(hero.size.x*.5,0)
		if controls.has("device-hero") and controls["device-hero"].texture!=null:
			var tex: Texture2D=controls["device-hero"].texture
			var fit:=minf(hero.size.x/tex.get_width(),hero.size.y/tex.get_height())
			var fire:=0.0
			if not model.slots.is_empty():fire=_number(model.slots[int(model.selectedIndex)].visual.fire)
			var half_width:=tex.get_width()*fit*.5 if absf(fire)<45 else tex.get_height()*fit*.5
			muzzle=hero.get_center()+Vector2(half_width,0)
			if not model.slots.is_empty() and str(model.slots[int(model.selectedIndex)].visual.image)=="lineage_extractor_standard_launcher_v2.webp":
				muzzle.y+=tex.get_height()*fit*.08
		aligned_outcome.show();aligned_outcome.paint_aligned(model,_enemy_wrap(),hero,_seconds()-outcome_started,muzzle)
		move_child(aligned_outcome,get_child_count()-1)
	func _label(key: String,text: String,rect: Rect2,font_size: int=13,parent: Control=null) -> Label:
		if "lineage-extraction-operation" in model.get("stageClasses",[]):
			var g:=_lineage_geometry()
			if key=="title":rect=g.title;font_size=16
			elif key=="caption":font_size=12
			elif key in ["selection-detail","hint","instruction","outcome-status"]:
				var box: Rect2=g.detail if key=="selection-detail" else g.hint
				if key=="outcome-status":box=g.stats
				if key=="instruction":box=Rect2(g.stats.position,Vector2(g.stats.size.x,g.hint.end.y-g.stats.position.y))
				var scroll: ScrollContainer=_node(key+"-responsive-scroll","scroll")
				_place(scroll,box)
				var copy: Label=super._label(key,text,Rect2(Vector2.ZERO,Vector2(box.size.x-10,0)),14,scroll)
				copy.custom_minimum_size.x=box.size.x-10;copy.size_flags_horizontal=Control.SIZE_EXPAND_FILL
				return copy
			elif key.begins_with("stat-"):
				var index:=key.trim_prefix("stat-").to_int()
				rect=g.stats;font_size=14
				if g.portrait and g.stats.position.x>g.showcase.position.x:rect.position.y+=index*rect.size.y/3.0;rect.size.y/=3.0
				else:rect.position.x+=index*rect.size.x/3.0;rect.size.x/=3.0
		return super._label(key,text,rect,font_size,parent)
	func _operation() -> void:
		# One contained selection wheel; one original device during extraction.
		# The source UID, wheel angle and callbacks still own every action.
		var g:=_lineage_geometry()
		var box: Rect2=g.showcase
		var selected: Dictionary={}
		if not model.slots.is_empty():selected=model.slots[int(model.selectedIndex)]
		if model.mode in ["cylinder","locking"]:
			rotator.position=box.position;rotator.size=box.size;rotator.pivot_offset=box.size*.5
			_image("cylinder",ROOT+"lineage_extractor_cylinder_7_slot.webp",Rect2(Vector2.ZERO,box.size),rotator)
			for slot in model.slots:
				if slot.item==null:continue
				var a:=deg_to_rad(-90+int(slot.index)*360.0/7.0)
				var edge:=box.size.x*.19
				var center:=box.size*.5+Vector2(cos(a),sin(a))*box.size.x*.293
				var image:=_image("slot-"+str(slot.index),ROOT+str(slot.visual.image),Rect2(center-Vector2.ONE*edge*.5,Vector2.ONE*edge),rotator)
				image.material=null;image.pivot_offset=image.size*.5;image.rotation_degrees=-wheel_angle+_number(slot.visual.start);image.scale=Vector2.ONE
				image.modulate=Color(1,1,1,1 if int(slot.index)==int(model.selectedIndex) else .5)
			var lock_rect:=Rect2(box.get_center()-Vector2.ONE*box.size.x*.19,Vector2.ONE*box.size.x*.38)
			_button("lock",model.lock,lock_rect,false,true)
			_label("lock-copy","確認" if model.mode=="cylinder" else "取消",lock_rect,14)
			var selection_hint: String=str(model.selectedDetail)
			if not selected.is_empty() and selected.item!=null:
				selection_hint="持有 %s 個・加成 +%s%%\n上下滑動選擇，點圓心確認。" % [int(selected.item.get("count",0)),str(selected.item.get("bonus",0))]
			if model.mode=="locking":selection_hint="選定中……點圓心可取消本次選定。"
			_label("instruction",selection_hint,Rect2(g.stats.position,Vector2(g.stats.size.x,g.hint.end.y-g.stats.position.y)),14)
		else:
			rotator.hide()
			if not selected.is_empty() and selected.item!=null:
				var visual: Dictionary=selected.visual
				var device:=_image("device-hero",ROOT+str(visual.image),box)
				device.material=null;device.scale=Vector2.ONE;device.modulate=Color.WHITE
				device.texture=_lineage_device_texture(ROOT+str(visual.image),device.texture)
				device.pivot_offset=box.size*.5
				var turn:=0.0
				if model.mode=="outcome" and "is-outcome-locked" in model.classes:
					turn=_ease(clampf((_seconds()-outcome_started-1.4)/.8,0,1),.2,.85,.2,1)
				# The authored start and fire orientations differ by exactly90deg.
				# Complete the turn before the original2.2s firing event.
				device.rotation_degrees=lerpf(_number(visual.start),_number(visual.fire),turn)
			_label("caption",str(model.selectedName),g.detail,14)
			if "is-minigame" in model.classes:
				for index in range(model.stats.size()):
					var stat: Dictionary=model.stats[index]
					var stat_box: Rect2=g.stats;stat_box.position.x+=index*stat_box.size.x/3.0;stat_box.size.x/=3.0
					_label("stat-"+str(index),str(stat.label)+"\n"+str(stat.value),stat_box,14)
				_label("hint",str(model.phaseHint),g.hint,14)
				_target()
			elif model.mode=="outcome":
				_label("outcome-status",str(model.outcome.status),g.stats,14)
				if model.outcome.next!=null:_button("outcome-next",model.outcome.next,g.hint)
		if model.mode in ["cylinder","locking"]:
			_label("caption",str(model.selectedName),g.detail,14)

	func _panels() -> void:
		var g:=_lineage_geometry(false);var safe: Rect2=g.safe
		var boxes: Dictionary={}
		if g.portrait:
			var top: float=g.enemy.end.y+8
			var remaining: float=safe.end.y-top
			var info_height:=minf(130,remaining*.34)
			boxes.info=Rect2(Vector2(safe.position.x,top),Vector2(safe.size.x,info_height))
			boxes.action=Rect2(Vector2(safe.position.x,top+info_height+6),Vector2(safe.size.x,remaining-info_height-6))
		else:
			var height:=minf(safe.size.y*.52,190)
			var width: float=(safe.size.x-8)*.5
			boxes.info=Rect2(Vector2(safe.position.x,safe.end.y-height),Vector2(width,height))
			boxes.action=Rect2(Vector2(safe.position.x+width+8,safe.end.y-height),Vector2(width,height))
		for side in ["info","action"]:
			var box: Rect2=boxes[side]
			_image(side+"-frame",FRAME,box,null,true)
			_label(side+"-title",str(model.infoTitle if side=="info" else model.actionTitle),Rect2(box.position+Vector2(12,4),Vector2(box.size.x-24,24)),16)
			if side=="info":_scroll_text("info-copy",str(model.info),Rect2(box.position+Vector2(12,30),box.size-Vector2(24,36)),14)
		var box: Rect2=boxes.action;var actions: Array=model.actions
		var footer:=44.0 if not actions.is_empty() else 0.0
		var body:=Rect2(box.position+Vector2(12,30),Vector2(box.size.x-24,maxf(18,box.size.y-38-footer)))
		var copy: String=str(model.copy)
		if not model.resultStats.is_empty():
			copy=""
			for stat in model.resultStats:copy+=str(stat.label)+" "+str(stat.value)+"　"
			copy+="\n"+str(model.copy)
		if model.mode=="waiting":_participants(body)
		else:_scroll_text("action-copy",copy,body,14)
		for index in range(actions.size()):
			var width: float=(box.size.x-20)/maxi(1,actions.size())
			var rect:=Rect2(Vector2(box.position.x+10+index*width,box.end.y-footer-4),Vector2(width-4,footer))
			_button("action-"+str(index),actions[index],rect)
			controls["action-"+str(index)].add_theme_font_size_override("font_size",14)
	func _participants(body: Rect2) -> void:
		_label("waiting-summary",str(model.waitingSummary),Rect2(body.position,Vector2(body.size.x,20)),14)
		var scroll: ScrollContainer=_node("waiting-scroll","scroll")
		_place(scroll,Rect2(body.position+Vector2(0,22),Vector2(body.size.x,maxf(24,body.size.y-22))))
		var content: Control=_node("waiting-content","group",scroll)
		var width:=body.size.x-10
		content.custom_minimum_size=Vector2(width,model.participants.size()*52)
		for index in range(model.participants.size()):
			var item: Dictionary=model.participants[index]
			var box:=Rect2(Vector2(0,index*52),Vector2(width,48))
			_image("waiting-frame-"+str(index),ROOT+"lineage_extractor_selection_panel_frame.webp",box,content,true)
			_image("waiting-avatar-"+str(index),str(item.image),Rect2(box.position+Vector2(4,4),Vector2(40,40)),content)
			_label("waiting-name-"+str(index),str(item.name)+" · "+str(item.terminal)+"\n"+str(item.status),Rect2(box.position+Vector2(48,1),Vector2(box.size.x-52,46)),14,content)

	var lineage_device_regions: Dictionary={}
	func _lineage_device_texture(path: String,texture: Texture2D) -> Texture2D:
		if lineage_device_regions.has(path):return lineage_device_regions[path]
		if texture==null:return texture
		var image:=texture.get_image()
		if image==null:return texture
		# Ignore authored alpha1 padding pixels without changing the original bitmap.
		var regions: Dictionary={
			"lineage_extractor_standard_launcher_v2.webp":Rect2(134,219,757,360),
			"lineage_extractor_precision.webp":Rect2(74,55,874,911),
			"lineage_extractor_resonance_power.webp":Rect2(132,44,761,922),
			"lineage_extractor_resonance_skill.webp":Rect2(84,38,856,946),
			"lineage_extractor_resonance_speed_launcher_v2.webp":Rect2(133,243,759,540),
			"lineage_extractor_ability.webp":Rect2(129,41,764,943),
			"lineage_extractor_emperor.webp":Rect2(82,13,859,949)
		}
		var used: Rect2=regions.get(path.get_file(),Rect2(image.get_used_rect()))
		if used.size.x<=0 or used.size.y<=0:return texture
		var atlas:=AtlasTexture.new();atlas.atlas=texture;atlas.region=Rect2(used);atlas.filter_clip=true
		lineage_device_regions[path]=atlas
		return atlas

	# Copied from the original controller's monotonic target-creation clock.
	# Grade windows stay in the original controller; only native drawing shares it.
	var phase_one_source_uid := ""
	var phase_one_source_at := 0.0
	func set_phase_one_source_time(uid: String, started_at: float) -> void:
		if not is_finite(started_at):return
		phase_one_source_uid=uid;phase_one_source_at=started_at if not uid.is_empty() else 0.0
		if not uid.is_empty() and target_key==uid:target_started=phase_one_source_at
	func _target() -> void:
		var target: Variant=model.get("target")
		if target is Dictionary and model.get("mode","")=="phase1-playing" and str(target.get("uid",""))==phase_one_source_uid and target_key!=phase_one_source_uid:
			target_key=phase_one_source_uid;target_started=phase_one_source_at
		super._target()

class GuardedBattleStage extends "res://native_battle_stage.gd":
	var disarm_pending:=""
	var tot_cancel_pending:=""
	func _ready() -> void:
		super._ready()
		var prior_lineage: Control=lineage_view;remove_child(prior_lineage);prior_lineage.queue_free()
		lineage_view=RecoverableLineage.new();lineage_view.cache=cache;lineage_view.battle_view=view;lineage_view.battle_stage=self;lineage_view.size=size;add_child(lineage_view)
		lineage_view.surface_closed.connect(func():if visible:timeline.sync_result(view.model))
		var prior_panel: Control=view.boss_panel
		if view.boss_button.pressed.is_connected(prior_panel.open):view.boss_button.pressed.disconnect(prior_panel.open)
		view.remove_child(prior_panel);prior_panel.queue_free()
		view.boss_panel=GuardedBossPanel.new();view.boss_panel.battle_view=view;view.boss_panel.battle_stage=self;view.boss_panel.size=view.size;view.add_child(view.boss_panel)
		view.boss_button.pressed.connect(view.boss_panel.open)
		var prior_prompt: Control=boss_prompt;remove_child(prior_prompt);prior_prompt.queue_free()
		boss_prompt=GuardedBossPrompt.new();boss_prompt.battle_view=view;boss_prompt.battle_stage=self;boss_prompt.size=size;boss_prompt.theme=view.theme;add_child(boss_prompt)
		visibility_changed.connect(_refresh_native_guards)
		entry.visibility_changed.connect(_refresh_native_guards)
	func _refresh_native_guards() -> void:
		view.boss_panel.refresh_disarm();boss_prompt.refresh_cancel();lineage_view._refresh_buttons()
	func apply_view_json(value: String) -> void:
		super.apply_view_json(value)
		lineage_view.observe_source(view.model)
		if disarm_pending!=_disarm_signature():disarm_pending=""
		view.boss_panel.refresh_disarm()
		if tot_cancel_pending!=_tot_signature():tot_cancel_pending=""
		boss_prompt.refresh_cancel()
		var source: Dictionary=view.model.get("battle",{})
		if source.get("result") or source.get("animating",false) or source.get("lineageExtraction"):view.boss_panel.hide()
	func _disarm_signature() -> String:
		var source: Dictionary=view.model.get("battle",{});var mechanic: Dictionary=(source.get("postgameBossMechanic") if source.get("postgameBossMechanic") is Dictionary else {})
		return JSON.stringify([view.model.get("player",{}).get("id"),source.get("roundIndex"),source.get("animating"),source.get("canAct"),source.get("activeCrewIndex"),mechanic.get("state",{})])
	func can_zephyr_disarm() -> bool:
		var source: Dictionary=view.model.get("battle",{});var mechanic: Dictionary=(source.get("postgameBossMechanic") if source.get("postgameBossMechanic") is Dictionary else {})
		var opening: Dictionary=source.get("prebattleIntro",{}) if source.get("prebattleIntro") is Dictionary else {}
		return visible and not entry.active and not entry.closing and source.get("canControl",false) and source.get("canAct",false) and not source.get("animating",false) and not source.get("result","") and (opening.is_empty() or opening.get("done",false)) and mechanic.get("key","")=="postgame_zephyr" and mechanic.get("state",{}).get("canDisarm",false) and disarm_pending!=_disarm_signature()
	func request_zephyr_disarm() -> void:
		if not can_zephyr_disarm():return
		disarm_pending=_disarm_signature();view.boss_panel.refresh_disarm()
		command_json.emit(JSON.stringify({"type":"zephyr-disarm","payload":{}}))
	func _tot_signature() -> String:
		var source: Dictionary=view.model.get("battle",{})
		return JSON.stringify([view.model.get("player",{}).get("id"),source.get("roundIndex"),source.get("animating"),(source.get("postgameBossMechanic") if source.get("postgameBossMechanic") is Dictionary else {}).get("prompt")])
	func can_tot_cancel() -> bool:
		var source: Dictionary=view.model.get("battle",{})
		var mechanic: Dictionary=(source.get("postgameBossMechanic") if source.get("postgameBossMechanic") is Dictionary else {})
		var prompt: Variant=mechanic.get("prompt")
		var opening: Dictionary=source.get("prebattleIntro",{}) if source.get("prebattleIntro") is Dictionary else {}
		return visible and not entry.active and not entry.closing and source.get("canControl",false) and not source.get("animating",false) and not source.get("result","") and (opening.is_empty() or opening.get("done",false)) and mechanic.get("key","")=="postgame_tot_musica" and prompt is Dictionary and prompt.get("type","")=="tot_team_setup" and prompt.get("canCancelBeforeAssignment",false) and tot_cancel_pending!=_tot_signature()
	func request_tot_cancel() -> void:
		if not can_tot_cancel():return
		tot_cancel_pending=_tot_signature();boss_prompt.refresh_cancel()
		command_json.emit(JSON.stringify({"type":"escape","payload":{}}))

class ResponsiveStoryModal extends "res://native_story_modal.gd":
	const ART_KEYS := ["background", "foreground", "accent", "portrait"]

	func _ready() -> void:
		super._ready()
		cache.asset_ready.connect(_story_art_ready)

	func _prepare(value: Dictionary, _token: int) -> void:
		model=value
		blocked=false
		for key in ART_KEYS:
			var path: String=model[key]
			_set_story_art(get(key),cache.request(path) if not path.is_empty() else null)
		foreground.modulate.a=model.foregroundOpacity;accent.modulate.a=model.accentOpacity
		if speaker.text!=model.speaker:speaker.text=model.speaker;text_writes+=1
		if dialogue.text!=model.text:dialogue.text=model.text;dialogue.scroll_to_line(0);text_writes+=1
		var keep: Dictionary={}
		for item in model.buttons:
			if item.key=="finalEndingSpeedSelect":continue
			var key: String=item.key
			keep[key]=true
			if not buttons.has(key):
				var button:=Button.new()
				button.flat=true;button.z_index=20;button.set_meta("key",key);add_child(button)
				button.pressed.connect(func():if not blocked:command_requested.emit(key))
				buttons[key]=button
			var button: Button=buttons[key]
			button.text="⌄" if key=="finalEndingNextBtn" and item.label in ["繼續","下一幕"] else "‹" if key=="finalEndingPrevBtn" else item.label
			button.tooltip_text=item.label;button.disabled=item.disabled;button.visible=not item.hidden
			button.set_meta("choice",item.choice)
		for key in buttons:
			if not keep.has(key):buttons[key].hide()
		if speed.item_count!=model.speedOptions.size():
			speed.clear()
			for option in model.speedOptions:speed.add_item(option.label)
		for index in range(model.speedOptions.size()):
			if str(model.speedOptions[index].value)==str(model.speed):speed.select(index)
		_layout();call_deferred("_layout");show();surface_ready.emit()

	func _set_story_art(picture: TextureRect,texture: Texture2D) -> void:
		picture.visible=texture!=null
		if picture.texture!=texture:picture.texture=texture;image_writes+=1

	func _story_art_ready(path: String,texture: Texture2D) -> void:
		if not visible or blocked:return
		var changed:=false
		for key in ART_KEYS:
			if model.get(key)!=path:continue
			var picture: TextureRect=get(key)
			if picture.texture==texture:continue
			_set_story_art(picture,texture)
			if key=="background":cinematic_fx.source_signature=""
			changed=true
		if changed:_layout()

class ResponsiveIslandDecision extends "res://native_island_decision.gd":
	func _ready() -> void:
		super._ready()
		cache.asset_ready.connect(_decision_art_ready)

	func _prepare(_sequence: int) -> void:
		heading.text=model.title
		portrait.texture=cache.request(model.image) if not str(model.image).is_empty() else null
		texts[0].text=model.remaining;texts[1].text=model.brief;texts[2].text=model.hint
		_set_decision_frame(cache.request(FRAME))
		for i in range(actions.size()):
			var action: Dictionary=actions[i]
			var source: Dictionary=model.actions[i]
			action.button.text=source.label;action.button.disabled=false;action.button.set_meta("key",source.key)
			_set_decision_action_art(action,cache.request(source.image) if not str(source.image).is_empty() else null)
		busy=false;_layout();show();surface_ready.emit()

	func _set_decision_frame(texture: Texture2D) -> void:
		for patch in parts:
			var atlas: AtlasTexture=null
			if texture:
				atlas=AtlasTexture.new()
				atlas.atlas=texture;atlas.region=patch.get_meta("region")
			patch.texture=atlas

	func _set_decision_action_art(action: Dictionary,texture: Texture2D) -> void:
		action.frame.texture=texture
		for state in ["normal","pressed","hover","disabled"]:
			if texture:
				action.button.add_theme_stylebox_override(state,StyleBoxEmpty.new())
			else:
				action.button.remove_theme_stylebox_override(state)

	func _decision_art_ready(path: String,texture: Texture2D) -> void:
		if not visible or busy:return
		if path==FRAME:_set_decision_frame(texture)
		if model.image==path:portrait.texture=texture
		for i in range(actions.size()):
			if model.actions[i].image==path:_set_decision_action_art(actions[i],texture)

class ResponsiveChoiceModal extends "res://native_choice_modal.gd":
	func _ready() -> void:
		super._ready()
		# Replace the bundled island child before it ever owns a command.
		remove_child(island_page)
		island_page.queue_free()
		island_page=ResponsiveIslandDecision.new()
		island_page.cache=cache;island_page.size=size
		add_child(island_page)
		island_page.command_requested.connect(func(key):command_requested.emit(key))
		island_page.surface_ready.connect(_island_ready)

	func _load_then_apply(value: Dictionary,_token: int) -> void:
		prepared_textures.clear()
		model=value
		_commit_model()

	func _image(control: Control,path: String) -> void:
		if control.get_meta("loaded","")!=path:control.texture=null
		if path.is_empty():
			control.set_meta("wanted","")
			return
		super._image(control,path)

class ResponsiveTavernModal extends "res://native_tavern_modal.gd":
	const PANEL_ART := "mobile/art-ui/mobile-panel-v013.png"
	const ROW_ART := "mobile/art-ui/mobile-row-v013.png"

	func _ready() -> void:
		super._ready()
		cache.asset_ready.connect(_tavern_art_ready)

	func _prepare(value: Dictionary,token: int) -> void:
		if value.kind!="tavern":
			super._prepare(value,token)
			return
		var available: Dictionary={}
		for path in [PANEL_ART,ROW_ART,value.keeper,value.detail.image]:
			if not available.has(path):
				available[path]=cache.request(path) if not str(path).is_empty() else null
		model=value;prepared=available;blocked=false;_commit()

	func _tavern_art_ready(path: String,texture: Texture2D) -> void:
		if not visible or model.get("kind","")!="tavern" or not prepared.has(path):return
		prepared[path]=texture
		if path==PANEL_ART:background.texture=texture
		if path==model.detail.image:portrait.texture=texture
		if path==ROW_ART:
			for row in rows.values():
				row.button.get_meta("frame").texture=texture
				row.button.flat=true
			for button in actions.values():
				button.get_meta("frame").texture=texture
				button.flat=true

class ResponsiveArenaModal extends "res://native_arena_modal.gd":
	func _prepare(_sequence: int) -> void:
		frame_texture=cache.request(model.frame) if not str(model.frame).is_empty() else null
		heading.text=model.title;points.text=model.points
		opponent_heading.text=model.opponentHeading+"  "+model.opponentCount;crew_heading.text=model.crewHeading+"  "+model.crewCount
		rules.text="\n\n".join(model.rules)
		for i in range(crew_cells.size()):
			crew_cells[i].button.visible=i<model.crew.size()
			if crew_cells[i].button.visible:_bind(crew_cells[i],model.crew[i])
		for i in range(actions.size()):
			var button: Button=actions[i].button
			button.visible=i<model.actions.size()
			if not button.visible:continue
			button.text=model.actions[i].label;button.disabled=model.actions[i].disabled;button.set_meta("key",model.actions[i].key)
		busy=false;_layout();_refresh_images();_refresh_arena_frames();show();surface_ready.emit()

	func _texture(patch: NinePatchRect) -> void:
		if frame_texture:super._texture(patch)
		else:patch.texture=null

	func _refresh_arena_frames() -> void:
		for patch in pieces:_texture(patch)
		for cell in crew_cells+cells:_texture(cell.art)
		for action in actions:
			_texture(action.art)
			if frame_texture:action.button.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
			else:action.button.remove_theme_stylebox_override("normal")

	func _asset_ready(path: String,texture: Texture2D) -> void:
		super._asset_ready(path,texture)
		if not visible or busy or model.frame!=path:return
		frame_texture=texture
		_refresh_arena_frames()

	func _layout() -> void:
		super._layout()
		if model.is_empty() or busy or size.x>=432:return
		var width: float=(size.x-28-8*(model.actions.size()-1))/maxi(1,model.actions.size())
		for i in range(model.actions.size()):
			var button: Button=actions[i].button
			button.position.x=14+i*(width+8);button.size.x=width
			_place(actions[i].art,Rect2(Vector2.ZERO,button.size))

class ResponsiveSaveModal extends "res://native_save_load_modal.gd":
	func _ready() -> void:
		super._ready()
		cache.asset_ready.connect(_save_art_ready)

	func _prepare(value: Dictionary,_token: int) -> void:
		model=value
		panel.texture=cache.request(PANEL);reading_frame.texture=panel.texture
		heading.text=value.title;subtitle.text=value.subtitle
		var is_entry: bool=value.kind=="marineford-entry"
		scenery.visible=is_entry;reading_frame.visible=is_entry;panel.draw_center=not is_entry
		var backdrop: String=value.get("background","")
		scenery.texture=cache.request(backdrop) if is_entry and not backdrop.is_empty() else null
		if body.text!=value.body:body.text=value.body;body.scroll_to_line(0)
		body.visible=value.kind!="spectator-rewards";reward_scroll.visible=not body.visible
		for child in reward_list.get_children():reward_list.remove_child(child);child.queue_free()
		for entry in value.get("cards",[]):
			var card:=PanelContainer.new();card.size_flags_horizontal=Control.SIZE_EXPAND_FILL
			var frame:=StyleBoxFlat.new();frame.bg_color=Color("122f3d");frame.border_color=Color("b79b64");frame.set_border_width_all(1);frame.set_content_margin_all(12);frame.set_corner_radius_all(5);card.add_theme_stylebox_override("panel",frame)
			var lines:=VBoxContainer.new();card.add_child(lines)
			for copy in [entry.tier,entry.name,entry.detail]:
				if copy.is_empty():continue
				var label:=Label.new();label.text=copy;label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;label.size_flags_horizontal=Control.SIZE_EXPAND_FILL;label.add_theme_color_override("font_color",Color("ffe4a9") if copy==entry.name else Color("fff3da"));lines.add_child(label)
			reward_list.add_child(card)
		var action_art: Texture2D=cache.request(ACTION)
		for button in buttons.values():button.hide()
		for action in value.actions:
			if not buttons.has(action.key):
				var button:=Button.new();button.set_meta("key",action.key);button.add_theme_font_size_override("font_size",14);add_child(button)
				var frame:=NinePatchRect.new();frame.mouse_filter=Control.MOUSE_FILTER_IGNORE;frame.scale=Vector2.ONE*.0625;frame.region_rect=Rect2(0,204,2008,360);frame.show_behind_parent=true
				for side in [SIDE_LEFT,SIDE_TOP,SIDE_RIGHT,SIDE_BOTTOM]:frame.set_patch_margin(side,160)
				button.add_child(frame);button.set_meta("frame",frame)
				button.pressed.connect(func():if visible and not button.disabled:command_requested.emit(str(button.get_meta("key"))))
				buttons[action.key]=button
			var button: Button=buttons[action.key]
			button.text=action.label;button.disabled=action.get("disabled",false)
			button.get_meta("frame").texture=action_art;button.flat=action_art!=null;button.show()
		_layout();show();surface_ready.emit()

	func _save_art_ready(path: String,texture: Texture2D) -> void:
		if not visible:return
		if path==PANEL:panel.texture=texture;reading_frame.texture=texture
		if path==ACTION:
			for button in buttons.values():
				button.get_meta("frame").texture=texture;button.flat=true
		if model.kind=="marineford-entry" and model.get("background","")==path:scenery.texture=texture

class FullscreenTavernReveal extends "res://native_tavern_reveal.gd":
	var ios_scene_rect:=Rect2()

	func _scene_rect() -> Rect2:
		if ios_scene_rect.size==Vector2.ZERO:return super._scene_rect()
		var width:=maxf(ios_scene_rect.size.x,ios_scene_rect.size.y*1.5)
		var extent:=Vector2(width,width/1.5)
		return Rect2(ios_scene_rect.get_center()-extent*.5,extent)

	func _draw() -> void:
		if ios_scene_rect.size==Vector2.ZERO:
			super._draw()
			return
		if model.is_empty():return
		draw_rect(ios_scene_rect,Color("100e12"))
		if textures.has(model.background):draw_texture_rect(textures[model.background],_scene_rect(),false,Color(.68,.68,.68))

class ImportedMarinefordFrameStream extends "res://native_frame_stream.gd":
	func _fill() -> void:
		if not enabled or definition.is_empty() or failure!=OK:return
		var wanted_path: String=root.path_join(str(definition.frames[desired].file))
		if root!="res://marineford-animation-assets" or FileAccess.file_exists(wanted_path):
			super._fill()
			return
		for index in [desired,(desired+1)%starts.size(),(desired+2)%starts.size()]:
			if decoded.size()+jobs.size()>=2:break
			if index==current or decoded.has(index):continue
			var queued:=false
			for job in jobs.values():
				if job.generation==generation and job.index==index:queued=true
			if queued:continue
			sequence+=1
			var key:=sequence
			jobs[key]={"generation":generation,"index":index,"imported":true}
			_load_imported.call_deferred(key,generation,index)
			_measure()

	func _load_imported(key: int,ticket: int,index: int) -> void:
		if not jobs.has(key):return
		if ticket!=generation or not enabled:
			jobs.erase(key)
			_fill()
			return
		var path: String=root.path_join(str(definition.frames[index].file))
		var image:=Image.new()
		var error:=ERR_FILE_NOT_FOUND
		# Exported iOS frames are fixed, signed CompressedTexture2D resources.
		# Their imported pixels can differ from the lossless PNG manifest hash.
		var imported: CompressedTexture2D
		if ResourceLoader.exists(path,"Texture2D"):
			imported=ResourceLoader.load(path,"Texture2D",ResourceLoader.CACHE_MODE_IGNORE) as CompressedTexture2D
		if imported!=null and imported.get_width()==int(definition.width) and imported.get_height()==int(definition.height):
			image=imported.get_image()
			if image!=null:
				error=image.decompress() if image.is_compressed() else OK
				if error==OK:
					image.convert(Image.FORMAT_RGBA8)
					if image.get_width()!=int(definition.width) or image.get_height()!=int(definition.height):error=ERR_INVALID_DATA
		# Release the temporary resource before updating the one display texture.
		imported=null
		jobs.erase(key)
		super._decoded(key,ticket,index,image,error)

	func _exit_tree() -> void:
		for key in jobs.keys():
			if jobs[key].get("imported",false):jobs.erase(key)
		super._exit_tree()

class ResponsiveMarinefordPage extends "res://native_marineford_page.gd":
	var load_failure:=PanelContainer.new()
	var load_message:=Label.new()

	func _ready() -> void:
		super._ready()
		remove_child(guard_stream)
		guard_stream.queue_free()
		guard_stream=ImportedMarinefordFrameStream.new()
		add_child(guard_stream)
		guard_stream.frame_ready.connect(func(_index: int):
			if guard_source.begins_with(GUARD_ANIMATION) and controls.has("animated-guard"):controls["animated-guard"].texture=guard_stream.texture)
		load_failure.z_index=1000
		load_failure.mouse_filter=Control.MOUSE_FILTER_STOP
		var stack:=VBoxContainer.new()
		stack.add_theme_constant_override("separation",16)
		load_message.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
		stack.add_child(load_message)
		var retry:=Button.new()
		retry.text="重試載入"
		retry.pressed.connect(func():
			if busy or not load_failure.visible:return
			epoch+=1
			load_failure.hide()
			for path in _required_asset_paths():
				if cache.failed.has(path):cache.invalidate(path)
			guard_stream.stop()
			if not material_warmup.complete:
				remove_child(material_warmup)
				material_warmup.queue_free()
				material_warmup=load("res://native_marineford_material_warmup.gd").new()
				add_child(material_warmup)
			busy=true
			_prepare(epoch))
		stack.add_child(retry)
		var leave:=Button.new()
		leave.text="返回大廳"
		leave.pressed.connect(func():get_parent().get("game_tools").command_requested.emit("backToLobbyBtn",""))
		stack.add_child(leave)
		load_failure.add_child(stack)
		add_child(load_failure)
		resized.connect(_layout_load_failure)
		_layout_load_failure()
		load_failure.hide()

	func _required_asset_paths() -> Array:
		var paths: Array=[PANEL,ROW,BG,GUARD,str(model.execution.platform),str(model.hormone.image)]
		paths.append_array(model.get("cinematic",{}).get("guardHalves",[]))
		var requested_guard: String=str(model.execution.guard)
		if not requested_guard.is_empty() and not requested_guard.begins_with(GUARD_ANIMATION):paths.append(requested_guard.split("?")[0])
		if not str(model.execution.image).is_empty():paths.append(model.execution.image)
		if not str(model.enemy.image).is_empty():paths.append(model.enemy.image)
		for entry in model.crew+model.modal.cards:
			if not str(entry.image).is_empty():paths.append(entry.image)
		if not model.modal.lottery.is_empty():
			paths.append(lottery.FRAME)
			for reel in model.modal.lottery:
				for token in reel.tokens:
					if not str(token.image).is_empty():paths.append(token.image)
		return paths

	func _layout_load_failure() -> void:
		load_failure.position=Vector2(24,24)
		load_failure.size=Vector2(maxf(120,size.x-48),maxf(160,size.y-48))

	func _prepare(ticket: int) -> void:
		load_failure.hide()
		await super._prepare(ticket)
		if ticket!=epoch or not busy:return
		busy=false
		load_message.text="海軍本部畫面未能完成載入。可以重試，或先返回大廳。"
		load_failure.show()
		show()
		surface_ready.emit()

class ImportedSoundTransport extends "res://native_sound_transport.gd":
	var sfx_bus: Node
	func _ready() -> void:
		for kind in ['tap','select','confirm','cancel','draw','reward','heal','danger','victory','defeat']:
			var path: String='res://board-cue-'+kind+'.wav'
			var stream: AudioStreamWAV
			if FileAccess.file_exists(path):stream=AudioStreamWAV.load_from_buffer(FileAccess.get_file_as_bytes(path))
			elif ResourceLoader.exists(path,"AudioStreamWAV"):stream=ResourceLoader.load(path,"AudioStreamWAV") as AudioStreamWAV
			if stream!=null:buffers['fallback:'+kind]=stream
		loader=BoardSfxAudioLoader.new();loader.registry=sfx_bus;loader.asset_root=asset_root
		loader.audio_event.connect(_loaded);add_child(loader)

	var external_voices: Dictionary={}
	func play_voice(id: String,key: String,volume: float) -> bool:
		if closed or not buffers.has(key):return false
		stop_voice(id);var token:="ui-source:"+id;external_voices[id]=token
		var finish:=func():external_voices.erase(id);voice_ended.emit(id)
		if not sfx_bus.call("play_external_ui",buffers[key],volume,token,finish):external_voices.erase(id);return false
		return true
	func stop_voice(id: String) -> void:
		if external_voices.has(id):sfx_bus.call("stop_path",external_voices[id])
	func volume_voice(id: String,value: float) -> void:
		if external_voices.has(id):sfx_bus.call("external_volume",external_voices[id],value)
	func close_sound() -> void:
		for id in external_voices.keys():stop_voice(id)
		super.close_sound()

class PageLoadRecovery extends PanelContainer:
	var surface: Control
	var prepare_callback: Callable
	var paths_callback: Callable
	var title: String
	var leave_key: String

	func _init(owner_surface: Control,prepare: Callable,paths: Callable,caption: String,return_key: String="") -> void:
		surface=owner_surface;prepare_callback=prepare;paths_callback=paths;title=caption;leave_key=return_key

	func _ready() -> void:
		z_index=1000;mouse_filter=Control.MOUSE_FILTER_STOP
		var stack:=VBoxContainer.new();stack.add_theme_constant_override("separation",16)
		var message:=Label.new();message.text=title+"畫面未能完成載入。可以重試，或先返回大廳。";message.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;stack.add_child(message)
		var retry:=Button.new();retry.text="重試載入";retry.pressed.connect(_retry);stack.add_child(retry)
		var leave:=Button.new();leave.text="返回大廳" if leave_key.is_empty() else "返回主遊戲";leave.pressed.connect(func():
			if leave_key.is_empty():surface.get_parent().get("game_tools").command_requested.emit("backToLobbyBtn","")
			else:surface.emit_signal("command_requested",leave_key))
		stack.add_child(leave)
		add_child(stack);surface.resized.connect(_layout);_layout();hide()

	func _layout() -> void:
		position=Vector2(24,24);size=Vector2(maxf(120,surface.size.x-48),maxf(160,surface.size.y-48))

	func _retry() -> void:
		if not visible or bool(surface.get("busy")):return
		var cache: Node=surface.get("cache")
		for path in paths_callback.call():
			if cache.failed.has(path):cache.invalidate(path)
		var ticket: int=int(surface.get("epoch"))+1
		surface.set("epoch",ticket);surface.set("busy",true);hide();prepare_callback.call(ticket)

	func finish(ticket: int) -> void:
		if ticket!=int(surface.get("epoch")) or not bool(surface.get("busy")):return
		surface.set("busy",false);surface.show();show()
		if surface.has_signal("surface_ready"):surface.emit_signal("surface_ready")

class RecoverableWaterSevenPage extends "res://native_water_seven_page.gd":
	var load_recovery: PageLoadRecovery
	func _ready() -> void:
		super._ready();load_recovery=PageLoadRecovery.new(self,_prepare,_required_asset_paths,"水之七島");add_child(load_recovery)
	func _required_asset_paths() -> Array:
		var paths: Array=[PANEL,ROW]
		for entry in _descriptions():
			if not entry.get("image","").is_empty():paths.append(entry.image)
		if page=="dock":
			paths.append(model.shipImage)
			for slot in model.sockets:
				if not slot.image.is_empty():paths.append(slot.image)
		return paths
	func _descriptions() -> Array:
		var entries: Array=super._descriptions()
		# The foreman's portrait is optional; retain every source text and value.
		if page=="info" and not detail_mode and cache.failed.has(str(model.foreman.image)) and not entries.is_empty():
			if str(entries[0].get("image",""))==str(model.foreman.image):entries[0].erase("image")
		return entries
	func _prepare(ticket: int) -> void:
		load_recovery.hide();await super._prepare(ticket)
		if ticket==epoch and busy and page=="info" and cache.failed.has(str(model.foreman.image)):
			await super._prepare(ticket)
		load_recovery.finish(ticket)
	func close_surface() -> void:
		load_recovery.hide();super.close_surface();busy=false

class RecoverableImpelDownPage extends "res://native_impel_down_page.gd":
	var load_recovery: PageLoadRecovery
	func _ready() -> void:
		super._ready();load_recovery=PageLoadRecovery.new(self,_prepare,_required_asset_paths,"推進城");add_child(load_recovery)
	func _required_asset_paths() -> Array:
		var paths: Array=[PANEL,ROW,DUNGEON,model.background,model.captain.image,CAGE,EVENT_FRAME]
		if model.recruits.open and not model.team.open and model.event.spin==null:
			for row in model.recruits.cards:paths.append(row.image);paths.append(row.frame)
			paths.append(model.recruits.detail.image)
		else:
			for image in model.event.images:paths.append(image.path)
		return paths
	func _prepare(ticket: int) -> void:
		load_recovery.hide();busy=true
		# Let the previous view's queued scroll request finish before rows detach.
		await get_tree().process_frame
		if ticket!=epoch:return
		await super._prepare(ticket);load_recovery.finish(ticket)
	func close_surface() -> void:
		load_recovery.hide();super.close_surface()

class RecoverableSparPage extends "res://native_spar_page.gd":
	var load_recovery: PageLoadRecovery
	func _ready() -> void:
		super._ready();load_recovery=PageLoadRecovery.new(self,_prepare,_required_asset_paths,"切磋");add_child(load_recovery)
	func _required_asset_paths() -> Array:
		var paths: Array=[model.frame]
		for side in model.sides:
			for card in side.cards:paths.append(card.frame);paths.append(card.image)
		return paths
	func _prepare(ticket: int) -> void:
		load_recovery.hide();await super._prepare(ticket);load_recovery.finish(ticket)
	func close_surface() -> void:
		load_recovery.hide();super.close_surface()

class RecoverableSeaChestModal extends "res://native_sea_chest_modal.gd":
	var load_recovery: PageLoadRecovery
	func _ready() -> void:
		super._ready();load_recovery=PageLoadRecovery.new(self,_load,_required_asset_paths,"漂流寶箱");add_child(load_recovery)
	func apply_json(value: String) -> void:
		if get_parent().has_method("_track_direct_modal"):get_parent()._track_direct_modal(self,value)
		super.apply_json(value)
	func _required_asset_paths() -> Array:
		var paths: Array=[model.frame,"images/board/encounter_ui/encounter_action_button_frame.webp"]
		for entry in model.entries:
			for path in [entry.front,entry.back]:
				if not paths.has(path):paths.append(path)
		return paths
	func _load(ticket: int) -> void:
		load_recovery.hide();await super._load(ticket);load_recovery.finish(ticket)
	func close_surface() -> void:
		load_recovery.hide();super.close_surface()

class RecoverableYorkPage extends "res://native_york_page.gd":
	var load_recovery: PageLoadRecovery
	var load_started:=0
	var busy:=false
	func _ready() -> void:
		super._ready();load_recovery=PageLoadRecovery.new(self,_retry_load,_required_asset_paths,"約克解碼","id:exitButton");add_child(load_recovery)
	func _required_asset_paths() -> Array:return wanted
	func apply_json(value: String) -> void:
		var projected: Dictionary=JSON.parse_string(value)
		for card in projected.get("bank",[]):_current_clue_portrait(card)
		for slot in projected.get("slots",[]):
			if slot.get("card") is Dictionary:_current_clue_portrait(slot.card)
		value=JSON.stringify(projected)
		if projected==model and visible:return
		load_recovery.hide();load_started=Time.get_ticks_msec();super.apply_json(value);busy=not assets_ready
		load_recovery.leave_key="id:resultClose" if model.mode=="result" else "id:exitButton"
	func _present() -> void:
		super._present()
		# JSON numbers are floats in Godot; source DOM bank IDs are integers.
		for row in bank:
			if row.button.visible and int(row.value)>0:row.button.set_meta("key","bank:"+str(int(row.value)))
	func _current_clue_portrait(card: Dictionary) -> void:
		if int(card.get("value",0))==12 and card.get("portrait","")=="images/board/islands/postgame_boss_loki_island.webp":
			card.portrait="images/board/islands/postgame_boss_oars_island.webp"
	func _process(delta: float) -> void:
		super._process(delta);busy=not assets_ready
		if busy and Time.get_ticks_msec()-load_started>=21000:
			set_process(false);load_recovery.finish(epoch)
	func _retry_load(ticket: int) -> void:
		if ticket!=epoch:return
		load_started=Time.get_ticks_msec();assets_ready=false;_load();busy=not assets_ready;set_process(busy)
	func close_surface() -> void:
		load_recovery.hide();super.close_surface();busy=false

class OwnedArenaModal extends ResponsiveArenaModal:
	func apply_json(value: String) -> void:
		get_parent()._track_direct_modal(self,value);super.apply_json(value)

class OwnedCompassModal extends "res://native_compass_modal.gd":
	func apply_json(value: String) -> void:
		get_parent()._track_direct_modal(self,value);super.apply_json(value)

class OwnedEncounterModal extends "res://native_encounter_modal.gd":
	func apply_json(value: String) -> void:
		get_parent()._track_direct_modal(self,value);super.apply_json(value)

class OwnedFinalRitualModal extends "res://native_final_ritual_modal.gd":
	func apply_json(value: String) -> void:
		get_parent()._track_direct_modal(self,value);super.apply_json(value)

class OwnedMapInfoModal extends "res://native_map_info_modal.gd":
	func apply_json(value: String) -> void:
		get_parent()._track_direct_modal(self,value);super.apply_json(value)

class OwnedResearchModal extends "res://native_research_modal.gd":
	func apply_json(value: String) -> void:
		get_parent()._track_direct_modal(self,value);super.apply_json(value)

class OwnedCpuShipMenu extends "res://native_cpu_ship_menu.gd":
	func apply_json(value: String) -> void:
		get_parent()._track_direct_modal(self,value);super.apply_json(value)
	func close_surface() -> void:
		super.close_surface()
		get_parent()._direct_modal_closed(self)

const Cache=preload("res://native_asset_cache.gd")
const MapView=preload("res://native_map_view.gd")
const Helm=preload("res://native_captain_helm.gd")
const Dice=preload("res://native_board_dice.gd")
const BoardNotice=preload("res://native_board_notice.gd")
const ShopModal=preload("res://native_shop_modal.gd")
const HospitalModal=preload("res://native_hospital_modal.gd")
const TavernReveal=preload("res://native_tavern_reveal.gd")
const CrewModal=preload("res://native_crew_modal.gd")
const CaptainModal=preload("res://native_captain_modal.gd")
const CarryModal=preload("res://native_carry_modal.gd")
const TrainingModal=preload("res://native_training_modal.gd")
const MoveLearnModal=preload("res://native_move_learn_modal.gd")
const CosmeticModal=preload("res://native_cosmetic_modal.gd")
const EvolutionHud=preload("res://native_evolution_hud.gd")
const NikaVideo=preload("res://native_nika_video.gd")
const NikaPost=preload("res://native_nika_post.gd")
const Draft=preload("res://native_draft_modal.gd")
var map_view: Control
var map_cache: Node
var helm: Control
var dice: Control
var choice_modal: Control
var board_notice: Control
var shop_modal: Control
var modal_pending:=false
var story_modal: Control
var modal_generation:=0
var modal_owner: Control
var modal_payload:=""
var modal_started:=0
var modal_load_recovery: PanelContainer
var modal_recovering:=false
var hospital_modal: Control
var tavern_modal: Control
var tavern_reveal: Control
var crew_modal: Control
var captain_modal: Control
var carry_modal: Control
var training_modal: Control
var move_learn_modal: Control
var cosmetic_modal: Control
var evolution_hud: Control
var nika_video: Control
var marineford_video: Control
var nika_post: Control
var sea_splash: Control
var draft_modal: Control
var cpu_strategy_modal: Control
var cpu_ship_menu: Control
var fleet_modal: Control
var ship_info_modal: Control
var codex_modal: Control
var adventure_gallery: Control
var water_seven_page: Control
var marineford_page: Control
var impel_down_page: Control
var mission_journal_modal: Control
var sea_train_layer: Control
var item_reveal_hud: Control
var sea_chest_modal: Control
var research_modal: Control
var reward_choice_modal: Control
var backpack_target_modal: Control
var backpack_modal: Control
var mission_board_modal: Control
var fighting_modal: Control
var save_modal: Control
var trade_modal: Control
var final_imu_modal: Control
var final_ritual_modal: Control
var final_route_effect: Control
var kuma_effect: Control
var compass_modal: Control
var map_info_modal: Control
var egghead_effect: Control
var york_page: Control
var spar_page: Control
var judicial_entry_modal: Control
var arena_modal: Control
var inversion_overview_modal: Control
var encounter_modal: Control
var yonko_modal: Control
var game_tools: Control
var shared_toasts: Control
var crew_level_up_hud: Control
var music_audio: Node
var ui_sound: Node
const FightingAdapter=preload("res://po_fighting_bridge_adapter.gd")
var fighting_adapter: RefCounted
var frame_watch: Dictionary={}
var gui_layer_sort_queued:=false
var ios_viewport_configured:=false
var ios_scenery: Dictionary={}
var ios_frame_transforms: Array=[]
var ios_modal_backdrops: Array=[]

func _enter_tree() -> void:
	if has_node("Battle"):
		var battle: Control=get_node("Battle")
		var unused_matte: Control=battle.matte
		battle.set_script(GuardedBattleStage)
		if is_instance_valid(unused_matte) and unused_matte.get_parent()==null:unused_matte.free()

func _ready() -> void:
	fighting_adapter=FightingAdapter.new(FightingAdapter.find_native(get_tree().root))
	preload("res://native_scroll_input.gd").install(self)
	shared_toasts=preload("res://native_shared_toasts.gd").new();shared_toasts.size=size;shared_toasts.z_index=340;add_child(shared_toasts);resized.connect(func():shared_toasts.size=size)
	map_cache=Cache.new()
	map_cache.use_mipmaps=true
	map_cache.asset_root=ProjectSettings.globalize_path("res://../../public")
	map_cache.mount_roots={"mobile":ProjectSettings.globalize_path("res://../../android/web")}
	add_child(map_cache)
	board_sfx_bus=BoardSfxBus.new();add_child(board_sfx_bus)
	music_audio=BoardMusicAudioLoader.new();music_audio.asset_root=map_cache.asset_root;add_child(music_audio);music_audio.asset_requested.connect(func(id):board_music_asset_requested.emit(id))
	ui_sound=ImportedSoundTransport.new();ui_sound.sfx_bus=board_sfx_bus;ui_sound.asset_root=map_cache.asset_root;add_child(ui_sound)
	var timeline: Node=get_node("Battle").timeline
	var old_audio: Node=timeline.audio
	var owned_audio:=ControlledBattleAudio.new();owned_audio.sfx_bus=board_sfx_bus;owned_audio.asset_root=old_audio.asset_root;owned_audio.native_required=old_audio.native_required;owned_audio.backend=old_audio.backend;timeline.add_child(owned_audio);timeline.audio=owned_audio;timeline.king.audio=owned_audio
	old_audio.close_audio();old_audio.queue_free()
	get_tree().node_added.connect(_watch_audio_control)
	get_tree().node_added.connect(_queue_gui_layer_sort)
	_queue_gui_layer_sort()
	_watch_audio_subtree(self)
	game_tools=preload("res://native_game_tools.gd").new();game_tools.cache=map_cache;game_tools.size=size;game_tools.z_index=104;add_child(game_tools);resized.connect(func():game_tools.size=size)
	adventure_gallery=preload("res://native_adventure_gallery.gd").new()
	adventure_gallery.cache=map_cache;adventure_gallery.size=size;adventure_gallery.z_index=120;add_child(adventure_gallery)
	adventure_gallery.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	resized.connect(func():adventure_gallery.size=size)
	map_view=MapView.new()
	map_view.cache=map_cache
	map_view.size=size
	map_view.z_index=0
	add_child(map_view)
	move_child(map_view,0)
	final_route_effect=preload("res://native_final_route_effect.gd").new();final_route_effect.cache=map_cache;final_route_effect.z_index=28;map_view.world.add_child(final_route_effect)
	final_gate_descent=FinalGateDescentEffect.new();final_gate_descent.cache=map_cache;map_view.world.add_child(final_gate_descent)
	kuma_effect=preload("res://native_kuma_effect.gd").new();kuma_effect.cache=map_cache;kuma_effect.z_index=30;map_view.world.add_child(kuma_effect)
	map_view.command_requested.connect(func(type,payload):map_command_json.emit(JSON.stringify({"type":type,"payload":payload})))
	helm=Helm.new()
	helm.cache=map_cache;helm.size=size;helm.hide()
	helm.z_index=100
	add_child(helm)
	# GUI hit testing follows sibling order, independently of z_index.
	# The full-screen tools must receive touches before the wheel underneath.
	move_child(game_tools,helm.get_index()+1)
	helm.command_requested.connect(func(action,player):helm_command_json.emit(JSON.stringify({"action":action,"playerId":player})))
	dice=Dice.new();dice.cache=map_cache;dice.size=size;dice.z_index=150
	add_child(dice)
	dice.finished.connect(func(id,result,error):board_dice_finished.emit(id,result,error))
	dice.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	choice_modal=ResponsiveChoiceModal.new();choice_modal.cache=map_cache;choice_modal.size=size;choice_modal.z_index=120
	add_child(choice_modal);choice_modal.command_requested.connect(func(key):modal_command.emit(key))
	choice_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	shop_modal=ShopModal.new();shop_modal.cache=map_cache;shop_modal.size=size;shop_modal.z_index=120
	add_child(shop_modal);shop_modal.command_requested.connect(func(key):modal_command.emit(key))
	shop_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	story_modal=ResponsiveStoryModal.new();story_modal.cache=map_cache;story_modal.size=size;story_modal.z_index=120
	add_child(story_modal);story_modal.command_requested.connect(func(key):modal_command.emit(key))
	story_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	hospital_modal=HospitalModal.new();hospital_modal.cache=map_cache;hospital_modal.size=size;hospital_modal.z_index=120
	add_child(hospital_modal);hospital_modal.command_requested.connect(func(key):modal_command.emit(key))
	hospital_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	tavern_modal=ResponsiveTavernModal.new();tavern_modal.cache=map_cache;tavern_modal.size=size;tavern_modal.z_index=120
	add_child(tavern_modal);tavern_modal.command_requested.connect(func(key):modal_command.emit(key))
	tavern_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	captain_modal=CaptainModal.new();captain_modal.cache=map_cache;captain_modal.size=size;captain_modal.z_index=120
	add_child(captain_modal);captain_modal.command_requested.connect(func(key):modal_command.emit(key))
	captain_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	crew_modal=CrewModal.new();crew_modal.cache=map_cache;crew_modal.size=size;crew_modal.z_index=120
	add_child(crew_modal);crew_modal.command_requested.connect(func(key):modal_command.emit(key))
	crew_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	carry_modal=CarryModal.new();carry_modal.cache=map_cache;carry_modal.size=size;carry_modal.z_index=120
	add_child(carry_modal);carry_modal.command_requested.connect(func(key):modal_command.emit(key))
	carry_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	training_modal=TrainingModal.new();training_modal.cache=map_cache;training_modal.size=size;training_modal.z_index=120
	add_child(training_modal);training_modal.command_requested.connect(func(key):modal_command.emit(key))
	training_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	move_learn_modal=MoveLearnModal.new();move_learn_modal.cache=map_cache;move_learn_modal.size=size;move_learn_modal.z_index=120
	add_child(move_learn_modal);move_learn_modal.command_requested.connect(func(key):modal_command.emit(key))
	move_learn_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	cosmetic_modal=CosmeticModal.new();cosmetic_modal.cache=map_cache;cosmetic_modal.size=size;cosmetic_modal.z_index=120
	add_child(cosmetic_modal);cosmetic_modal.command_requested.connect(func(key):modal_command.emit(key))
	cosmetic_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	tavern_reveal=FullscreenTavernReveal.new();tavern_reveal.cache=map_cache;tavern_reveal.size=size;tavern_reveal.z_index=200
	add_child(tavern_reveal)
	evolution_hud=EvolutionHud.new();evolution_hud.cache=map_cache;evolution_hud.size=size;evolution_hud.z_index=210
	add_child(evolution_hud)
	evolution_hud.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	nika_video=NikaVideo.new();nika_video.size=size;add_child(nika_video)
	marineford_video=NikaVideo.new();marineford_video.size=size;add_child(marineford_video)
	nika_post=NikaPost.new();nika_post.cache=map_cache;nika_post.size=size;add_child(nika_post)
	sea_splash=preload("res://native_sea_splash.gd").new();sea_splash.size=size;add_child(sea_splash)
	sea_splash.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():sea_splash.size=size)
	for surface in [nika_video,nika_post,marineford_video]:surface.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	resized.connect(func():nika_video.size=size;nika_post.size=size;marineford_video.size=size)
	resized.connect(func():evolution_hud.size=size)
	resized.connect(func():tavern_reveal.size=size)
	draft_modal=Draft.new();draft_modal.cache=map_cache;draft_modal.size=size;draft_modal.z_index=120;add_child(draft_modal);draft_modal.command_requested.connect(func(key):modal_command.emit(key));draft_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():draft_modal.size=size)
	save_modal=ResponsiveSaveModal.new();save_modal.cache=map_cache;save_modal.size=size;save_modal.z_index=120;add_child(save_modal);save_modal.command_requested.connect(func(key):modal_command.emit(key));save_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():save_modal.size=size)
	fighting_modal=preload("res://native_fighting_event_modal.gd").new();fighting_modal.cache=map_cache;fighting_modal.size=size;fighting_modal.z_index=120;add_child(fighting_modal);fighting_modal.command_requested.connect(func(key):modal_command.emit(key));fighting_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():fighting_modal.size=size)
	trade_modal=preload("res://native_trade_modal.gd").new();trade_modal.cache=map_cache;trade_modal.size=size;trade_modal.z_index=120;add_child(trade_modal);trade_modal.command_requested.connect(func(key):modal_command.emit(key));trade_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():trade_modal.size=size)
	final_imu_modal=RecoverableFinalImuModal.new();final_imu_modal.cache=map_cache;final_imu_modal.size=size;final_imu_modal.z_index=120;add_child(final_imu_modal);final_imu_modal.command_requested.connect(func(key):modal_command.emit(key));final_imu_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():final_imu_modal.size=size)
	final_ritual_modal=RecoverableFinalRitualModal.new();final_ritual_modal.cache=map_cache;final_ritual_modal.size=size;final_ritual_modal.z_index=120;add_child(final_ritual_modal);final_ritual_modal.command_requested.connect(func(key):modal_command.emit(key));final_ritual_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():final_ritual_modal.size=size)
	encounter_modal=OwnedEncounterModal.new();encounter_modal.cache=map_cache;encounter_modal.size=size;encounter_modal.z_index=120;add_child(encounter_modal);encounter_modal.command_requested.connect(func(key):modal_command.emit(key));encounter_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():encounter_modal.size=size)
	compass_modal=OwnedCompassModal.new();compass_modal.cache=map_cache;compass_modal.size=size;compass_modal.z_index=120;add_child(compass_modal);compass_modal.command_requested.connect(func(key):modal_command.emit(key));compass_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():compass_modal.size=size)
	map_info_modal=OwnedMapInfoModal.new();map_info_modal.cache=map_cache;map_info_modal.size=size;map_info_modal.z_index=120;add_child(map_info_modal);map_info_modal.command_requested.connect(func(key):modal_command.emit(key));map_info_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():map_info_modal.size=size)
	inversion_overview_modal=preload("res://native_inversion_overview_modal.gd").new();inversion_overview_modal.cache=map_cache;inversion_overview_modal.size=size;inversion_overview_modal.z_index=120;add_child(inversion_overview_modal);inversion_overview_modal.command_requested.connect(func(key):modal_command.emit(key));inversion_overview_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():inversion_overview_modal.size=size)
	arena_modal=OwnedArenaModal.new();arena_modal.cache=map_cache;arena_modal.size=size;arena_modal.z_index=120;add_child(arena_modal);arena_modal.command_requested.connect(func(key):modal_command.emit(key));arena_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():arena_modal.size=size)
	judicial_entry_modal=preload("res://native_judicial_entry.gd").new();judicial_entry_modal.cache=map_cache;judicial_entry_modal.size=size;judicial_entry_modal.z_index=120;add_child(judicial_entry_modal);judicial_entry_modal.command_requested.connect(func(key):modal_command.emit(key));judicial_entry_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():judicial_entry_modal.size=size)
	yonko_modal=preload("res://native_yonko_modal.gd").new();yonko_modal.cache=map_cache;yonko_modal.size=size;yonko_modal.z_index=120;add_child(yonko_modal);yonko_modal.command_requested.connect(func(key):modal_command.emit(key));yonko_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():yonko_modal.size=size)
	cpu_strategy_modal=preload("res://native_cpu_strategy_modal.gd").new();cpu_strategy_modal.cache=map_cache;cpu_strategy_modal.size=size;cpu_strategy_modal.z_index=120;add_child(cpu_strategy_modal);cpu_strategy_modal.command_requested.connect(func(key):modal_command.emit(key));cpu_strategy_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():cpu_strategy_modal.size=size)
	cpu_ship_menu=OwnedCpuShipMenu.new();cpu_ship_menu.cache=map_cache;cpu_ship_menu.size=size;cpu_ship_menu.z_index=110;add_child(cpu_ship_menu);cpu_ship_menu.command_requested.connect(func(kind,value):map_command_json.emit(JSON.stringify({"type":kind,"payload":value})));cpu_ship_menu.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():cpu_ship_menu.size=size)
	fleet_modal=preload("res://native_fleet_modal.gd").new();fleet_modal.cache=map_cache;fleet_modal.size=size;fleet_modal.z_index=120;add_child(fleet_modal);fleet_modal.command_requested.connect(func(key):modal_command.emit(key));fleet_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():fleet_modal.size=size)
	ship_info_modal=preload("res://native_ship_info_modal.gd").new();ship_info_modal.cache=map_cache;ship_info_modal.size=size;ship_info_modal.z_index=120;add_child(ship_info_modal);ship_info_modal.command_requested.connect(func(key):modal_command.emit(key));ship_info_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():ship_info_modal.size=size)
	codex_modal=preload("res://native_codex_modal.gd").new();codex_modal.cache=map_cache;codex_modal.size=size;codex_modal.z_index=120;add_child(codex_modal);codex_modal.command_requested.connect(func(key):modal_command.emit(key));codex_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():codex_modal.size=size)
	sea_train_layer=preload("res://native_sea_train_layer.gd").new();sea_train_layer.cache=map_cache;sea_train_layer.map_view=map_view;map_view.world.add_child(sea_train_layer)
	item_reveal_hud=preload("res://native_item_reveal_hud.gd").new();item_reveal_hud.cache=map_cache;item_reveal_hud.size=size;item_reveal_hud.z_index=395;add_child(item_reveal_hud);item_reveal_hud.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():item_reveal_hud.size=size)
	research_modal=OwnedResearchModal.new();research_modal.cache=map_cache;research_modal.size=size;research_modal.z_index=120;add_child(research_modal);research_modal.command_requested.connect(func(key):modal_command.emit(key));research_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():research_modal.size=size)
	sea_chest_modal=RecoverableSeaChestModal.new();sea_chest_modal.cache=map_cache;sea_chest_modal.size=size;sea_chest_modal.z_index=120;add_child(sea_chest_modal);sea_chest_modal.command_requested.connect(func(key):modal_command.emit(key));sea_chest_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():sea_chest_modal.size=size)
	reward_choice_modal=preload("res://native_reward_choice_modal.gd").new();reward_choice_modal.cache=map_cache;reward_choice_modal.size=size;reward_choice_modal.z_index=120;add_child(reward_choice_modal);reward_choice_modal.command_requested.connect(func(key):modal_command.emit(key));reward_choice_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():reward_choice_modal.size=size)
	backpack_target_modal=preload("res://native_backpack_target_modal.gd").new();backpack_target_modal.cache=map_cache;backpack_target_modal.size=size;backpack_target_modal.z_index=120;add_child(backpack_target_modal);backpack_target_modal.command_requested.connect(func(key):modal_command.emit(key));backpack_target_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():backpack_target_modal.size=size)
	backpack_modal=preload("res://native_backpack_modal.gd").new();backpack_modal.cache=map_cache;backpack_modal.size=size;backpack_modal.z_index=120;add_child(backpack_modal);backpack_modal.command_requested.connect(func(key):modal_command.emit(key));backpack_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():backpack_modal.size=size)
	mission_board_modal=preload("res://native_mission_board_modal.gd").new();mission_board_modal.cache=map_cache;mission_board_modal.size=size;mission_board_modal.z_index=120;add_child(mission_board_modal);mission_board_modal.command_requested.connect(func(key):modal_command.emit(key));mission_board_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():mission_board_modal.size=size)
	mission_journal_modal=preload("res://native_mission_journal_modal.gd").new();mission_journal_modal.cache=map_cache;mission_journal_modal.size=size;mission_journal_modal.z_index=120;add_child(mission_journal_modal);mission_journal_modal.command_requested.connect(func(key):modal_command.emit(key));mission_journal_modal.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():mission_journal_modal.size=size)
	water_seven_page=RecoverableWaterSevenPage.new();water_seven_page.cache=map_cache;water_seven_page.size=size;water_seven_page.z_index=120;add_child(water_seven_page);water_seven_page.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():water_seven_page.size=size)
	marineford_page=ResponsiveMarinefordPage.new();marineford_page.cache=map_cache;marineford_page.size=size;marineford_page.z_index=120;add_child(marineford_page);marineford_page.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():marineford_page.size=size)
	impel_down_page=RecoverableImpelDownPage.new();impel_down_page.cache=map_cache;impel_down_page.size=size;impel_down_page.z_index=19;add_child(impel_down_page);impel_down_page.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():impel_down_page.size=size)
	spar_page=RecoverableSparPage.new();spar_page.cache=map_cache;spar_page.size=size;spar_page.z_index=121;add_child(spar_page);spar_page.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():spar_page.size=size)
	york_page=RecoverableYorkPage.new();york_page.cache=map_cache;york_page.size=size;york_page.z_index=122;add_child(york_page);york_page.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():york_page.size=size)
	egghead_effect=preload("res://native_egghead_effect.gd").new();egghead_effect.cache=map_cache;egghead_effect.map_view=map_view;egghead_effect.size=size;egghead_effect.z_index=123;add_child(egghead_effect);egghead_effect.visibility_changed.connect(func():map_controls_visibility_changed.emit());resized.connect(func():egghead_effect.size=size)
	for surface in [choice_modal,shop_modal,story_modal,hospital_modal,tavern_modal,captain_modal,crew_modal,carry_modal,training_modal,move_learn_modal,cosmetic_modal,draft_modal,save_modal,fighting_modal,trade_modal,final_imu_modal,yonko_modal,encounter_modal,compass_modal,map_info_modal,arena_modal,judicial_entry_modal,inversion_overview_modal,final_ritual_modal,cpu_strategy_modal,cpu_ship_menu,fleet_modal,ship_info_modal,codex_modal,mission_journal_modal,mission_board_modal,backpack_modal,backpack_target_modal,reward_choice_modal,sea_chest_modal,research_modal]:
		surface.surface_ready.connect(func():_modal_ready(surface))
	board_notice=BoardNotice.new();board_notice.cache=map_cache;board_notice.size=size;board_notice.z_index=15
	add_child(board_notice)
	var battle: Control=get_node("Battle")
	battle.z_index=20
	crew_level_up_hud=preload("res://native_crew_level_up_hud.gd").new()
	crew_level_up_hud.cache=map_cache
	crew_level_up_hud.mission_notice=battle.timeline.notices
	crew_level_up_hud.size=size;crew_level_up_hud.z_index=341;add_child(crew_level_up_hud)
	resized.connect(func():crew_level_up_hud.size=size)
	battle.visibility_changed.connect(func():
		if battle.visible:close_adventure_gallery()
		map_controls_visibility_changed.emit())
	# Loading a save also closes an already hidden battle. Its transition still
	# locks commands for 260 ms; the battle itself emits no visibility change
	# when that lock ends. Observe the actual transition surface as well.
	battle.entry.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	battle.timeline.turn_banner.visibility_changed.connect(func():map_controls_visibility_changed.emit())
	resized.connect(func():map_view.size=size;helm.size=size;dice.size=size;choice_modal.size=size;board_notice.size=size;shop_modal.size=size;story_modal.size=size;hospital_modal.size=size;tavern_modal.size=size;tavern_reveal.size=size;crew_modal.size=size;captain_modal.size=size;carry_modal.size=size;training_modal.size=size;move_learn_modal.size=size;cosmetic_modal.size=size)
	if OS.get_name()=="iOS":_configure_ios_viewport()

func _configure_ios_viewport() -> void:
	# The host keeps controls inside the safe area. Extend the scenery to the
	# viewport, and give the independent turn layer the same origin as its view.
	if ios_viewport_configured:return
	ios_viewport_configured=true
	var battle: Control=get_node("Battle")
	resized.connect(_sync_ios_viewport)
	get_viewport().size_changed.connect(_sync_ios_viewport)
	battle.view.resized.connect(_sync_ios_viewport)
	battle.view.background.resized.connect(_sync_ios_viewport)
	_configure_ios_scene_backdrops()
	_collect_ios_scenery()
	RenderingServer.frame_pre_draw.connect(_prepare_ios_scenery_frame)
	RenderingServer.frame_post_draw.connect(_restore_ios_scenery_frame)
	set_notify_transform(true)
	_sync_ios_viewport.call_deferred()

func _notification(what: int) -> void:
	if what==NOTIFICATION_TRANSFORM_CHANGED and ios_viewport_configured and is_node_ready():
		_sync_ios_viewport.call_deferred()

func _sync_ios_viewport() -> void:
	var battle: Control=get_node("Battle")
	var viewport_rect:=get_viewport().get_visible_rect()
	var map_rect:=get_global_transform_with_canvas().affine_inverse()*viewport_rect
	map_view.position=map_rect.position
	map_view.size=map_rect.size
	var battle_rect:=battle.get_global_transform_with_canvas().affine_inverse()*viewport_rect
	battle.matte.position=battle_rect.position
	battle.matte.size=battle_rect.size
	var view_rect: Rect2=battle.view.get_global_transform_with_canvas().affine_inverse()*viewport_rect
	battle.view.background.position=view_rect.position
	battle.view.background.size=view_rect.size
	var turn_layer:=battle.timeline.turn_banner.get_parent() as CanvasLayer
	turn_layer.transform=battle.view.get_global_transform_with_canvas()
	_sync_ios_modal_backdrops()

func _configure_ios_scene_backdrops() -> void:
	# These roots retain the safe-area dimensions used by every command and label.
	for entry in [
		[choice_modal,"081925"],[shop_modal,"081925"],[story_modal,"000000"],
		[hospital_modal,"081925"],[tavern_modal,"081925"],[captain_modal,"08111c"],
		[crew_modal,"081925"],[carry_modal,"081925"],[training_modal,"081925"],
		[move_learn_modal,"071b25"],[cosmetic_modal,"071b25"],[draft_modal,"000000"],
		[save_modal,"061722"],[trade_modal,"d2dde3"],[final_imu_modal,"020203"],
		[yonko_modal,"070913"],[encounter_modal,"030b12"],[compass_modal,"000000"],
		[map_info_modal,"030b12"],[arena_modal,"09141c"],[judicial_entry_modal,"060f19"],
		[inversion_overview_modal,"07141e"],[final_ritual_modal,"030811"],
		[cpu_strategy_modal,"061722"],[cpu_ship_menu,"00000000"],[fleet_modal,"061722"],
		[ship_info_modal,"061722"],[codex_modal,"061722"],[mission_journal_modal,"071b2a"],
		[mission_board_modal,"071b2a"],[backpack_modal,"071b2a"],[backpack_target_modal,"071b2a"],
		[reward_choice_modal,"081925"],[sea_chest_modal,"040b12"],[research_modal,"06151f"],
		[water_seven_page,"071b2a"],[marineford_page,"000000"],[impel_down_page,"07151f"],
		[spar_page,"040c13"],[york_page,"000000"],[adventure_gallery,"000000"],
		[tavern_reveal,"100e12"],[nika_video,"00000000"],[marineford_video,"00000000"],
		[nika_post,"00000000"],[evolution_hud,"00000000"],[item_reveal_hud,"00000000"],
		[sea_splash,"00000000"]]:
		_ios_add_modal_backdrop(entry[0],Color(entry[1]))
	_ios_add_modal_backdrop(choice_modal.island_page,Color("071521"))
	var battle: Control=get_node("Battle")
	for owner in [battle.zephyr_story,battle.lineage_view,battle.tot_stage,battle.intro.enma]:
		_ios_add_modal_backdrop(owner,Color.TRANSPARENT)

func _ios_add_modal_backdrop(owner: Control,color: Color) -> void:
	if not is_instance_valid(owner) or owner.has_meta("ios_viewport_backdrop"):return
	owner.clip_contents=false
	var backdrop:=ColorRect.new()
	backdrop.name="IosViewportBackdrop"
	backdrop.color=color
	backdrop.mouse_filter=Control.MOUSE_FILTER_IGNORE if owner.mouse_filter==Control.MOUSE_FILTER_IGNORE else Control.MOUSE_FILTER_PASS
	backdrop.z_index=-1
	owner.add_child(backdrop)
	owner.move_child(backdrop,0)
	owner.set_meta("ios_viewport_backdrop",backdrop)
	ios_modal_backdrops.append({"owner":owner,"backdrop":backdrop})
	owner.visibility_changed.connect(_sync_ios_modal_backdrops)

func _ios_resolve(owner: Object,path: String) -> Variant:
	var value: Variant=owner
	for key in path.split("."):
		if value is Dictionary or value is Object:value=value.get(key)
		else:return null
	return value

func _ios_register_scenery(owner: Control,paths: Array) -> void:
	if not is_instance_valid(owner):return
	for path: String in paths:
		var node: Variant=_ios_resolve(owner,path)
		_ios_register_scenery_node(owner,node)

func _ios_register_scenery_node(owner: Control,node: Variant) -> void:
	if not node is Control or ios_scenery.has(node.get_instance_id()):return
	node.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var ancestor: Node=node.get_parent()
	while ancestor!=null and ancestor!=self:
		if ancestor is Control:ancestor.clip_contents=false
		ancestor=ancestor.get_parent()
	ios_scenery[node.get_instance_id()]={"node":node,"owner":owner}

func _collect_ios_scenery() -> void:
	_ios_register_scenery(story_modal,["background","opening_fx.sky_image","opening_fx.flash",\
		"cinematic_fx.sky","cinematic_fx.base_gradient","cinematic_fx.sea","cinematic_fx.vignette","cinematic_fx.letterbox"])
	_ios_story_layer("foreground","foregroundInset")
	_ios_story_layer("accent","accentInset")
	for owner in [choice_modal,shop_modal,hospital_modal,tavern_modal,captain_modal,crew_modal,carry_modal,\
		training_modal,move_learn_modal,cosmetic_modal,draft_modal,reward_choice_modal,sea_chest_modal,\
		research_modal,backpack_modal,backpack_target_modal,mission_board_modal,mission_journal_modal]:
		_ios_register_scenery(owner,["background"])
	_ios_register_scenery(save_modal,["scenery"])
	_ios_register_scenery(impel_down_page,["background"])
	_ios_register_scenery(marineford_page,["controls.background"])
	_ios_register_scenery(york_page,["background","shade"])
	_ios_register_scenery(compass_modal,["background","shade"])
	_ios_register_scenery(yonko_modal,["background","shade"])
	_ios_register_scenery(final_imu_modal,["layers.day","layers.dark","vignette","pressure"])
	_ios_register_scenery(final_ritual_modal,["table","overlay"])
	_ios_register_scenery(nika_post,["background","veil","light"])
	_ios_register_scenery(evolution_hud,["backdrop"])
	_ios_register_scenery(item_reveal_hud,["backdrop"])
	for owner in [nika_video,marineford_video]:_ios_register_scenery(owner,["backdrop","frame_background"])
	for layer in sea_splash.layers.values():_ios_register_scenery(layer,["backdrop"])
	var battle: Control=get_node("Battle")
	_ios_register_scenery(battle.zephyr_story,["background","picture","shade","flash"])
	_ios_register_scenery(battle.lineage_view,["controls.background"])
	_ios_register_scenery(battle.tot_stage,["background"])
	_ios_register_scenery(battle.intro.enma,["background","shade","flash"])
	for slot in battle.intro.enma.slots:_ios_register_scenery_node(battle.intro.enma,slot.image)

func _ios_story_layer(layer: String,inset: String) -> void:
	var rect: Rect2=story_modal._inset_rect(str(story_modal.model.get(inset,"")))
	var full_scene:=rect.is_equal_approx(Rect2(Vector2.ZERO,story_modal.size))
	for node in [story_modal.get(layer),story_modal.cinematic_fx.get(layer)]:
		if not node is Control:continue
		if full_scene:_ios_register_scenery_node(story_modal,node)
		else:ios_scenery.erase(node.get_instance_id())

func _sync_ios_modal_backdrops() -> void:
	if not ios_viewport_configured:return
	var viewport_rect:=get_viewport().get_visible_rect()
	for entry in ios_modal_backdrops:
		if not is_instance_valid(entry.owner):continue
		var rect: Rect2=entry.owner.get_global_transform_with_canvas().affine_inverse()*viewport_rect
		entry.backdrop.position=rect.position
		entry.backdrop.size=rect.size
	var reveal_rect:=tavern_reveal.get_global_transform_with_canvas().affine_inverse()*viewport_rect
	if tavern_reveal.ios_scene_rect!=reveal_rect:
		tavern_reveal.ios_scene_rect=reveal_rect
		tavern_reveal._layout()
		tavern_reveal.queue_redraw()

func _ios_set_transform(node: Control,value: Transform2D) -> void:
	node.rotation=value.get_rotation()
	node.scale=value.get_scale()
	node.position=value.origin-node.pivot_offset+value.basis_xform(node.pivot_offset)

func _prepare_ios_scenery_frame() -> void:
	if not ios_viewport_configured or not is_inside_tree():return
	_restore_ios_scenery_frame()
	_collect_ios_scenery()
	_sync_ios_modal_backdrops()
	var viewport_rect:=get_viewport().get_visible_rect()
	for key in ios_scenery.keys():
		var entry: Dictionary=ios_scenery[key]
		if not is_instance_valid(entry.node) or not is_instance_valid(entry.owner):
			ios_scenery.erase(key)
			continue
		var node: Control=entry.node
		if not node.is_visible_in_tree() or entry.owner.size.x<=0 or entry.owner.size.y<=0:continue
		var source_rect: Rect2=entry.owner.get_global_transform_with_canvas()*Rect2(Vector2.ZERO,entry.owner.size)
		var ratio:=maxf(viewport_rect.size.x/source_rect.size.x,viewport_rect.size.y/source_rect.size.y)
		var projection:=Transform2D(0,Vector2.ONE*ratio,0,viewport_rect.get_center()-source_rect.get_center()*ratio)
		var original:=node.get_transform()
		var parent_canvas:=node.get_global_transform_with_canvas()*original.affine_inverse()
		var expanded:=parent_canvas.affine_inverse()*projection*parent_canvas*original
		ios_frame_transforms.append({"node":node,"original":original,"expanded":expanded})
		_ios_set_transform(node,expanded)

func _restore_ios_scenery_frame() -> void:
	for entry in ios_frame_transforms:
		if is_instance_valid(entry.node) and entry.node.get_transform().is_equal_approx(entry.expanded):
			_ios_set_transform(entry.node,entry.original)
	ios_frame_transforms.clear()

func _exit_tree() -> void:
	_restore_ios_scenery_frame()
	if RenderingServer.frame_pre_draw.is_connected(_prepare_ios_scenery_frame):RenderingServer.frame_pre_draw.disconnect(_prepare_ios_scenery_frame)
	if RenderingServer.frame_post_draw.is_connected(_restore_ios_scenery_frame):RenderingServer.frame_post_draw.disconnect(_restore_ios_scenery_frame)

func _queue_gui_layer_sort(node: Node=null) -> void:
	if node!=null:
		if not node is Control:return
		var parent:=node.get_parent()
		if parent!=self and (parent==null or parent.get_parent()!=self):return
	if gui_layer_sort_queued:return
	gui_layer_sort_queued=true
	call_deferred("_sort_gui_layers")

func _sort_gui_layers() -> void:
	gui_layer_sort_queued=false
	if not is_inside_tree():return
	# Root GUI input follows sibling order, independently of visual z_index.
	# Preserve the full-modal focus of existing load-failure recovery surfaces.
	var layers: Array=[]
	for node in get_children():
		if not node is Control:continue
		if not node.visibility_changed.is_connected(_queue_gui_layer_sort):node.visibility_changed.connect(_queue_gui_layer_sort)
		var priority: int=node.z_index
		for child in node.get_children():
			var recovery: bool=child is PageLoadRecovery or (node==marineford_page and child==marineford_page.load_failure)
			if not recovery:continue
			if not child.visibility_changed.is_connected(_queue_gui_layer_sort):child.visibility_changed.connect(_queue_gui_layer_sort)
			if child.is_visible_in_tree():priority=maxi(priority,node.z_index+child.z_index)
		layers.append({"node":node,"z":priority,"index":node.get_index()})
	layers.sort_custom(func(a,b):return a.z<b.z if a.z!=b.z else a.index<b.index)
	for entry in layers:move_child(entry.node,get_child_count()-1)

func _input(event: InputEvent) -> void:
	if (event is InputEventScreenTouch and event.pressed) or (event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT) or (event is InputEventKey and event.pressed and not event.echo and event.keycode in [KEY_ENTER,KEY_SPACE]):audio_unlock_requested.emit()

func _track_direct_modal(current: Control,value: String) -> void:
	# show_* already registered this exact request before invoking the page.
	if modal_owner==current and modal_payload==value and (modal_pending or current.visible):return
	if modal_pending and modal_owner==null:
		modal_owner=current;modal_payload=value;modal_started=Time.get_ticks_msec();set_process(true)
	else:begin_modal_transition(current,value)

func _direct_modal_closed(current: Control) -> void:
	if modal_owner!=current or modal_recovering:return
	modal_owner=null;modal_pending=false;set_process(false)
	if modal_load_recovery!=null:modal_load_recovery.hide()

func _collect_modal_asset_paths(value: Variant,paths: Array) -> void:
	if value is String:
		var path: String=value.split("?")[0]
		if (path.begins_with("images/") or path.begins_with("mobile/")) and path.get_extension().to_lower() in ["png","webp","jpg","jpeg","svg","gif"] and not paths.has(path):paths.append(path)
	elif value is Dictionary:
		for entry in value.values():_collect_modal_asset_paths(entry,paths)
	elif value is Array:
		for entry in value:_collect_modal_asset_paths(entry,paths)

func _modal_required_paths(current: Control,value: String) -> Array:
	var paths: Array=[]
	_collect_modal_asset_paths(JSON.parse_string(value),paths)
	var script: Script=current.get_script()
	while script!=null:
		_collect_modal_asset_paths(script.get_script_constant_map(),paths)
		script=script.get_base_script()
	for property in current.get_property_list():
		if property.name=="frame_path":_collect_modal_asset_paths(current.get("frame_path"),paths)
	if current in [hospital_modal,shop_modal,tavern_modal,cpu_ship_menu]:_collect_modal_asset_paths(["mobile/art-ui/mobile-panel-v013.png","mobile/art-ui/mobile-row-v013.png"],paths)
	if current==choice_modal:_collect_modal_asset_paths("mobile/art-ui/mobile-panel-v013.png",paths)
	if current==sea_chest_modal:_collect_modal_asset_paths("images/board/encounter_ui/encounter_action_button_frame.webp",paths)
	if current==draft_modal:
		for file in ["draft_harbor_recruitment_bg.webp","draft_destiny_wheel.webp","draft_destiny_pointer.webp","draft_character_card_frame.webp","draft_boarding_stamp.webp"]:_collect_modal_asset_paths("images/board/draft_recruitment/"+file,paths)
	return paths

func _ensure_modal_recovery() -> void:
	if modal_load_recovery!=null:return
	modal_load_recovery=PanelContainer.new();modal_load_recovery.z_index=420;modal_load_recovery.mouse_filter=Control.MOUSE_FILTER_STOP
	modal_load_recovery.theme=Theme.new();modal_load_recovery.theme.default_font=preload("res://native_fonts.gd").weighted(550);modal_load_recovery.theme.default_font_size=14
	var stack:=VBoxContainer.new();stack.add_theme_constant_override("separation",16)
	var message:=Label.new();message.text="畫面未能完成載入。可以重試，或先返回大廳。";message.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;stack.add_child(message)
	var retry:=Button.new();retry.text="重試載入";retry.pressed.connect(_retry_modal_load);stack.add_child(retry)
	var leave:=Button.new();leave.text="返回大廳";leave.pressed.connect(func():game_tools.command_requested.emit("backToLobbyBtn",""));stack.add_child(leave)
	modal_load_recovery.add_child(stack);add_child(modal_load_recovery);resized.connect(_layout_modal_recovery);_layout_modal_recovery();modal_load_recovery.hide()

func _layout_modal_recovery() -> void:
	if modal_load_recovery==null:return
	modal_load_recovery.position=Vector2(24,24);modal_load_recovery.size=Vector2(maxf(120,size.x-48),maxf(160,size.y-48))

func _retry_modal_load() -> void:
	if modal_load_recovery==null or not modal_load_recovery.visible or modal_owner==null:return
	var current:=modal_owner;var value:=modal_payload
	for path in _modal_required_paths(current,value):
		if map_cache.failed.has(path):map_cache.invalidate(path)
	modal_recovering=true;current.close_surface();modal_recovering=false
	begin_modal_transition(current,value)
	current.apply_json(value)

func _process(_delta: float) -> void:
	if not modal_pending or modal_owner==null or modal_started<=0:return
	if Time.get_ticks_msec()-modal_started<21000:return
	_ensure_modal_recovery()
	if modal_load_recovery.visible:return
	# Only the currently requested modal is cancelled; gameplay awaits user action.
	modal_recovering=true;modal_owner.close_surface();modal_recovering=false;modal_load_recovery.show()

func _modal_ready(current: Control) -> void:
	if current!=modal_owner:
		current.close_surface()
		return
	modal_pending=false;set_process(false)
	if modal_load_recovery!=null:modal_load_recovery.hide()
	close_adventure_gallery()
	for surface in [choice_modal,shop_modal,story_modal,hospital_modal,tavern_modal,captain_modal,crew_modal,carry_modal,training_modal,move_learn_modal,cosmetic_modal,draft_modal,save_modal,fighting_modal,trade_modal,final_imu_modal,yonko_modal,encounter_modal,compass_modal,map_info_modal,arena_modal,judicial_entry_modal,inversion_overview_modal,final_ritual_modal,cpu_strategy_modal,cpu_ship_menu,fleet_modal,ship_info_modal,codex_modal,mission_journal_modal,mission_board_modal,backpack_modal,backpack_target_modal,reward_choice_modal,sea_chest_modal,research_modal]:
		if surface!=current:surface.close_surface()

func can_show_commands() -> bool:
	if adventure_gallery.visible:return false
	if sea_splash.visible:return false
	if egghead_effect.visible or york_page.visible or spar_page.visible or impel_down_page.visible:return false
	if marineford_page.visible:return false
	if research_modal.visible or sea_chest_modal.visible or sea_train_layer.active or item_reveal_hud.visible or reward_choice_modal.visible or backpack_target_modal.visible or backpack_modal.visible or water_seven_page.visible or mission_journal_modal.visible or mission_board_modal.visible:return false
	if draft_modal.visible or save_modal.visible or fighting_modal.visible or trade_modal.visible or final_imu_modal.visible or yonko_modal.visible or encounter_modal.visible or compass_modal.visible or map_info_modal.visible or judicial_entry_modal.visible or arena_modal.visible or inversion_overview_modal.visible or final_ritual_modal.visible or cpu_strategy_modal.visible or cpu_ship_menu.visible or fleet_modal.visible or ship_info_modal.visible or codex_modal.visible:return false
	var battle: Control=get_node("Battle")
	return not battle.visible and not (battle.entry and (battle.entry.active or battle.entry.closing)) and not battle.timeline.turn_banner.visible and not dice.visible and not choice_modal.visible and not shop_modal.visible and not story_modal.visible and not hospital_modal.visible and not tavern_modal.visible and not crew_modal.visible and not captain_modal.visible and not carry_modal.visible and not training_modal.visible and not move_learn_modal.visible and not cosmetic_modal.visible and not evolution_hud.visible and not nika_video.visible and not nika_post.visible and not modal_pending
func story_node_state_json(key: String) -> String:
	var empty: Dictionary={"visible":false,"rect":{"x":0,"y":0,"width":0,"height":0}}
	if modal_pending or not story_modal.is_visible_in_tree() or story_modal.blocked:return JSON.stringify(empty)
	if get_node("Battle").timeline.turn_banner.visible:return JSON.stringify(empty)
	if key not in ["story-screen","story-dialogue"]:return modal_button_state_json(key)
	var target: Control=story_modal.dialogue if key=="story-dialogue" else story_modal
	if not target.is_visible_in_tree():return JSON.stringify(empty)
	var rect: Rect2=target.get_global_rect()
	return JSON.stringify({"visible":true,"rect":{"x":rect.position.x,"y":rect.position.y,"width":rect.size.x,"height":rect.size.y}})

func modal_button_state_json(key: String) -> String:
	# CPU source queries use the same persistent buttons that receive touch.
	# Hidden pages and pending transitions cannot expose clickable controls.
	var result: Dictionary={"visible":false,"rect":{"x":0,"y":0,"width":0,"height":0}}
	if modal_pending:return JSON.stringify(result)
	for node in find_children("*","Button",true,false):
		if not node.is_visible_in_tree() or str(node.get_meta("key",""))!=key:continue
		var rect: Rect2=node.get_global_rect()
		result={"visible":not node.disabled,"rect":{"x":rect.position.x,"y":rect.position.y,"width":rect.size.x,"height":rect.size.y}}
		break
	return JSON.stringify(result)

func presentation_is_ready() -> bool:
	if impel_down_page.visible:return not impel_down_page.busy
	if marineford_page.visible:return not marineford_page.busy
	if water_seven_page.visible:return true
	if modal_pending:return false
	for surface in [choice_modal,shop_modal,story_modal,hospital_modal,tavern_modal,captain_modal,crew_modal,carry_modal,training_modal,move_learn_modal,cosmetic_modal,draft_modal,save_modal,fighting_modal,trade_modal,final_imu_modal,yonko_modal,encounter_modal,compass_modal,map_info_modal,arena_modal,judicial_entry_modal,inversion_overview_modal,final_ritual_modal,cpu_strategy_modal,cpu_ship_menu,fleet_modal,ship_info_modal,codex_modal,mission_journal_modal,mission_board_modal,backpack_modal,backpack_target_modal,reward_choice_modal,sea_chest_modal,research_modal]:
		if surface.visible:return true
	var battle: Control=get_node("Battle")
	if battle.visible:return battle.assets_ready()
	return map_view.background.texture!=null

func show_choice_modal(value: String) -> void:begin_modal_transition(choice_modal,value);choice_modal.apply_json(value)
func begin_modal_transition(current: Control=null,value: String="") -> void:
	modal_generation+=1;modal_pending=true;modal_owner=current;modal_payload=value;modal_started=Time.get_ticks_msec();story_modal.block_input();set_process(true)
	if modal_load_recovery!=null:modal_load_recovery.hide()
func close_choice_modal() -> void:
	choice_modal.close_surface()
	if modal_owner==choice_modal:
		modal_owner=null;modal_pending=false;set_process(false)
		if modal_load_recovery!=null:modal_load_recovery.hide()
func show_shop_modal(value: String) -> void:begin_modal_transition(shop_modal,value);shop_modal.apply_json(value)
func close_shop_modal() -> void:
	shop_modal.close_surface()
	if modal_owner==shop_modal:
		modal_owner=null;modal_pending=false;set_process(false)
		if modal_load_recovery!=null:modal_load_recovery.hide()
func show_story_modal(value: String) -> void:begin_modal_transition(story_modal,value);story_modal.apply_json(value)
func show_hospital_modal(value: String) -> void:begin_modal_transition(hospital_modal,value);hospital_modal.apply_json(value)
func show_tavern_modal(value: String) -> void:begin_modal_transition(tavern_modal,value);tavern_modal.apply_json(value)
func show_captain_modal(value: String) -> void:begin_modal_transition(captain_modal,value);captain_modal.apply_json(value)
func show_crew_modal(value: String) -> void:begin_modal_transition(crew_modal,value);crew_modal.apply_json(value)
func show_carry_modal(value: String) -> void:begin_modal_transition(carry_modal,value);carry_modal.apply_json(value)
func show_training_modal(value: String) -> void:begin_modal_transition(training_modal,value);training_modal.apply_json(value)
func show_move_learn_modal(value: String) -> void:begin_modal_transition(move_learn_modal,value);move_learn_modal.apply_json(value)
func show_cosmetic_modal(value: String) -> void:begin_modal_transition(cosmetic_modal,value);cosmetic_modal.apply_json(value)
func show_reward_choice_modal(value: String) -> void:begin_modal_transition(reward_choice_modal,value);reward_choice_modal.apply_json(value)
func show_backpack_target_modal(value: String) -> void:begin_modal_transition(backpack_target_modal,value);backpack_target_modal.apply_json(value)
func show_backpack_modal(value: String) -> void:begin_modal_transition(backpack_modal,value);backpack_modal.apply_json(value)
func show_mission_board_modal(value: String) -> void:begin_modal_transition(mission_board_modal,value);mission_board_modal.apply_json(value)
func show_mission_journal_modal(value: String) -> void:begin_modal_transition(mission_journal_modal,value);mission_journal_modal.apply_json(value)
func show_codex_modal(value: String) -> void:begin_modal_transition(codex_modal,value);codex_modal.apply_json(value)
func show_adventure_gallery(value: String) -> void:adventure_gallery.apply_json(value)
func close_adventure_gallery() -> void:adventure_gallery.close_surface()
func show_ship_info_modal(value: String) -> void:begin_modal_transition(ship_info_modal,value);ship_info_modal.apply_json(value)
func show_fleet_modal(value: String) -> void:begin_modal_transition(fleet_modal,value);fleet_modal.apply_json(value)
func show_cpu_strategy_modal(value: String) -> void:begin_modal_transition(cpu_strategy_modal,value);cpu_strategy_modal.apply_json(value)
func show_final_ritual_modal(value: String) -> void:begin_modal_transition(final_ritual_modal,value);final_ritual_modal.apply_json(value)
func show_judicial_entry_modal(value: String) -> void:begin_modal_transition(judicial_entry_modal,value);judicial_entry_modal.apply_json(value)
func show_arena_modal(value: String) -> void:begin_modal_transition(arena_modal,value);arena_modal.apply_json(value)
func show_inversion_overview_modal(value: String) -> void:begin_modal_transition(inversion_overview_modal,value);inversion_overview_modal.apply_json(value)
func show_map_info_modal(value: String) -> void:begin_modal_transition(map_info_modal,value);map_info_modal.apply_json(value)
func show_compass_modal(value: String) -> void:begin_modal_transition(compass_modal,value);compass_modal.apply_json(value)
func show_encounter_modal(value: String) -> void:begin_modal_transition(encounter_modal,value);encounter_modal.apply_json(value)
func show_yonko_modal(value: String) -> void:begin_modal_transition(yonko_modal,value);yonko_modal.apply_json(value)
func show_final_imu_modal(value: String) -> void:begin_modal_transition(final_imu_modal,value);final_imu_modal.apply_json(value)
func show_trade_modal(value: String) -> void:begin_modal_transition(trade_modal,value);trade_modal.apply_json(value)
func show_fighting_modal(value: String) -> void:begin_modal_transition(fighting_modal,value);fighting_modal.apply_json(value)
func show_save_modal(value: String) -> void:begin_modal_transition(save_modal,value);save_modal.apply_json(value)
func show_draft_modal(value: String) -> void:begin_modal_transition(draft_modal,value);draft_modal.apply_json(value)
func request_modal_close() -> void:
	modal_generation+=1;modal_pending=false;modal_owner=null;story_modal.block_input();set_process(false)
	if modal_load_recovery!=null:modal_load_recovery.hide()
	var token:=modal_generation
	call_deferred("_close_modal_if_current",token)
func _close_modal_if_current(token: int) -> void:
	if token!=modal_generation:return
	close_adventure_gallery()
	for surface in [choice_modal,shop_modal,story_modal,hospital_modal,tavern_modal,captain_modal,crew_modal,carry_modal,training_modal,move_learn_modal,cosmetic_modal,draft_modal,save_modal,fighting_modal,trade_modal,final_imu_modal,yonko_modal,encounter_modal,compass_modal,map_info_modal,arena_modal,judicial_entry_modal,inversion_overview_modal,final_ritual_modal,cpu_strategy_modal,cpu_ship_menu,fleet_modal,ship_info_modal,codex_modal,mission_journal_modal,mission_board_modal,backpack_modal,backpack_target_modal,reward_choice_modal,sea_chest_modal,research_modal]:surface.close_surface()
func show_board_notice(value: String) -> void:board_notice.apply_json(value)

func play_board_dice(id: String, value: String) -> void:close_adventure_gallery();dice.start(id,JSON.parse_string(value))
func cancel_board_dice(remote_id: String) -> void:dice.cancel(remote_id)
func hide_board_dice() -> void:dice.hide()

func open_helm_json(value: String) -> void:
	if not helm.visible:helm.motion.angle=0;helm.motion.inertia=false;helm.pointer=-1
	helm.apply_model(JSON.parse_string(value))
	helm._update_selection(true)
	helm.show()

func close_helm() -> void:
	helm.hide();helm.motion.inertia=false;helm.pointer=-1

func apply_map_json(value: String) -> void:
	map_view.apply_model(JSON.parse_string(value))

func test_map_ready() -> bool:
	return map_view.background.texture != null and map_view.surroundings.texture != null and map_cache.pending.is_empty()

func test_resize_window(width: int,height: int) -> void:get_window().size=Vector2i(width,height)
func test_frame_hash() -> String:
	var context:=HashingContext.new();context.start(HashingContext.HASH_SHA256);context.update(get_viewport().get_texture().get_image().get_data());return context.finish().hex_encode()
func test_begin_frame_watch() -> void:
	assert(not RenderingServer.frame_post_draw.is_connected(_test_record_frame),"Frame watch already active")
	frame_watch={"expected":test_frame_hash(),"frames":0,"changedFrames":0}
	RenderingServer.frame_post_draw.connect(_test_record_frame)
func _test_record_frame() -> void:
	frame_watch.frames+=1
	if test_frame_hash()!=frame_watch.expected:
		if frame_watch.changedFrames==0:get_viewport().get_texture().get_image().save_png("res://native-first-changed-frame.png")
		frame_watch.changedFrames+=1
func test_end_frame_watch_json() -> String:
	RenderingServer.frame_post_draw.disconnect(_test_record_frame)
	return JSON.stringify(frame_watch)
func test_frame_count() -> int:return int(frame_watch.get("frames",0))
func test_warm_assets_json(value: String) -> bool:
	return warm_assets_json(value)
func warm_assets_json(value: String) -> bool:
	var ready:=true
	for path in JSON.parse_string(value):
		if map_cache.request(path)==null:ready=false
	return ready

func _watch_audio_subtree(node: Node) -> void:
	_watch_audio_control(node)
	for child in node.get_children():_watch_audio_subtree(child)

func _watch_audio_control(node: Node) -> void:
	if not node is BaseButton or not is_ancestor_of(node) or node.has_meta('po_audio_hook'):return
	node.set_meta('po_audio_hook',true)
	node.pressed.connect(func():
		if not is_instance_valid(node) or node.disabled:return
		ui_control_activated.emit(JSON.stringify({'id':str(node.get_meta('original_control_id',node.name)),'text':node.text if node is Button else '', 'label':node.tooltip_text,'select':node is CheckBox or node is CheckButton or node.toggle_mode,'cue':str(node.get_meta('board_sfx','')),'disabled':node.disabled}))
	)

func test_shared_fonts() -> bool:
	var fonts=preload("res://native_fonts.gd")
	return fonts.file_reads==1 and fonts.weighted(550).base_font==fonts.base() and fonts.weighted(800).base_font==fonts.base() and fonts.weighted(850).base_font==fonts.base() and fonts.weighted(550)==fonts.weighted(550)

func test_map_after_battle(capture: bool=true) -> void:
	assert(not map_view.model.is_empty())
	assert(map_cache.failed.is_empty())
	assert(not get_node("Battle").visible)
	assert(helm.visible,"Own-turn helm did not appear after battle")
	assert(helm.z_index>get_node("Battle").z_index and get_node("Battle").z_index>5,"Map hit targets escaped underneath-scene ordering")
	var before: float=map_view.zoom
	map_view.fit_all()
	map_view.zoom_at(1.2,map_view.size/2.0)
	assert(map_view.zoom > 0 and before > 0)
	if capture:_capture_after_battle()

func _capture_after_battle() -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://native-map-after-battle-check.png")








# Private presentation-only SFX registry and mixer. Bytes arrive once from the
# same signed game program as the Source catalog; no media-manifest mutation.
class BoardSfxBus extends Node:
	signal catalog_ready(ok: bool, error: String)
	const MAX_VOICES := 6
	const ALIASES := {"click":"tap","error":"danger","notice":"select","dice":"draw","loot":"reward"}
	const DEFAULT_MIX := {"tap":0.35,"select":0.35,"confirm":0.40,"cancel":0.40,"draw":0.45,"switch":0.45,"reward":0.55,"heal":0.55,"danger":0.55,"statusUp":0.55,"statusDown":0.55,"victory":0.65,"defeat":0.65,"levelUp":0.65,"castDefault":0.58,"hitDefault":0.82,"knockout":0.72,"voiceCall":0.95,"voiceHit":0.95}
	const DEFAULT_PRIORITY := {"tap":10,"select":10,"confirm":20,"cancel":20,"draw":20,"switch":20,"reward":20,"heal":50,"danger":50,"statusUp":50,"statusDown":50,"victory":80,"defeat":80,"levelUp":80,"castDefault":50,"hitDefault":60,"knockout":80,"voiceCall":90,"voiceHit":90}
	var enabled := false
	var level := 0.0
	var generation := 0
	var epoch := 0
	var serial := 0
	var catalog_id := ""
	var status := "empty"
	var error := ""
	var closed := false
	var assets: Dictionary = {}
	var streams: Dictionary = {}
	var paths: Dictionary = {}
	var move_overrides: Array = []
	var cues: Dictionary = {}
	var voices: Dictionary = {}
	var seen: Dictionary = {}
	var seen_order: Array[String] = []
	var last_cue: Dictionary = {}
	var last_start := -1000000
	var last_priority := 0
	var action: Dictionary = {}
	var tasks: Array[int] = []
	var mix_bus_name := ""
	var metrics := {"played":0,"stopped":0,"evicted":0,"suppressed":0,"duplicates":0,"decoded":0}
	func _ready() -> void:
		mix_bus_name="BoardPrivateSfx-"+str(get_instance_id());AudioServer.add_bus();var index:=AudioServer.get_bus_count()-1;AudioServer.set_bus_name(index,mix_bus_name);AudioServer.set_bus_send(index,"Master")
		var limiter:=AudioEffectHardLimiter.new();limiter.ceiling_db=-1.0;limiter.pre_gain_db=0.0;AudioServer.add_bus_effect(index,limiter)

	func _safe_id(value: String) -> bool:
		if value.is_empty() or value.length()>80:return false
		for c in value:
			if not c in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-":return false
		return true
	func _digest(bytes: PackedByteArray) -> String:
		var hash:=HashingContext.new();hash.start(HashingContext.HASH_SHA256);hash.update(bytes);return hash.finish().hex_encode()
	func _kind(value: String) -> String:return value if cues.has(value) else str(ALIASES.get(value,value))
	func _fail(message: String) -> bool:
		status="error";error=message;catalog_ready.emit(false,message);return false
	func install_json(value: String) -> bool:
		if closed:return false
		var data: Variant=JSON.parse_string(value)
		if not data is Dictionary or int(data.get("schemaVersion",0))!=1:return _fail("Unknown SFX catalog schema")
		var identity:=str(data.get("catalogId",""))
		if not _safe_id(identity) or not data.get("assets") is Dictionary or not data.get("cues") is Dictionary:return _fail("Invalid SFX catalog")
		if data.assets.size()>48:return _fail("SFX catalog asset limit")
		var decoded_input: Dictionary={};var total:=0
		for key in data.assets:
			var id:=str(key);var item: Variant=data.assets[key]
			if not _safe_id(id) or not item is Dictionary:return _fail("Invalid SFX asset id")
			var format:=str(item.get("format",""));var count:=int(item.get("bytes",0));var sha:=str(item.get("sha256",""));var encoded:=str(item.get("dataBase64",""))
			if not format in ["wav","ogg","mp3"] or count<=0 or count>128*1024 or sha.length()!=64 or not sha.is_valid_hex_number(false) or encoded.length()>180000:return _fail("Invalid SFX asset metadata")
			var bytes:=Marshalls.base64_to_raw(encoded)
			if bytes.size()!=count or Marshalls.raw_to_base64(bytes)!=encoded or _digest(bytes)!=sha:return _fail("SFX asset bytes/SHA mismatch")
			total+=count
			if total>768*1024:return _fail("SFX catalog byte limit")
			decoded_input[id]={"format":format,"bytes":bytes,"gain":clampf(float(item.get("gain",1.0)),0,2)}
		for key in data.cues:
			var cue: Variant=data.cues[key]
			if not cue is Dictionary or not decoded_input.has(str(cue.get("assetId",""))):return _fail("Unknown SFX cue asset")
		var mapped: Variant=data.get("paths",{})
		if not mapped is Dictionary or mapped.size()>256:return _fail("Invalid SFX path map")
		for path in mapped:
			if not str(path).begins_with("audio/") or ":" in str(path) or "\\" in str(path) or ".." in str(path).split("/"):return _fail("Invalid SFX path")
			var entry: Variant=mapped[path]
			if entry is String:
				if not data.cues.has(entry) and not data.cues.has(str(ALIASES.get(entry,entry))):return _fail("Unknown mapped SFX cue")
			elif not entry is Dictionary or not decoded_input.has(str(entry.get("assetId",""))):return _fail("Unknown mapped SFX asset")
		var overrides: Variant=data.get("moveOverrides",[])
		if not overrides is Array or overrides.size()>128:return _fail("Invalid exact move override map")
		var exact_keys: Dictionary={}
		for item in overrides:
			if not item is Dictionary or not _safe_id(str(item.get("actorId",""))) or not item.get("formId") is String or str(item.formId).length()>100 or not _safe_id(str(item.get("moveId",""))) or not item.get("phase","") in ["cast","hit"] or not decoded_input.has(str(item.get("assetId",""))):return _fail("Invalid exact move override")
			if item.has("actorPhase") and not item.actorPhase in ["normal","black-turn"]:return _fail("Invalid exact move actor phase")
			if item.has("moveName") and (not item.moveName is String or item.moveName.length()>160):return _fail("Invalid exact move name")
			if not item.get("role","effect") in ["effect","casterVoice","castAccent","impact"]:return _fail("Invalid exact move role")
			var key:=JSON.stringify([item.actorId,item.formId,item.moveId,item.phase,item.get("actorPhase","*"),item.get("moveName","*")])
			if exact_keys.has(key):return _fail("Duplicate exact move override")
			exact_keys[key]=true
		move_overrides=overrides.duplicate(true)
		stop_all();epoch+=1;var accepted_epoch:=epoch;catalog_id=identity;status="loading";error="";assets=decoded_input;cues=data.cues.duplicate(true);paths=mapped.duplicate(true);streams.clear();seen.clear();seen_order.clear()
		tasks.append(WorkerThreadPool.add_task(func():
			var ready: Dictionary={};var failure:=""
			for id in decoded_input:
				var item: Dictionary=decoded_input[id];var stream: AudioStream
				match item.format:
					"ogg":stream=AudioStreamOggVorbis.load_from_buffer(item.bytes)
					"mp3":stream=AudioStreamMP3.load_from_buffer(item.bytes)
					"wav":stream=AudioStreamWAV.load_from_buffer(item.bytes)
				if stream==null or stream.get_length()<=0 or stream.get_length()>4.0:failure="SFX decode/duration rejected";break
				ready[id]=stream
			_publish_catalog.call_deferred(accepted_epoch,ready,failure)
		))
		return true
	func _publish_catalog(accepted_epoch: int, ready: Dictionary, failure: String) -> void:
		for task in tasks.duplicate():
			if WorkerThreadPool.is_task_completed(task):WorkerThreadPool.wait_for_task_completion(task);tasks.erase(task)
		if closed or accepted_epoch!=epoch:return
		if not failure.is_empty():_fail(failure);return
		streams=ready;status="ready";metrics.decoded=ready.size();catalog_ready.emit(true,"")
	func stream_for_path(path: String) -> AudioStream:
		if status!="ready":return null
		var prefix:="audio/board_game/sfx/private/"+catalog_id+"/"
		if path.begins_with(prefix):return streams.get(path.trim_prefix(prefix).get_basename())
		var descriptor: Variant=paths.get(path)
		if descriptor is String:descriptor=cues.get(_kind(descriptor))
		return streams.get(str(descriptor.get("assetId",""))) if descriptor is Dictionary else null
	func apply_settings_json(value: String) -> void:
		var data: Variant=JSON.parse_string(value)
		if closed or not data is Dictionary:return
		enabled=bool(data.get("enabled",false));level=clampf(float(data.get("volume",0)),0,1);generation=int(data.get("generation",generation))
		if not enabled or level<=0:stop_all();return
		for voice in voices.values():voice.player.volume_linear=voice.gain*level
	func _stop(id: String, evicted:=false) -> void:
		if not voices.has(id):return
		var voice: Dictionary=voices[id];voices.erase(id);voice.player.stop();voice.player.stream=null;voice.player.queue_free();metrics.stopped+=1
		if evicted:metrics.evicted+=1
		if voice.completion.is_valid():voice.completion.call()
	func stop_all() -> void:
		for id in voices.keys():_stop(id)
	func stop_scope(scope: String) -> void:
		for id in voices.keys():
			if str(voices[id].scope)==scope:_stop(id)
	func stop_path(path: String) -> void:
		for id in voices.keys():
			if str(voices[id].path)==path:_stop(id)
	func _admit(stream: AudioStream, gain: float, kind: String, priority: int, event_id: String, scope: String, path: String, completion:=Callable(),role:="effect",action_key:="") -> bool:
		if closed or not enabled or level<=0 or stream==null:metrics.suppressed+=1;return false
		var key:=scope+"|"+event_id+"|"+kind
		if not event_id.is_empty() and seen.has(key):metrics.duplicates+=1;return false
		var now:=Time.get_ticks_msec()
		if scope=="ui" and (now-int(last_cue.get(kind,-1000000))<80 or (now-last_start<45 and priority<=last_priority)):metrics.suppressed+=1;return false
		if voices.size()>=MAX_VOICES:
			var victim:=""
			for id in voices:
				if victim.is_empty() or int(voices[id].priority)<int(voices[victim].priority) or (int(voices[id].priority)==int(voices[victim].priority) and int(voices[id].serial)<int(voices[victim].serial)):victim=id
			if priority<int(voices[victim].priority):metrics.suppressed+=1;return false
			_stop(victim,true)
		serial+=1;var id:=str(serial);var player:=AudioStreamPlayer.new();var safe_gain:=clampf(gain,0,1)
		player.stream=stream;player.volume_linear=safe_gain*level;player.bus=mix_bus_name;add_child(player);voices[id]={"player":player,"gain":safe_gain,"kind":kind,"priority":priority,"serial":serial,"scope":scope,"path":path,"completion":completion,"role":role,"actionKey":action_key};player.finished.connect(func():_stop(id));player.play()
		if not event_id.is_empty():
			seen[key]=true;seen_order.append(key)
			while seen_order.size()>512:seen.erase(seen_order.pop_front())
		last_cue[kind]=now;last_start=now;last_priority=priority;metrics.played+=1;return true
	func play_external_ui(stream: AudioStream, gain: float, key: String, completion: Callable) -> bool:
		return _admit(stream,gain/maxf(level,0.00001),"legacy-"+key,1,"","ui",key,completion)
	func external_volume(key: String, gain: float) -> void:
		for voice in voices.values():
			if voice.path==key:voice.gain=clampf(gain/maxf(level,0.00001),0,1);voice.player.volume_linear=voice.gain*level
	func play_descriptor(descriptor: Dictionary, kind: String, event_id: String, scope: String, path: String, gain:=1.0) -> bool:
		var id:=str(descriptor.get("assetId",""))
		# Catalog clips have their own balanced mix; old cast/hit gain belongs
		# only to unknown verified-path fallback, never a second attenuation.
		var mixed:=clampf(float(descriptor.get("gain",assets.get(id,{}).get("gain",DEFAULT_MIX.get(kind,0.55)))),0,1)
		var priority:=clampi(int(descriptor.get("priority",cues.get(kind,{}).get("priority",DEFAULT_PRIORITY.get(kind,50)))),0,100)
		return _admit(streams.get(id),mixed,kind,priority,event_id,scope,path,Callable(),str(descriptor.get("role","effect")),_action_key(action))
	func play_cue_json(value: String) -> int:
		var data: Variant=JSON.parse_string(value)
		if not data is Dictionary:return 2
		var kind:=_kind(str(data.get("cue","")))
		if not cues.has(kind) or status!="ready":return 0
		return 1 if play_descriptor(cues[kind],kind,str(data.get("eventId","")),str(data.get("scope","ui")),"",float(data.get("gain",1))) else 2
	func begin_action_json(value: String) -> void:
		var data: Variant=JSON.parse_string(value)
		if data is Dictionary:
			var next_key:=_action_key(data)
			for id in voices.keys():
				if voices[id].get("role","")=="casterVoice" and voices[id].get("actionKey","")!=next_key:_stop(id)
			action=data
	func reset_battle_context() -> void:
		stop_scope("battle");action={}
	func _action_key(data: Dictionary) -> String:
		return JSON.stringify([str(data.get("actorId","")),str(data.get("formId","")),str(data.get("moveId","")),str(data.get("id",""))])
	func _move_descriptor(phase: String) -> Dictionary:
		if not phase in ["cast","hit"]:return {}
		var selected: Dictionary={};var specificity:=-1
		for item in move_overrides:
			if item.phase!=phase or item.actorId!=str(action.get("actorId","")) or item.formId!=str(action.get("formId","")) or item.moveId!=str(action.get("moveId","")):continue
			if item.has("actorPhase") and item.actorPhase!=str(action.get("actorPhase","")):continue
			if item.has("moveName") and item.moveName!=str(action.get("moveName","")):continue
			var score:=(2 if item.has("actorPhase") else 0)+(1 if item.has("moveName") else 0)
			if score>specificity:selected=item;specificity=score
		return selected
	func _exact_event_id(descriptor: Dictionary,phase: String) -> String:
		return _action_key(action)+"|"+phase+"|"+str(descriptor.get("assetId","")) if descriptor.get("role","")=="casterVoice" else ""
	func play_exact_role(path: String,gain: float,phase: String,role: String) -> bool:
		if status!="ready" or role!="casterVoice" or phase!="cast":return false
		var descriptor:=_move_descriptor(phase)
		if descriptor.is_empty() or descriptor.get("role","")!=role:return false
		return play_descriptor(descriptor,"castDefault",_exact_event_id(descriptor,phase),"battle",path,gain)
	func has_battle_override(path: String,phase: String="") -> bool:
		if status!="ready":return false
		if not _move_descriptor(phase).is_empty() or paths.has(path):return true
		return cues.has(str(action.get("statusCue","statusUp"))) if phase.is_empty() and str(action.get("type","")) in ["status","heal","passive-opening"] else false
	func play_battle(path: String, gain: float, fallback: AudioStream,phase: String="") -> bool:
		var descriptor: Variant=_move_descriptor(phase);var kind:="castDefault" if phase=="cast" else "hitDefault" if phase=="hit" else "originalBattle"
		var priority:=90 if path in action.get("voicePaths",[]) else 50
		if status!="ready":return _admit(fallback,gain,kind,priority,"","battle",path)
		if descriptor.is_empty():descriptor=paths.get(path)
		if descriptor is String:kind=_kind(descriptor);descriptor=cues.get(kind)
		if not descriptor is Dictionary and phase.is_empty() and str(action.get("type","")) in ["status","heal","passive-opening"]:
			kind=str(action.get("statusCue","statusUp"));descriptor=cues.get(kind)
		# Only authored phase callers can use exact technique overrides. All other
		# boss/status/voice paths retain their original path or explicit cue policy.
		if descriptor is Dictionary:
			if priority==90:descriptor=descriptor.duplicate();descriptor.priority=maxi(90,int(descriptor.get("priority",50)))
			return play_descriptor(descriptor,kind,_exact_event_id(descriptor,phase),"battle",path,gain)
		return _admit(fallback,gain,kind,priority,"","battle",path)
	func state_json() -> String:
		return JSON.stringify({"status":status,"error":error,"catalogId":catalog_id,"assets":streams.size(),"voices":voices.size(),"enabled":enabled,"volume":level,"generation":generation,"metrics":metrics,"closed":closed,"mixBus":mix_bus_name,"limiterCeilingDb":-1.0})
	func close() -> void:
		if closed:return
		closed=true;epoch+=1;stop_all()
		for task in tasks:WorkerThreadPool.wait_for_task_completion(task)
		tasks.clear();assets.clear();streams.clear();paths.clear();move_overrides.clear();cues.clear();seen.clear();seen_order.clear();action={}
		var index:=AudioServer.get_bus_index(mix_bus_name)
		if index>0:AudioServer.remove_bus(index)
	func _exit_tree() -> void:close()

# Three pinned edited cues share the original transport and original JS manager.
# Index installation carries no audio bytes; requests decode one pinned cue lazily.
class BoardMusicAudioLoader extends "res://native_audio_transport.gd":
	signal asset_requested(id: String)
	const BANK_ID := "board-edited-music-v3"
	const MAX_RAW_BYTES := 922340
	const PINS := {
		"sailing":{"id":"sailing","format":"ogg","filename":"board_sailing_v3.ogg","path":"audio/board_game/bgm_new/board_sailing_v3.ogg","virtualPath":"audio/board_game/bgm_new/board_sailing_v3.ogg","bytes":296425,"sha256":"f2a9d35eb5c58c19147d5ebf2f8464210af6c60111cf0b8a09d95baa4d3c624e","durationMs":42000},
		"battle":{"id":"battle","format":"ogg","filename":"board_battle_v3.ogg","path":"audio/board_game/bgm_new/board_battle_v3.ogg","virtualPath":"audio/board_game/bgm_new/board_battle_v3.ogg","bytes":310271,"sha256":"de897dc30d1ae83dedaa9f9f9caa5b4323333f111659649790ac02382f4f3923","durationMs":42000},
		"boss":{"id":"boss","format":"ogg","filename":"board_boss_v3.ogg","path":"audio/board_game/bgm_new/board_boss_v3.ogg","virtualPath":"audio/board_game/bgm_new/board_boss_v3.ogg","bytes":315644,"sha256":"f0646bff68c5d1be5e18709e7491500297ba39fa065dcdc3b14f5079dba4b694","durationMs":42000}
	}
	var index_ready:=false
	var music_streams: Dictionary={}
	var music_order: Array[String]=[]
	var music_pending: Dictionary={}
	var music_epoch:=0
	var music_metrics:={"requests":0,"decoded":0,"rejected":0,"cacheHits":0,"rawBytes":0}
	func _pinned(path: String) -> String:
		for id in PINS:
			if PINS[id].path==path:return id
		return ""
	func _matches(item: Variant, pin: Dictionary) -> bool:
		if not item is Dictionary:return false
		for key in pin:
			if item.get(key)!=pin[key]:return false
		return true
	func install_index_json(value: String) -> bool:
		if closed:return false
		var data: Variant=JSON.parse_string(value)
		if not data is Dictionary or int(data.get("schemaVersion",0))!=1 or data.get("bankId","")!=BANK_ID or not data.get("assets") is Dictionary or data.assets.size()!=3 or not data.get("paths") is Dictionary or data.paths.size()!=3:return false
		for id in PINS:
			if not _matches(data.assets.get(id),PINS[id]) or data.assets[id].has("dataBase64") or data.paths.get(PINS[id].path)!=id:return false
		index_ready=true;return true
	func load_audio(id: String,path: String) -> void:
		var music_id:=_pinned(path)
		if music_id.is_empty():super.load_audio(id,path);return
		if closed:return
		release_audio(id)
		if not index_ready or tracks.size()>=12:audio_event.emit(id,"error","{}");return
		sequence+=1;var accepted:=sequence;var player:=AudioStreamPlayer.new();add_child(player);tracks[id]={"path":path,"generation":accepted,"player":player,"ready":false,"position":0.0}
		player.finished.connect(func():
			if tracks.has(id) and tracks[id].generation==accepted:tracks[id].position=player.stream.get_length();audio_event.emit(id,"ended","{}")
		)
		if music_streams.has(music_id):
			music_order.erase(music_id);music_order.append(music_id);music_metrics.cacheHits+=1;_ready_track(id,accepted,music_streams[music_id]);return
		var first:=not music_pending.has(music_id)
		if first:music_pending[music_id]=[]
		music_pending[music_id].append({"id":id,"generation":accepted})
		if first:music_metrics.requests+=1;asset_requested.emit(music_id)
	func _music_fail(id: String) -> bool:
		music_metrics.rejected+=1
		var waiting: Array=music_pending.get(id,[]);music_pending.erase(id)
		for request in waiting:
			if tracks.has(request.id) and tracks[request.id].generation==request.generation:audio_event.emit(request.id,"error","{}")
		return false
	func install_asset_json(value: String) -> bool:
		if closed or not index_ready or value.length()>430000:return false
		var data: Variant=JSON.parse_string(value)
		if not data is Dictionary or int(data.get("schemaVersion",0))!=1 or data.get("bankId","")!=BANK_ID or not data.get("assets") is Dictionary or data.assets.size()!=1:return false
		var id:=str(data.assets.keys()[0]);var item: Variant=data.assets[id]
		if not PINS.has(id) or not _matches(item,PINS[id]):return _music_fail(id)
		if not music_pending.has(id):return false
		var encoded:=str(item.get("dataBase64",""))
		if encoded.length()>425000:return _music_fail(id)
		# SHA verification and Vorbis parsing run off the scene thread.
		var accepted_epoch:=music_epoch
		tasks.append(WorkerThreadPool.add_task(func():
			var raw:=Marshalls.base64_to_raw(encoded);var hash:=HashingContext.new();hash.start(HashingContext.HASH_SHA256);hash.update(raw)
			var valid: bool=raw.size()==int(PINS[id].bytes) and Marshalls.raw_to_base64(raw)==encoded and hash.finish().hex_encode()==PINS[id].sha256
			var stream: AudioStream=AudioStreamOggVorbis.load_from_buffer(raw) if valid else null
			if stream!=null and absf(stream.get_length()*1000.0-float(PINS[id].durationMs))>10.0:stream=null
			_music_decoded.call_deferred(accepted_epoch,id,stream)
		));return true
	func _music_decoded(accepted_epoch: int,id: String,stream: AudioStream) -> void:
		for task in tasks.duplicate():
			if WorkerThreadPool.is_task_completed(task):WorkerThreadPool.wait_for_task_completion(task);tasks.erase(task)
		if closed or accepted_epoch!=music_epoch:return
		if stream==null:_music_fail(id);return
		if not music_pending.has(id):return
		if not music_streams.has(id):music_streams[id]=stream;music_order.append(id);music_metrics.decoded+=1;music_metrics.rawBytes+=int(PINS[id].bytes)
		while music_order.size()>3 or int(music_metrics.rawBytes)>MAX_RAW_BYTES:
			var oldest: String=music_order.pop_front();music_streams.erase(oldest);music_metrics.rawBytes-=int(PINS[oldest].bytes)
		var waiting: Array=music_pending[id];music_pending.erase(id)
		for request in waiting:_ready_track(request.id,request.generation,stream)
	func music_state_json() -> String:return JSON.stringify({"indexReady":index_ready,"resident":music_streams.size(),"pending":music_pending.size(),"metrics":music_metrics,"closed":closed})
	func close_audio() -> void:
		music_epoch+=1;music_pending.clear();music_streams.clear();music_order.clear();music_metrics.rawBytes=0;super.close_audio()

class BoardSfxAudioLoader extends "res://native_audio_transport.gd":
	var registry: Node
	func load_audio(id: String,path: String) -> void:
		var stream: AudioStream=registry.call("stream_for_path",path) if is_instance_valid(registry) else null
		if stream==null:super.load_audio(id,path);return
		if closed:return
		release_audio(id)
		if tracks.size()>=12:audio_event.emit(id,"error","{}");return
		sequence+=1;var accepted:=sequence;var player:=AudioStreamPlayer.new();add_child(player);tracks[id]={"path":path,"generation":accepted,"player":player,"ready":false,"position":0.0}
		player.finished.connect(func():
			if tracks.has(id) and tracks[id].generation==accepted:tracks[id].position=player.stream.get_length();audio_event.emit(id,"ended","{}")
		)
		_ready_track(id,accepted,stream)

class ControlledBattleAudio extends "res://native_battle_audio.gd":
	var sfx_bus: Node
	func _ready() -> void:
		loader=BoardSfxAudioLoader.new();loader.registry=sfx_bus;loader.asset_root=asset_root;loader.native_required=native_required;loader.backend=backend;loader.audio_event.connect(_loaded);add_child(loader)
	func play_effect(path: String, volume: float, allow_during_special:=false) -> void:
		_play_effect_phase(path,volume,"",allow_during_special)
	func play_effect_phase(path: String,volume: float,phase: String) -> void:
		if not phase in ["cast","hit"]:return
		_play_effect_phase(path,volume,phase,false)
	func play_effect_role(path: String,volume: float,phase: String,role: String) -> void:
		if closed or path.is_empty() or muted or effects_silenced or phase!="cast" or role!="casterVoice":return
		path=path.split("?")[0].split("#")[0]
		while path.begins_with("/"):path=path.substr(1)
		# Exact-only early windup: no original fallback, no generic/status cue.
		if sfx_bus.call("play_exact_role",path,volume,phase,role):play_count+=1
	func _play_effect_phase(path: String,volume: float,phase: String,allow_during_special: bool) -> void:
		if closed or path.is_empty() or muted or (effects_silenced and not allow_during_special):return
		path=path.split("?")[0].split("#")[0]
		while path.begins_with("/"):path=path.substr(1)
		if not sfx_bus.call("has_battle_override",path,phase) and not streams.has(path):warm(path)
		if sfx_bus.call("play_battle",path,volume,streams.get(path),phase):play_count+=1
	func silence_effects(value: bool) -> void:
		super.silence_effects(value)
		if value:sfx_bus.call("stop_scope","battle")
	func stop_path(path: String) -> void:
		sfx_bus.call("stop_path",path);super.stop_path(path)
	func close_audio() -> void:
		if is_instance_valid(sfx_bus):sfx_bus.call("stop_scope","battle")
		super.close_audio()

signal board_music_asset_requested(id: String)
func install_board_music_index_json(value: String) -> bool:return music_audio.call("install_index_json",value)
func install_board_music_asset_json(value: String) -> bool:return music_audio.call("install_asset_json",value)
func reject_board_music_asset(id: String) -> void:music_audio.call("_music_fail",id)
func board_music_state_json() -> String:return music_audio.call("music_state_json")

var board_sfx_bus: Node
func install_board_sfx_catalog_json(value: String) -> bool:return board_sfx_bus.call("install_json",value)
func apply_board_sfx_settings_json(value: String) -> void:board_sfx_bus.call("apply_settings_json",value)
func play_board_sfx_cue_json(value: String) -> int:return board_sfx_bus.call("play_cue_json",value)
func begin_board_sfx_action_json(value: String) -> void:board_sfx_bus.call("begin_action_json",value)
func reset_board_sfx_battle_context() -> void:board_sfx_bus.call("reset_battle_context")
func board_sfx_state_json() -> String:return board_sfx_bus.call("state_json")
func close_board_sfx_runtime() -> void:board_sfx_bus.call("close")


class FinalGateDescentEffect extends Control:
	var cache: Node
	var model: Dictionary={}
	var layers: Dictionary={}
	var started:=0
	var ending:=-1
	var token:=0
	var failed: Array[String]=[]
	var history: Array=[]
	const NAMES=["portal","shadow","ground","drift","lightning1","lightning2","lightning3","imu"]
	const Z=[7,4,5,6,10,10,10,9]
	func _ready() -> void:
		mouse_filter=Control.MOUSE_FILTER_IGNORE;size=Vector2(360,350);z_index=19
		for i in range(NAMES.size()):
			var image:=TextureRect.new();image.mouse_filter=Control.MOUSE_FILTER_IGNORE;image.expand_mode=TextureRect.EXPAND_IGNORE_SIZE;image.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED;image.z_index=Z[i];add_child(image);layers[NAMES[i]]=image
		hide();set_process(false)
	func apply_json(value: String) -> void:
		var data: Variant=JSON.parse_string(value)
		if not data is Dictionary or not data.get("images") is Array or data.images.size()!=8:return
		if int(data.get("token",0))!=token:
			token=int(data.token);started=Time.get_ticks_msec();ending=-1;failed.clear();history.append({"token":token,"started":started})
			if history.size()>32:history.pop_front()
			for image in layers.values():image.texture=null
		model=data
		position=Vector2(float(str(data.style.get("left","0px")).trim_suffix("px"))-180,float(str(data.style.get("top","0px")).trim_suffix("px"))-259)
		if "is-ending" in str(data.get("classes","")) and ending<0:ending=Time.get_ticks_msec()
		show();set_process(true);_tick()
	func close_surface(expected_token:=0) -> void:
		if expected_token!=0 and expected_token!=token:return
		hide();set_process(false)
	func _progress(t: float,start: float,duration: float) -> float:return clampf((t-start)/duration,0,1)
	func _place(key: String,dimensions: Vector2,center: Vector2,scale_value: Vector2,alpha: float) -> void:
		var image: TextureRect=layers[key];image.size=dimensions;image.pivot_offset=dimensions/2;image.position=center-dimensions/2;image.scale=scale_value;image.modulate.a=clampf(alpha,0,1)
	func _process(_delta: float) -> void:_tick()
	func _tick() -> void:
		if model.is_empty():return
		for i in range(NAMES.size()):
			var path: String=str(model.images[i]);var image: TextureRect=layers[NAMES[i]]
			if image.texture==null:
				var texture: Texture2D=cache.request(path)
				if texture!=null:image.texture=texture
				elif cache.failed.has(path) and not failed.has(path):failed.append(path)
		var t:=(Time.get_ticks_msec()-started)/1000.0
		var portal:=_progress(t,0.14,1.5);var portal_ease:=1.0-pow(1.0-portal,3.0);var portal_scale:=lerpf(0.36,0.68,portal_ease)
		var portal_height:=164.0;var portal_image: TextureRect=layers.portal
		if portal_image.texture!=null:portal_height=318.0*portal_image.texture.get_height()/maxf(1,portal_image.texture.get_width())
		_place("portal",Vector2(318,portal_height),Vector2(180,-6+portal_height*0.46-lerpf(36,0,portal_ease)),Vector2(portal_scale,portal_scale),portal*0.64*(0.82+0.18*sin(maxf(0,t-1.8)*TAU/2.4)))
		var shadow:=_progress(t,0.62,2.5);_place("shadow",Vector2(226,222),Vector2(180,209),Vector2(1,lerpf(0.06,0.94,1.0-pow(1.0-shadow,3))),shadow*0.76)
		var ground:=_progress(t,1.06,3.0);_place("ground",Vector2(386,186),Vector2(180,277),Vector2.ONE*lerpf(0.56,1,ground),ground*0.78)
		var drift:=_progress(t,1.65,3.2);_place("drift",Vector2(390,272),Vector2(180,252+lerpf(12,0,drift)),Vector2.ONE*lerpf(0.72,1,drift),drift*0.58)
		var arrival:=_progress(t,2.65,1.85);_place("imu",Vector2(122,174),Vector2(180,213+lerpf(16,0,arrival)),Vector2.ONE*lerpf(0.38,1,1.0-pow(1.0-arrival,3)),arrival)
		for i in range(3):
			var delay: float=[2.76,3.32,3.9][i];var period: float=[2.7,3.1,3.5][i];var flash:=0.0
			if t>=delay:
				var phase:=fmod(t-delay,period);flash=0.85 if phase<0.09 or phase>0.18 and phase<0.25 or phase>0.42 and phase<0.49 else 0.0
			_place("lightning"+str(i+1),[Vector2(326,244),Vector2(284,236),Vector2(334,234)][i],Vector2(180,204),Vector2.ONE*[0.58,0.54,0.64][i],flash)
		modulate.a=1.0 if ending<0 else 1.0-_progress(Time.get_ticks_msec()/1000.0,ending/1000.0,0.72)
	func state_json() -> String:
		var loaded:=0
		for image in layers.values():
			if image.texture!=null:loaded+=1
		return JSON.stringify({"token":token,"visible":visible,"position":[position.x,position.y],"started":started,"ending":ending,"loaded":loaded,"failed":failed,"history":history})

var final_gate_descent: Control
func apply_final_gate_descent_json(value: String) -> void:final_gate_descent.apply_json(value)
func close_final_gate_descent(token: int) -> void:final_gate_descent.close_surface(token)

# Keep original dialogue, choices and motion when optional scene art cannot load.
class RecoverableFinalImuModal extends "res://native_final_imu_modal.gd":
	var unavailable_art: Array[String]=[]
	func _ready() -> void:
		super._ready();cache.asset_ready.connect(_scene_art_ready)
	func _scene_art_ready(path: String,texture: Texture2D) -> void:
		if not visible or busy or not model.get("images",{}).values().has(path):return
		textures[path]=texture;unavailable_art.erase(path);_layout()
	func _prepare(token: int) -> void:
		for path in unavailable_art:textures.erase(path)
		var deadline:=Time.get_ticks_msec()+250
		unavailable_art.clear()
		while token==epoch:
			var ready:=true
			for path in model.images.values():
				if textures.has(path):continue
				var texture: Texture2D=cache.request(path)
				if texture:textures[path]=texture
				elif cache.failed.has(path) or Time.get_ticks_msec()>deadline:
					var blank:=Image.create(2,2,false,Image.FORMAT_RGBA8);blank.fill(Color.TRANSPARENT)
					textures[path]=ImageTexture.create_from_image(blank);unavailable_art.append(str(path))
				else:ready=false
			if ready:break
			await get_tree().process_frame
		if token!=epoch:return
		speaker.text=model.speaker;dialogue.text="\n".join(model.lines);dialogue.scroll_to_line(0);hint.text=model.hint
		for i in range(buttons.size()):
			buttons[i].visible=i<model.buttons.size()
			if buttons[i].visible:buttons[i].text=model.buttons[i].label;buttons[i].set_meta("key",model.buttons[i].key);buttons[i].disabled=model.buttons[i].disabled
		started=Time.get_ticks_msec();forced_time=-1;busy=false;_layout();show();set_process(true);_process(0);surface_ready.emit()

class RecoverableFinalRitualModal extends OwnedFinalRitualModal:
	var unavailable_art: Array[String]=[]
	func _ready() -> void:
		super._ready();cache.asset_ready.connect(_scene_art_ready)
	func _art_paths() -> Array:
		var paths: Array=[TABLE,ROBIN]
		for slot in model.get("slots",[]):paths.append(slot.image)
		return paths
	func _scene_art_ready(path: String,texture: Texture2D) -> void:
		if not visible or busy or not _art_paths().has(path):return
		textures[path]=texture;unavailable_art.erase(path);_layout()
	func _prepare(token: int) -> void:
		for path in unavailable_art:textures.erase(path)
		unavailable_art.clear()
		var deadline:=Time.get_ticks_msec()+250
		while token==epoch:
			var ready:=true
			for path in _art_paths():
				if textures.has(path):continue
				var texture: Texture2D=cache.request(path)
				if texture:textures[path]=texture
				elif cache.failed.has(path) or Time.get_ticks_msec()>deadline:
					var blank:=Image.create(2,2,false,Image.FORMAT_RGBA8);blank.fill(Color.TRANSPARENT)
					textures[path]=ImageTexture.create_from_image(blank);unavailable_art.append(str(path))
				else:ready=false
			if ready:break
			await get_tree().process_frame
		if token!=epoch:return
		busy=false;_set_copy();_layout();show();set_process(true);surface_ready.emit()
