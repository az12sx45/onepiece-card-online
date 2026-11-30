extends SceneTree
## Build helper only: actual engine PCKPacker, not a gameplay/phone test.
func _initialize() -> void:
	var args:=OS.get_cmdline_user_args()
	if args.size()!=2:
		push_error("Expected trusted pack manifest and new PCK path")
		quit(2);return
	var parsed:Variant=JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	if not parsed is Array:
		push_error("Pack manifest is not an array")
		quit(2);return
	var packer:=PCKPacker.new()
	if packer.pck_start(args[1])!=OK:
		push_error("Cannot start isolated output PCK")
		quit(3);return
	for row:Variant in parsed:
		if not row is Dictionary or not str(row.get("resource","")).begins_with("res://") or FileAccess.get_sha256(str(row.get("file","")))!=str(row.get("sha256","")):
			push_error("Staged pack resource fingerprint mismatch")
			quit(4);return
		if packer.add_file(str(row.resource),str(row.file))!=OK:
			push_error("Cannot append staged resource")
			quit(5);return
	if packer.flush()!=OK:
		push_error("Cannot flush isolated output PCK")
		quit(6);return
	print("PASS actual Godot PCKPacker retained-resource rewrite: ",parsed.size()," resources")
	quit(0)
