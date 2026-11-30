extends Control
## Presentation only. Source-authored control keys and disabled state own play.
signal command_requested(key: String)
signal surface_ready
const HERO="images/board/events/foxy_pk_card_v1.png"
const FIGHTING_ART="images/board/events/foxy_pk_fighting_v1.png"
const FOXY_MASK="images/board/sea_event_ui/sea_event_card_money.webp"
const FOXY_UNKNOWN="images/board/sea_event_ui/sea_event_card_unknown.webp"
var cache: Node
var model: Dictionary={}
var buttons: Dictionary={}
var heading:=Label.new()
var current:=Label.new()
var rules_button:=Button.new()
var main:=HBoxContainer.new()
var hero:=TextureRect.new()
var scroll:=ScrollContainer.new()
var content:=VBoxContainer.new()
var seats:=GridContainer.new()
var footer:=GridContainer.new()
var rules:=RichTextLabel.new()
var rules_open:=false
const PANEL="mobile/art-ui/mobile-panel-v013.png"
const ROW="mobile/art-ui/mobile-row-v013.png"
var background:=NinePatchRect.new()
var row_texture: Texture2D
var art_path:=HERO
var presentation_key:=""
var presentation_step:=""
var art_tween: Tween

func _ready() -> void:
	mouse_filter=Control.MOUSE_FILTER_STOP
	background.scale=Vector2.ONE*0.125
	for side in [SIDE_LEFT,SIDE_TOP,SIDE_RIGHT,SIDE_BOTTOM]:background.set_patch_margin(side,224)
	background.mouse_filter=Control.MOUSE_FILTER_IGNORE;add_child(background)
	var t:=Theme.new();t.default_font=preload("res://native_fonts.gd").weighted(550);t.default_font_size=16;theme=t
	heading.add_theme_font_size_override("font_size",23);heading.add_theme_color_override("font_color",Color("ffe4a9"));heading.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;add_child(heading)
	current.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;current.add_theme_color_override("font_color",Color("fff2d8"));add_child(current)
	rules_button.text="完整規則";_style_button(rules_button);rules_button.pressed.connect(_toggle_rules);add_child(rules_button)
	main.add_theme_constant_override("separation",12);add_child(main)
	hero.expand_mode=TextureRect.EXPAND_IGNORE_SIZE;hero.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED;hero.mouse_filter=Control.MOUSE_FILTER_IGNORE;main.add_child(hero)
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED;scroll.size_flags_horizontal=Control.SIZE_EXPAND_FILL;main.add_child(scroll)
	content.size_flags_horizontal=Control.SIZE_EXPAND_FILL;content.add_theme_constant_override("separation",12);scroll.add_child(content)
	seats.size_flags_horizontal=Control.SIZE_EXPAND_FILL;seats.add_theme_constant_override("h_separation",10);seats.add_theme_constant_override("v_separation",10);content.add_child(seats)
	footer.add_theme_constant_override("h_separation",8);footer.add_theme_constant_override("v_separation",8);add_child(footer)
	rules.bbcode_enabled=false;rules.add_theme_color_override("default_color",Color("fff2d8"));rules.hide();add_child(rules)
	resized.connect(_layout);hide()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO,size),Color("071d2a"))
	# Original sea-choice NinePatch draws the sole outer frame.

func _frame(color: Color) -> StyleBoxFlat:
	var frame:=StyleBoxFlat.new();frame.bg_color=color;frame.border_color=Color("a68d55");frame.set_border_width_all(1);frame.set_corner_radius_all(8);frame.set_content_margin_all(12);return frame

