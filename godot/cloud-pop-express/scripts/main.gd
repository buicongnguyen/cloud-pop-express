extends Control

const ORB_BASE_SIZE := 180.0
const BONUS_BASE_SIZE := 112.0
const PLAY_PADDING := 24.0
const PLAY_TOP_SAFE_ZONE := 82.0

var stars: float = 0.0
var lifetime_stars: float = 0.0
var tap_power: float = 1.0
var auto_pop_rate: float = 0.0
var combo: int = 1
var best_combo: int = 1
var combo_timer: float = 0.0
var combo_window: float = 1.1
var orb_size_bonus: float = 0.0
var bonus_spawn_interval: float = 7.0
var bonus_spawn_timer: float = 4.0
var bonus_life: float = 0.0
var orb_velocity := Vector2(190.0, 145.0)
var rng := RandomNumberGenerator.new()

var play_panel: PanelContainer
var play_area: Control
var shop_panel: PanelContainer
var title_label: Label
var score_label: Label
var stats_label: Label
var note_label: Label
var source_label: Label
var status_label: Label
var orb_button: Button
var bonus_button: Button
var upgrade_buttons: Array = []

var upgrades := [
	{"id": "tap", "name": "Tap Power", "desc": "+1 star per pop.", "base_cost": 25.0, "owned": 0},
	{"id": "auto", "name": "Auto Pop", "desc": "+0.8 stars each second.", "base_cost": 50.0, "owned": 0},
	{"id": "combo", "name": "Combo Saver", "desc": "+0.25s combo grace.", "base_cost": 82.0, "owned": 0},
	{"id": "orb", "name": "Orb Size", "desc": "Makes the orb easier to hit.", "base_cost": 115.0, "owned": 0},
]


func _ready() -> void:
	rng.randomize()
	_build_ui()
	_layout_ui()
	_reset_positions()
	_refresh_all()


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED and play_panel != null:
		_layout_ui()


func _process(delta: float) -> void:
	if play_area == null:
		return

	if auto_pop_rate > 0.0:
		_grant_stars(auto_pop_rate * delta)

	if combo_timer > 0.0:
		combo_timer -= delta
		if combo_timer <= 0.0:
			combo = 1

	_move_orb(delta)
	_update_bonus(delta)
	_refresh_dynamic_labels()


