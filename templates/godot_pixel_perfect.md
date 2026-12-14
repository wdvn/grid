# Godot 4.7 Pixel-Perfect Preset (Stage 5)

> Copy vào project Godot. Tạo file `.gd` (Node) gán `PixelPerfectController` như Stage 5 §1.2.

## 1. Node script (pixel_perfect.gd)
Gắn vào **root node** của scene (Script). Dùng addon "Pixel Perfect" nếu có; nếu không, script dưới tự làm.

```gdscript
extends Node3D
# Pixel-perfect: render low-res rồi upscale Nearest.
@export var low_res := Vector2i(480, 270)   # chọn số CHIA ĐỀU màn hình
@export var nearest := true

func _ready():
    if not nearest:
        return
    var proj := get_viewport()
    # Godot 4.7: bật texture nearest + tắt MSAA (Project Settings, Stage 5 §1.1)
    # Set render scale (nếu dùng Compatibility renderer):
    proj.render_scale = (low_res.x / 1920.0)  # ví dụ 480/1920 = 0.25 (4x)
    # Camera: fov 45, follow target (Stage 5 §4)
```

## 2. Project Settings (Stage 5 §1.1) — copy checklist
- `Rendering → 2D → Canvas Textures → Default Texture Filter = Nearest`
- `Rendering → Anti-aliasing → MSAA = 0`
- `Rendering → Renderer = Forward+` (PC) / `Mobile` (mobile)
- `Display → Window → Size = 1920 x 1080`

## 3. Pixel density (Stage 5 §1.3)
| Density | Low Res | Màn hình |
|---|---|---|
| 4× | 480×270 | 1920×1080 |
| 6× | 320×180 | 1920×1080 |
| 3× | 640×360 | 1920×1080 |
**Chọn số CHIA ĐỀU** để không flicker (Stage 6 §1.1).

## 4. Shader post-process dithering (Stage 5 §3.1) — `dither_post.gdshader`
```glsl
shader_type screen;

uniform int max_colors : hint_range(8, 32) = 16;

// Bảng Bayer 4x4 chuẩn (giá trị / 16 => 0..1)
// [0, 8, 2, 10; 12, 4, 14, 6; 3, 11, 1, 9; 15, 7, 13, 5]
float bayer4x4(vec2 p) {
    float m[16] = [
        0.0, 8.0, 2.0, 10.0,
        12.0, 4.0, 14.0, 6.0,
        3.0, 11.0, 1.0, 9.0,
        15.0, 7.0, 13.0, 5.0
    ];
    int idx = int(mod(floor(p.y), 4.0) * 4.0 + mod(floor(p.x), 4.0));
    return m[idx] / 16.0;
}

void fragment() {
    vec4 c = texture(SOURCE_COLOR, UV);
    vec2 px = UV * resolution;          // pixel coord
    float bayer = bayer4x4(px);
    // quantize + dither
    vec3 q = floor(c.rgb * vec3(max_colors - 1.0) + bayer + 0.5) / (max_colors - 1.0);
    EMISSION = q;
    ALPHA = c.a;
}
```
> Gán: `Camera → Post-Process` (Godot 4) hoặc `World Environment → Screen`. Shader type `screen` render trên viewport.

## 5. Shadow (Stage 5 §4)
- `DirectionalLight3D`: `Enabled`, `Shadow = true`, `Size = 4` (pixel crisp, không blur).
- `DirectionalLight3D → Shadow Bias = -0.0002` (hết shadow acne).
- Ground: `MeshInstance3D` plane + `StandardMaterial3D → Albedo (pixel-art tileable)`.

## 6. State machine (Stage 5 §5)
- 1 clip = 1 animation trong `AnimationTree`.
- `BlendSpace1D` (speed) nối idle/walk/run:
  - `Idle` (speed 0), `Walk` (speed 0.3–0.7), `Run` (speed >0.7).
- Transition (input attack): `AnimationNodeOneShot` / state switch.

## 7. Pitfall
- **Flicker**: low_res không chia đều → đổi 480×270 (Stage 6 §1.1).
- **Shimmer**: MSAA chưa tắt.
- **Banding**: dithering placeholder → thay bảng Bayer thật.
- **Shadow blur**: `Size` >4.
