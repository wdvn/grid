# Stage 5 — Godot 4 + Pixel Perfect: Render 3D → Pixel-art

> Route B · Tool: **Godot 4.7** + **Pixel Perfect addon** · Input: GLB baked (Stage 4) · Output: scene 3D NPR render pixel-art, ready QC (Stage 6).

## 0. Mục đích
Hiệu ứng "HD-2D / NPR": mô hình 3D (Stage 4) nhưng **render ra pixel-art crisp** — giữ style pixel từ AI sheet (Stage 3) mà motion "như thật" từ 3D physics. Đây là magic của Route B.

## 1. Setup Godot + Pixel Perfect (15 phút)

### 1.1 Tạo project
1. Godot 4.7 → New Project → `Mobile` hoặc `3D` template.
2. Set **Viewport**:
   - `Project Settings → Rendering → 2D → Canvas Textures → Default Texture Filter = Nearest`
   - `Project Settings → Rendering → MSAA = 0` (pixel-art không cần MSAA)

### 1.2 Pixel Perfect addon
1. `Project → Project Settings → Editor Addons` → enable **Pixel Perfect** (cài từ AssetLib: "Pixel Perfect" by aadambar / hay `godot_pixel_perfect`).
2. Add **PixelPerfectController** node vào scene gốc:
   - `Low Resolution Mode = true`
   - `Low Resolution = Vector2i(480, 270)` (hoặc 640×360) — chọn số chia đều màn hình.
   - `Scale = Nearest` (không smooth).

### 1.3 Camera
1. `Camera3D` → `Projection = Perspective`, `Fov = 45` (góc 3/4 HD-2D) hoặc `30` (wide).
2. `Current = true`.
3. **Pixel density**: 4× (480×270 → 1920×1080) hoặc 6×. Chỉnh theo cảm giác.

## 2. Import GLB + animation (30 phút)
1. `FileSystem → Import` → kéo `assets/<char>_<clip>_baked.glb` vào scene.
2. Godot auto-import **mesh + animation** (baked keyframes Stage 4).
3. Thêm **AnimationPlayer** node, import animation từ GLB (Godot 4: GLB auto-create `AnimationPlayer`).
4. Set **origin**: nhân vật đứng ở `(0,0,0)`, feet chạm sàn.

## 3. Pixel-perfect render + dithering (1h)

### 3.1 Shader (NPR pixel-art)
Tạo **Shader** (Spatial) gán cho mesh, hoặc dùng **World Environment** + post-process:

**Cách A — Shader đơn giản (khuyến nghị):**
```glsl
// shader_greyscale.shader (tạo .tres hoặc .gdshader)
shader_type spatial;
render_mode unshaded;

uniform vec4 albedo_color : source_color = vec4(0.0);

void fragment() {
    ALBEDO = albedo_color.rgb;
    ALPHA = albedo_color.a;
}
```
- Gán vào material mesh (albedo texture từ Stage 3).

**Cách B — Post-process dithering (Floyd-Steinberg):**
1. `World Environment → Environment → Post-Process`:
   - `Tonemapper = None` (không tonemap, giữ màu phẳng).
   - `Dithering: enable` (nếu addon có) hoặc dùng **shader post-process**:
   ```glsl
   // dither_post.shader
   shader_type screen;
   void fragment() {
       vec4 c = texture(SOURCE_COLOR, UV);
       // Floyd-Steinberg / Bayer 4x4 dithering
       float bayer = bayer4x4(uv * 16.0); // precompute
       c.rgb = quantize(c.rgb, 32.0, bayer); // snap 32 mức
       EMISSION = c.rgb;
       ALPHA = c.a;
   }
   ```
2. Gán post-process shader vào **Camera** (Godot 4: `World Environment → ScreenSpaceReflections` không, dùng `Camera → Post-Process → Custom Shader`).

### 3.2 Palette snap (16–32 màu)
1. Texture albedo Stage 3 đã palette lock (16–32 màu).
2. Dithering quantize (shader §3.1) giữ palette — không drift.
3. Chỉnh `max_colors` trong shader (16/24/32) theo cảm giác.

## 4. 3D scene HD-2D (1h)
1. **Ground**: plane + texture (pixel-art, tileable) + **shadow catcher** (Godot 4: `Mesh → Shadow Catcher` hoặc shader custom).
2. **Light**: `DirectionalLight3D` (góc 45°, shadow `Soft`, `Size = 4` — pixel shadow, không blur).
3. **Billboard / Free**:
   - **Billboard 2.5D**: nhân vật luôn hướng camera (Godot: `MeshInstance3D → Billboard = Enabled`).
   - **Free 3D** (HD-2D thực sự): nhân vật + camera di chuyển tự do, parallax. (Khuyến nghị: free 3D, đẹp hơn).
4. **Camera**: `Orbit` (dev) → `Follow` (production) — follow nhân vật, offset 3/4.

## 5. State machine (nối clip) (30 phút)
1. Mỗi clip (idle/walk/attack) = 1 `AnimationPlayer` animation.
2. Dựng **state machine** (Godot 4: `AnimationTree` node):
   - Root = `BlendSpace1D` (walk speed) hoặc `BlendSpace2D` (x,y movement).
   - Transitions: `Idle ↔ Walk` (speed > 0), `Walk → Attack` (input), `Attack → Idle`.
   - Mỗi state = 1 clip Stage 4.
3. Hoặc: **AnimationPlayer + GDScript** đơn giản (switch clip theo input), không cần AnimationTree nếu clip ít.

## 6. Checklist QC (trước Stage 6)
- [ ] Pixel Perfect: `Low Res Mode` bật, `Scale = Nearest`, không shimmer
- [ ] Dithering: palette snap đúng (16–32 màu), không banding
- [ ] Light + shadow: pixel shadow crisp (không blur), đổ đúng
- [ ] Nhân vật đứng đúng (feet chạm sàn, không lún)
- [ ] Animation chạy, không jitter (Stage 4 snap đạt)
- [ ] State machine: transition mượt (idle↔walk không jump)

## 7. Pitfall log
- **Shimmer / flicker**: pixel density không chia đều màn hình. Chỉnh `Low Resolution` (480×270, 640×360) cho chia đều.
- **Blur (không pixel)**: `Default Texture Filter` chưa `Nearest` / MSAA chưa tắt.
- **Banding** (sọc màu): dithering thiếu. Bật Floyd-Steinberg / tăng max_colors.
- **Shadow blur**: `DirectionalLight → Soft Shadow` bật mạnh. Set `Size = 4`, không `16`.
- **GLB không hiện animation**: Godot import thiếu (chạy `Import → Re-import`).
- **Nhân vật lún sàn**: origin mesh sai (Stage 3). Chỉnh `MeshInstance3D → Origin` lên Y=0.
- **Billboard méo góc**: `Billboard` + camera 3/4 = méo. Dùng `Free 3D` + follow camera.

## 8. Thời gian
Setup 0.5h + import 0.5h + shader/dithering 1h + scene 1h + state machine 0.5h ≈ **~4h / nhân vật** (clip đầu). Clip sau (cùng nhân vật): ~1h (import + state chỉ).