func _build_ui() -> void:
	var background := ColorRect.new()
	background.color = Color("081521")
	background.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(background)

	play_panel = PanelContainer.new()
	play_panel.add_theme_stylebox_override("panel", _make_panel_style(Color("0f2338"), Color("1d3a56")))
	add_child(play_panel)

	play_area = Control.new()
	play_area.clip_contents = true
	play_panel.add_child(play_area)

	status_label = _make_label("", 20, Color("f8fafc"))
	play_area.add_child(status_label)

	orb_button = Button.new()
	orb_button.text = "POP"
	orb_button.focus_mode = Control.FOCUS_NONE
	orb_button.add_theme_font_size_override("font_size", 28)
	orb_button.add_theme_color_override("font_color", Color("052814"))
	orb_button.add_theme_stylebox_override("normal", _make_bubble_style(Color("86efac"), Color("15803d")))
	orb_button.add_theme_stylebox_override("hover", _make_bubble_style(Color("bbf7d0"), Color("166534")))
	orb_button.add_theme_stylebox_override("pressed", _make_bubble_style(Color("4ade80"), Color("14532d")))
	orb_button.pressed.connect(_on_orb_pressed)
	play_area.add_child(orb_button)

	bonus_button = Button.new()
	bonus_button.text = "GOLD!"
	bonus_button.focus_mode = Control.FOCUS_NONE
	bonus_button.visible = false
	bonus_button.add_theme_font_size_override("font_size", 22)
	bonus_button.add_theme_color_override("font_color", Color("422006"))
	bonus_button.add_theme_stylebox_override("normal", _make_bubble_style(Color("fde68a"), Color("d97706")))
	bonus_button.add_theme_stylebox_override("hover", _make_bubble_style(Color("fef3c7"), Color("b45309")))
	bonus_button.add_theme_stylebox_override("pressed", _make_bubble_style(Color("facc15"), Color("92400e")))
	bonus_button.pressed.connect(_on_bonus_pressed)
	play_area.add_child(bonus_button)

	shop_panel = PanelContainer.new()
	shop_panel.add_theme_stylebox_override("panel", _make_panel_style(Color("f8fafc"), Color("d0d5dd")))
	add_child(shop_panel)

	var shop_margin := MarginContainer.new()
	shop_margin.add_theme_constant_override("margin_left", 18)
	shop_margin.add_theme_constant_override("margin_top", 18)
	shop_margin.add_theme_constant_override("margin_right", 18)
	shop_margin.add_theme_constant_override("margin_bottom", 18)
	shop_margin.set_anchors_preset(Control.PRESET_FULL_RECT)
	shop_panel.add_child(shop_margin)

	var shop_stack := VBoxContainer.new()
	shop_stack.add_theme_constant_override("separation", 12)
	shop_stack.set_anchors_preset(Control.PRESET_FULL_RECT)
	shop_margin.add_child(shop_stack)

	title_label = _make_label("Cloud Pop Express", 30, Color("0f172a"))
	shop_stack.add_child(title_label)

	score_label = _make_label("", 24, Color("111827"))
	shop_stack.add_child(score_label)

	stats_label = _make_label("", 18, Color("334155"))
	shop_stack.add_child(stats_label)

	note_label = _make_label(
		"Prototype direction: a simple clicker plus moving-target arcade loop for quick onboarding.",
		16,
		Color("475467")
	)
	shop_stack.add_child(note_label)

	source_label = _make_label(
		"Research signal: CrazyGames clickers are active, and simple timing games also appear on CrazyGames Kids.",
		15,
		Color("667085")
	)
	shop_stack.add_child(source_label)

	var upgrades_title := _make_label("Upgrades", 22, Color("0f172a"))
	shop_stack.add_child(upgrades_title)

	for i in range(upgrades.size()):
		var button := Button.new()
		button.focus_mode = Control.FOCUS_NONE
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		button.custom_minimum_size = Vector2(0.0, 74.0)
		button.add_theme_font_size_override("font_size", 16)
		button.add_theme_stylebox_override("normal", _make_panel_style(Color("dbeafe"), Color("93c5fd"), 18))
		button.add_theme_stylebox_override("hover", _make_panel_style(Color("bfdbfe"), Color("60a5fa"), 18))
		button.add_theme_stylebox_override("pressed", _make_panel_style(Color("93c5fd"), Color("2563eb"), 18))
		button.pressed.connect(_on_upgrade_pressed.bind(i))
		upgrade_buttons.append(button)
		shop_stack.add_child(button)


func _layout_ui() -> void:
	var margin := 20.0
	var shop_width := clamp(size.x * 0.31, 290.0, 360.0)
	var play_width := max(320.0, size.x - shop_width - margin * 3.0)
	var panel_height := max(280.0, size.y - margin * 2.0)

	play_panel.position = Vector2(margin, margin)
	play_panel.size = Vector2(play_width, panel_height)
	play_area.position = Vector2(12.0, 12.0)
	play_area.size = play_panel.size - Vector2(24.0, 24.0)

	shop_panel.position = Vector2(play_panel.position.x + play_panel.size.x + margin, margin)
	shop_panel.size = Vector2(max(280.0, size.x - play_panel.size.x - margin * 3.0), panel_height)

	status_label.position = Vector2(18.0, 14.0)
	status_label.size = Vector2(play_area.size.x - 36.0, 56.0)

	_update_button_sizes()
	_clamp_orbs_inside_play_area()


func _reset_positions() -> void:
	_update_button_sizes()
	orb_button.position = (play_area.size - orb_button.size) * 0.5
	bonus_button.position = Vector2(play_area.size.x * 0.68, play_area.size.y * 0.28)
	_clamp_orbs_inside_play_area()