func _style_button(button: Button) -> void:
	button.custom_minimum_size=Vector2(44,48);button.size_flags_horizontal=Control.SIZE_EXPAND_FILL;button.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;button.add_theme_font_size_override("font_size",15);button.flat=true
	for state in ["normal","hover","pressed","disabled"]:button.add_theme_stylebox_override(state,StyleBoxEmpty.new())
	var focus:=StyleBoxFlat.new();focus.bg_color=Color.TRANSPARENT;focus.border_color=Color("f3d18a");focus.set_border_width_all(2);button.add_theme_stylebox_override("focus",focus)
	button.add_theme_color_override("font_color",Color("fff2ce"));button.add_theme_color_override("font_disabled_color",Color("a0a7a9"));button.add_theme_constant_override("outline_size",2);button.add_theme_color_override("font_outline_color",Color("061522"))
	var frame:=NinePatchRect.new();frame.scale=Vector2.ONE*0.0625;frame.region_rect=Rect2(0,204,2008,360);frame.mouse_filter=Control.MOUSE_FILTER_IGNORE;frame.show_behind_parent=true
	for side in [SIDE_LEFT,SIDE_TOP,SIDE_RIGHT,SIDE_BOTTOM]:frame.set_patch_margin(side,160)
	frame.texture=row_texture;button.add_child(frame);button.move_child(frame,0);button.set_meta("skin",frame)
	button.resized.connect(func():frame.size=button.size/0.0625)

func _refresh_button_skins() -> void:
	for button in [rules_button]+buttons.values():
		if not is_instance_valid(button) or not button.has_meta("skin"):continue
		var frame: NinePatchRect=button.get_meta("skin");frame.texture=row_texture;frame.size=button.size/0.0625;frame.modulate=Color(0.6,0.6,0.6) if button.disabled else Color.WHITE

func _copy(parent: Node,value: String,large: bool=false) -> Label:
	var label:=Label.new();label.text=value;label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;label.size_flags_horizontal=Control.SIZE_EXPAND_FILL;label.add_theme_color_override("font_color",Color("ffe4a9") if large else Color("fff2d8"));label.add_theme_font_size_override("font_size",19 if large else 15);parent.add_child(label);return label

func _action(parent: Node,action: Dictionary) -> Button:
	var button:=Button.new();_style_button(button);button.text=str(action.label);button.disabled=bool(action.get("disabled",false));button.set_meta("key",str(action.key));parent.add_child(button);buttons[str(action.key)]=button
	button.pressed.connect(func():if is_visible_in_tree() and not button.disabled:command_requested.emit(str(button.get_meta("key"))))
	return button

func apply_json(value: String) -> void:
	var next: Variant=JSON.parse_string(value)
	if not next is Dictionary:push_error("Invalid fighting presentation model");return
	if next==model and visible:surface_ready.emit();return
	var previous_key:=presentation_key
	model=next;buttons.clear()
	var presentation: Dictionary=model.get("presentation",{}) if model.get("presentation") is Dictionary else {}
	presentation_step=str(presentation.get("step",""))
	if presentation_step not in ["intro","category"]:presentation_step=""
	presentation_key=str(presentation.get("eventId",""))+":"+presentation_step if not presentation_step.is_empty() else ""
	var next_art: String=str(presentation.get("art",HERO)) if not presentation_step.is_empty() else HERO
	if next_art not in [HERO,FIGHTING_ART]:next_art=HERO
	if art_path!=next_art:art_path=next_art;hero.texture=null;hero.material=null
	if art_tween!=null:art_tween.kill();art_tween=null
	hero.scale=Vector2.ONE
	heading.text=str(model.get("title","弗克西競技大賽"));current.text=str(model.get("current",""));rules.text=str(model.get("rules",""));rules_button.visible=not rules.text.is_empty()
	heading.add_theme_font_size_override("font_size",28 if not presentation_step.is_empty() else 23)
	for parent in [seats,footer]:
		for child in parent.get_children():parent.remove_child(child);child.queue_free()
	for child in content.get_children():
		if child!=seats:content.remove_child(child);child.queue_free()
	for seat in model.get("seats",[]):
		if not presentation_step.is_empty():
			_copy(seats,str(seat.get("order",""))+"　"+str(seat.get("captain","")),true)
			continue
		var card:=PanelContainer.new();card.size_flags_horizontal=Control.SIZE_EXPAND_FILL;card.add_theme_stylebox_override("panel",_frame(Color("173b47") if seat.get("locked",false) else Color("112b3b")));seats.add_child(card)
		var lines:=VBoxContainer.new();lines.add_theme_constant_override("separation",6);card.add_child(lines)
		_copy(lines,str(seat.get("order",""))+"　"+str(seat.get("captain","")),true)
		_copy(lines,str(seat.get("character","")),true)
		if not str(seat.get("characterTitle","")).is_empty():_copy(lines,str(seat.characterTitle))
		_copy(lines,"　".join([str(seat.get("purse","")),str(seat.get("rerolls",""))]))
		var actions:=GridContainer.new();actions.columns=2;actions.add_theme_constant_override("h_separation",8);actions.add_theme_constant_override("v_separation",8);lines.add_child(actions)
		for action in seat.get("actions",[]):_action(actions,action)
	var body:=str(presentation.get("copy","")) if not presentation_step.is_empty() else str(model.get("body",""))
	if not body.is_empty():_copy(content,body)
	if not presentation_step.is_empty() and not str(presentation.get("unavailable","")).is_empty():
		var unavailable:=_copy(content,str(presentation.unavailable));unavailable.add_theme_color_override("font_color",Color("899ba6"))
	for table in model.get("tables",[]):
		var box:=PanelContainer.new();box.add_theme_stylebox_override("panel",_frame(Color("102838")));content.add_child(box)
		var lines:=VBoxContainer.new();box.add_child(lines)
		for row in table.get("rows",[]):_copy(lines,"　│　".join(row))
	for action in model.get("actions",[]):_action(footer,action)
	rules_open=false;_apply_rules_visibility();scroll.scroll_vertical=0;_layout();show();set_process(true);call_deferred("_focus_current_action");surface_ready.emit()
	if presentation_step=="category" and presentation_key!=previous_key:call_deferred("_animate_category",presentation_key)

