extends Control
## Presentation only. Source-authored control keys and disabled state own play.
signal command_requested(key: String)
signal surface_ready
const HERO="images/board/events/foxy_pk_card_v1.png"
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

func _ready() -> void:
	mouse_filter=Control.MOUSE_FILTER_STOP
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
	draw_style_box(_frame(Color("102c3c")),Rect2(Vector2(8,8),size-Vector2(16,16)))

func _frame(color: Color) -> StyleBoxFlat:
	var frame:=StyleBoxFlat.new();frame.bg_color=color;frame.border_color=Color("a68d55");frame.set_border_width_all(1);frame.set_corner_radius_all(8);frame.set_content_margin_all(12);return frame

func _style_button(button: Button) -> void:
	button.custom_minimum_size=Vector2(44,48);button.size_flags_horizontal=Control.SIZE_EXPAND_FILL;button.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;button.add_theme_font_size_override("font_size",15)
	button.add_theme_stylebox_override("normal",_frame(Color("215267")));button.add_theme_stylebox_override("hover",_frame(Color("306b80")));button.add_theme_stylebox_override("pressed",_frame(Color("142f40")));button.add_theme_stylebox_override("disabled",_frame(Color("293a42")))
	for state in ["normal","hover","pressed","disabled"]:
		var frame: StyleBox=button.get_theme_stylebox(state);frame.content_margin_top=6;frame.content_margin_bottom=6
	button.add_theme_color_override("font_color",Color("fff2ce"));button.add_theme_color_override("font_disabled_color",Color("a0a7a9"))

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
	model=next;buttons.clear();heading.text=str(model.get("title","弗克西 PK 大賽"));current.text=str(model.get("current",""));rules.text=str(model.get("rules",""));rules_button.visible=not rules.text.is_empty()
	for parent in [seats,footer]:
		for child in parent.get_children():parent.remove_child(child);child.queue_free()
	for child in content.get_children():
		if child!=seats:content.remove_child(child);child.queue_free()
	for seat in model.get("seats",[]):
		var card:=PanelContainer.new();card.size_flags_horizontal=Control.SIZE_EXPAND_FILL;card.add_theme_stylebox_override("panel",_frame(Color("173b47") if seat.get("locked",false) else Color("112b3b")));seats.add_child(card)
		var lines:=VBoxContainer.new();lines.add_theme_constant_override("separation",6);card.add_child(lines)
		_copy(lines,str(seat.get("order",""))+"　"+str(seat.get("captain","")),true)
		_copy(lines,str(seat.get("character","")),true)
		if not str(seat.get("characterTitle","")).is_empty():_copy(lines,str(seat.characterTitle))
		_copy(lines,"　".join([str(seat.get("purse","")),str(seat.get("rerolls",""))]))
		var actions:=GridContainer.new();actions.columns=2;actions.add_theme_constant_override("h_separation",8);actions.add_theme_constant_override("v_separation",8);lines.add_child(actions)
		for action in seat.get("actions",[]):_action(actions,action)
	var body:=str(model.get("body",""))
	if not body.is_empty():_copy(content,body)
	for table in model.get("tables",[]):
		var box:=PanelContainer.new();box.add_theme_stylebox_override("panel",_frame(Color("102838")));content.add_child(box)
		var lines:=VBoxContainer.new();box.add_child(lines)
		for row in table.get("rows",[]):_copy(lines,"　│　".join(row))
	for action in model.get("actions",[]):_action(footer,action)
	rules_open=false;_apply_rules_visibility();scroll.scroll_vertical=0;_layout();show();set_process(true);call_deferred("_focus_current_action");surface_ready.emit()

func _focus_current_action() -> void:
	# Bring the source-enabled seat into view without manufacturing readiness.
	for seat in model.get("seats",[]):
		for action in seat.get("actions",[]):
			var button: Button=buttons.get(str(action.key))
			if button!=null and not button.disabled:scroll.ensure_control_visible(button);return

func _process(_delta: float) -> void:
	if cache==null:return
	var source: Texture2D=cache.request(HERO) if not cache.failed.has(HERO) else null
	var silhouette: Texture2D=cache.request(FOXY_MASK) if not cache.failed.has(FOXY_MASK) else null
	if source!=null and silhouette!=null:
		if hero.material==null:
			var shader:=Shader.new();shader.code="shader_type canvas_item; render_mode unshaded; uniform sampler2D silhouette: filter_linear_mipmap,repeat_disable; void fragment(){COLOR.a*=texture(silhouette,UV).a;}"
			var effect:=ShaderMaterial.new();effect.shader=shader;hero.material=effect
		hero.material.set_shader_parameter("silhouette",silhouette);hero.texture=source;set_process(false)
	else:
		hero.material=null;hero.texture=cache.request(FOXY_UNKNOWN) if not cache.failed.has(FOXY_UNKNOWN) else null
		if hero.texture!=null and (cache.failed.has(HERO) or cache.failed.has(FOXY_MASK)):set_process(false)

func _toggle_rules() -> void:
	rules_open=not rules_open;_apply_rules_visibility()

func _apply_rules_visibility() -> void:
	main.visible=not rules_open;rules.visible=rules_open;rules_button.text="返回抽角／賽程" if rules_open else "完整規則"

func _layout() -> void:
	queue_redraw()
	var pad: float=16 if size.x<600 else 24
	var rule_width: float=144 if rules_button.visible else 0
	heading.position=Vector2(pad,14);heading.size=Vector2(maxf(80,size.x-pad*2-rule_width-8),56)
	rules_button.position=Vector2(size.x-pad-rule_width,16);rules_button.size=Vector2(rule_width,48)
	current.position=Vector2(pad,74);current.size=Vector2(size.x-pad*2,44 if not current.text.is_empty() else 0)
	var top: float=120 if not current.text.is_empty() else 78
	var count: int=model.get("actions",[]).size();footer.columns=1 if size.x<600 else mini(2 if size.x<760 else 3,maxi(1,count));var rows:=ceili(float(count)/footer.columns)
	var foot_height: float=rows*48+maxi(0,rows-1)*8
	footer.position=Vector2(pad,size.y-pad-foot_height);footer.size=Vector2(size.x-pad*2,foot_height)
	main.position=Vector2(pad,top);main.size=Vector2(size.x-pad*2,maxf(40,footer.position.y-top-12));rules.position=main.position;rules.size=main.size
	hero.custom_minimum_size=Vector2(84 if size.x>=650 else 56,126 if size.x>=650 else 84);hero.size_flags_vertical=Control.SIZE_SHRINK_BEGIN
	seats.columns=2 if size.x>=760 else 1

func close_surface() -> void:hide();set_process(false)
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