func _move_orb(delta: float) -> void:
	orb_button.position += orb_velocity * delta

	var min_pos := Vector2(PLAY_PADDING, PLAY_TOP_SAFE_ZONE)
	var max_pos := play_area.size - orb_button.size - Vector2(PLAY_PADDING, PLAY_PADDING)
	max_pos.x = max(max_pos.x, min_pos.x)
	max_pos.y = max(max_pos.y, min_pos.y)

	if orb_button.position.x < min_pos.x or orb_button.position.x > max_pos.x:
		orb_button.position.x = clamp(orb_button.position.x, min_pos.x, max_pos.x)
		orb_velocity.x *= -1.0

	if orb_button.position.y < min_pos.y or orb_button.position.y > max_pos.y:
		orb_button.position.y = clamp(orb_button.position.y, min_pos.y, max_pos.y)
		orb_velocity.y *= -1.0


func _update_bonus(delta: float) -> void:
	if bonus_button.visible:
		bonus_life -= delta
		if bonus_life <= 0.0:
			_hide_bonus()
	else:
		bonus_spawn_timer -= delta
		if bonus_spawn_timer <= 0.0:
			_show_bonus()


func _show_bonus() -> void:
	var min_pos := Vector2(PLAY_PADDING, PLAY_TOP_SAFE_ZONE + 20.0)
	var max_pos := play_area.size - bonus_button.size - Vector2(PLAY_PADDING, PLAY_PADDING)
	max_pos.x = max(max_pos.x, min_pos.x)
	max_pos.y = max(max_pos.y, min_pos.y)

	bonus_button.visible = true
	bonus_life = 2.6
	bonus_button.position = Vector2(
		rng.randf_range(min_pos.x, max_pos.x),
		rng.randf_range(min_pos.y, max_pos.y)
	)


func _hide_bonus() -> void:
	bonus_button.visible = false
	bonus_life = 0.0
	bonus_spawn_timer = bonus_spawn_interval * rng.randf_range(0.8, 1.2)


func _on_orb_pressed() -> void:
	var gained := tap_power * combo
	_grant_stars(gained)
	combo_timer = combo_window
	combo = min(combo + 1, 30)
	best_combo = max(best_combo, combo)

	orb_velocity += Vector2(rng.randf_range(-24.0, 24.0), rng.randf_range(-18.0, 18.0))
	if orb_velocity.length() < 170.0:
		orb_velocity = orb_velocity.normalized() * 170.0
	if orb_velocity.length() > 360.0:
		orb_velocity = orb_velocity.normalized() * 360.0


func _on_bonus_pressed() -> void:
	var gained := max(24.0, 18.0 + combo * 6.0)
	_grant_stars(gained)
	combo = min(combo + 2, 30)
	best_combo = max(best_combo, combo)
	combo_timer = combo_window + 0.2
	_hide_bonus()


func _on_upgrade_pressed(index: int) -> void:
	if index < 0 or index >= upgrades.size():
		return

	var upgrade: Dictionary = upgrades[index]
	var cost := _upgrade_cost(upgrade)
	if stars < cost:
		return

	stars -= cost
	upgrade["owned"] = int(upgrade["owned"]) + 1
	upgrades[index] = upgrade

	match String(upgrade["id"]):
		"tap":
			tap_power += 1.0
		"auto":
			auto_pop_rate += 0.8
		"combo":
			combo_window += 0.25
		"orb":
			orb_size_bonus += 16.0

	_update_button_sizes()
	_clamp_orbs_inside_play_area()
	_refresh_all()


func _grant_stars(amount: float) -> void:
	stars += amount
	lifetime_stars += amount


func _refresh_all() -> void:
	_refresh_dynamic_labels()
	_refresh_upgrade_buttons()


func _refresh_dynamic_labels() -> void:
	score_label.text = "Stars: %s" % _format_number(stars)
	stats_label.text = "Tap %s   Auto %s/s\nCombo x%d   Best x%d\nLifetime total %s" % [
		_format_number(tap_power),
		_format_number(auto_pop_rate),
		combo,
		best_combo,
		_format_number(lifetime_stars),
	]

	if combo_timer > 0.0 and combo > 1:
		status_label.text = "Combo live for %.1fs. Keep tapping the cloud orb and catch gold for a burst." % combo_timer
	else:
		status_label.text = "Tap the moving cloud orb, keep the combo alive, and buy upgrades from the right."