func _animate_category(expected_key: String) -> void:
	if not visible or presentation_step!="category" or presentation_key!=expected_key:return
	hero.pivot_offset=hero.size/2;hero.scale.x=0.08
	art_tween=create_tween();art_tween.set_trans(Tween.TRANS_CUBIC);art_tween.set_ease(Tween.EASE_OUT);art_tween.tween_property(hero,"scale:x",1.0,0.42)
	# Presentation only. No game command or state transition is sent by Tween.

func _focus_current_action() -> void:
	# Bring the source-enabled seat into view without manufacturing readiness.
	for seat in model.get("seats",[]):
		for action in seat.get("actions",[]):
			var button: Button=buttons.get(str(action.key))
			if button!=null and not button.disabled:scroll.ensure_control_visible(button);return

func _process(_delta: float) -> void:
	if cache==null:return
	if background.texture==null and not cache.failed.has(PANEL):background.texture=cache.request(PANEL)
	if row_texture==null and not cache.failed.has(ROW):row_texture=cache.request(ROW)
	_refresh_button_skins()
	var skin_ready: bool=(background.texture!=null or cache.failed.has(PANEL)) and (row_texture!=null or cache.failed.has(ROW))
	var source: Texture2D=cache.request(art_path) if not cache.failed.has(art_path) else null
	var silhouette: Texture2D=cache.request(FOXY_MASK) if not cache.failed.has(FOXY_MASK) else null
	if source!=null and silhouette!=null:
		if hero.material==null:
			var shader:=Shader.new();shader.code="shader_type canvas_item; render_mode unshaded; uniform sampler2D silhouette: filter_linear_mipmap,repeat_disable; void fragment(){COLOR.a*=texture(silhouette,UV).a;}"
			var effect:=ShaderMaterial.new();effect.shader=shader;hero.material=effect
		hero.material.set_shader_parameter("silhouette",silhouette);hero.texture=source;set_process(not skin_ready)
	else:
		hero.material=null;hero.texture=cache.request(FOXY_UNKNOWN) if not cache.failed.has(FOXY_UNKNOWN) else null
		if hero.texture!=null and skin_ready and (cache.failed.has(art_path) or cache.failed.has(FOXY_MASK)):set_process(false)