func _refresh_upgrade_buttons() -> void:
	for i in range(upgrades.size()):
		var upgrade: Dictionary = upgrades[i]
		var cost := _upgrade_cost(upgrade)
		var affordable := stars >= cost
		var prefix := "Buy"
		if not affordable:
			prefix = "Need"

		var button: Button = upgrade_buttons[i]
		button.text = "%s %s (%d)\n%s\nCost: %s stars" % [
			prefix,
			String(upgrade["name"]),
			int(upgrade["owned"]),
			String(upgrade["desc"]),
			_format_number(cost),
		]
		button.disabled = not affordable


func _update_button_sizes() -> void:
	var orb_size := Vector2.ONE * (ORB_BASE_SIZE + orb_size_bonus)
	var bonus_size := Vector2.ONE * BONUS_BASE_SIZE
	orb_button.size = orb_size
	bonus_button.size = bonus_size


func _clamp_orbs_inside_play_area() -> void:
	if play_area == null:
		return

	var orb_min := Vector2(PLAY_PADDING, PLAY_TOP_SAFE_ZONE)
	var orb_max := play_area.size - orb_button.size - Vector2(PLAY_PADDING, PLAY_PADDING)
	orb_max.x = max(orb_max.x, orb_min.x)
	orb_max.y = max(orb_max.y, orb_min.y)
	orb_button.position.x = clamp(orb_button.position.x, orb_min.x, orb_max.x)
	orb_button.position.y = clamp(orb_button.position.y, orb_min.y, orb_max.y)

	var bonus_min := Vector2(PLAY_PADDING, PLAY_TOP_SAFE_ZONE + 18.0)
	var bonus_max := play_area.size - bonus_button.size - Vector2(PLAY_PADDING, PLAY_PADDING)
	bonus_max.x = max(bonus_max.x, bonus_min.x)
	bonus_max.y = max(bonus_max.y, bonus_min.y)
	bonus_button.position.x = clamp(bonus_button.position.x, bonus_min.x, bonus_max.x)
	bonus_button.position.y = clamp(bonus_button.position.y, bonus_min.y, bonus_max.y)


func _upgrade_cost(upgrade: Dictionary) -> float:
	return round(float(upgrade["base_cost"]) * pow(1.58, int(upgrade["owned"])))


func _format_number(value: float) -> String:
	if value >= 1000000.0:
		return "%.2fM" % (value / 1000000.0)
	if value >= 1000.0:
		return "%.1fK" % (value / 1000.0)
	if abs(value - round(value)) < 0.05:
		return str(int(round(value)))
	return "%.1f" % value


func _make_label(text: String, font_size: int, color: Color) -> Label:
	var label := Label.new()
	label.text = text
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", color)
	return label


func _make_panel_style(fill: Color, border: Color, radius: int = 24) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = border
	style.border_width_left = 2
	style.border_width_top = 2
	style.border_width_right = 2
	style.border_width_bottom = 2
	style.corner_radius_top_left = radius
	style.corner_radius_top_right = radius
	style.corner_radius_bottom_right = radius
	style.corner_radius_bottom_left = radius
	style.shadow_color = Color(0.0, 0.0, 0.0, 0.14)
	style.shadow_size = 8
	style.content_margin_left = 12.0
	style.content_margin_top = 12.0
	style.content_margin_right = 12.0
	style.content_margin_bottom = 12.0
	return style


func _make_bubble_style(fill: Color, border: Color) -> StyleBoxFlat:
	var style := _make_panel_style(fill, border, 999)
	style.content_margin_left = 0.0
	style.content_margin_top = 0.0
	style.content_margin_right = 0.0
	style.content_margin_bottom = 0.0
	style.shadow_size = 12
	return style