func _toggle_rules() -> void:
	rules_open=not rules_open;_apply_rules_visibility()

func _apply_rules_visibility() -> void:
	main.visible=not rules_open;rules.visible=rules_open;rules_button.text="返回抽角／賽程" if rules_open else "完整規則"

func _layout() -> void:
	queue_redraw()
	background.size=size/0.125
	var pad: float=32 if size.x<760 else 40
	if not presentation_step.is_empty():hero.custom_minimum_size=Vector2.ZERO
	var rule_width: float=144 if rules_button.visible else 0
	heading.position=Vector2(pad,24);heading.size=Vector2(maxf(80,size.x-pad*2-rule_width-8),56)
	rules_button.position=Vector2(size.x-pad-rule_width,24);rules_button.size=Vector2(rule_width,48)
	current.position=Vector2(pad,86);current.size=Vector2(size.x-pad*2,44 if not current.text.is_empty() else 0)
	var top: float=132 if not current.text.is_empty() else 88
	var count: int=model.get("actions",[]).size();footer.columns=1 if size.x<600 else mini(2 if size.x<760 else 3,maxi(1,count));var rows:=ceili(float(count)/footer.columns)
	var foot_height: float=rows*48+maxi(0,rows-1)*8
	footer.position=Vector2(pad,size.y-pad-foot_height);footer.size=Vector2(size.x-pad*2,foot_height)
	main.position=Vector2(pad,top);main.size=Vector2(size.x-pad*2,maxf(40,footer.position.y-top-12));rules.position=main.position;rules.size=main.size
	if not presentation_step.is_empty():
		var card_height: float=minf(main.size.y,420)
		var card_width: float=minf(main.size.x*0.32,card_height*2.0/3.0)
		hero.custom_minimum_size=Vector2(maxf(48,card_width),0);hero.size_flags_vertical=Control.SIZE_EXPAND_FILL
		seats.columns=2 if size.x>=640 else 1
	else:
		hero.custom_minimum_size=Vector2(84 if size.x>=650 else 56,126 if size.x>=650 else 84);hero.size_flags_vertical=Control.SIZE_SHRINK_BEGIN
		seats.columns=2 if size.x>=760 else 1

func close_surface() -> void:
	if art_tween!=null:art_tween.kill();art_tween=null
	hero.scale=Vector2.ONE;hide();set_process(false)
func set_control_disabled(key: String,value: bool) -> void:
	if buttons.has(key):buttons[key].disabled=value
func update_text(key: String,value: String) -> void:
	if buttons.has(key):buttons[key].text=value
func test_reveal_button(key: String) -> bool:
	if not visible or not buttons.has(key) or not buttons[key].visible or buttons[key].disabled:return false
	if scroll.is_ancestor_of(buttons[key]):scroll.ensure_control_visible(buttons[key])
	return true
func test_press(key: String) -> bool:
	if not test_reveal_button(key):return false
	buttons[key].pressed.emit();return true
func test_button_rect_json(key: String) -> String:
	if not test_reveal_button(key):return "null"
	var r: Rect2=buttons[key].get_global_rect();return JSON.stringify([r.position.x,r.position.y,r.size.x,r.size.y])
func test_ready() -> bool:return visible and not model.is_empty()
func test_layout_json() -> String:
	var bounded:=true;var minimum:=true;var values: Array=[]
	for key in buttons:
		var button: Button=buttons[key];var rect:=button.get_global_rect();minimum=minimum and rect.size.x>=44 and rect.size.y>=44
		bounded=bounded and rect.position.x>=0 and rect.end.x<=size.x
		values.append({"key":key,"disabled":button.disabled,"rect":[rect.position.x,rect.position.y,rect.size.x,rect.size.y]})
	return JSON.stringify({"bounded":bounded,"minimum44":minimum,"rulesCollapsed":not rules_open,"columns":seats.columns,"scrolling":content.size.y>scroll.size.y,"footerClear":main.position.y+main.size.y<=footer.position.y,"buttons":values})
