# Stage 6 — QA & Export (Build sản xuất)

> Route B · Tool: **Godot 4.7** · Input: scene pixel-perfect (Stage 5) · Output: build chạy trên device target + archive asset sạch.

## 0. Mục đích
Đoạn cuối pipeline: đảm bảo output **không flicker, không shimmer, không méo style**, chạy được trên device thật (mobile / PC / console), rồi đóng gói. Stage này catch các lỗi chỉ thấy khi chạy real-time, không thấy trong editor.

## 1. QA motion (30 phút)

### 1.1 Pixel flicker / shimmer
- Chạy scene, zoom camera 100% → 200% → 50% (pixel density khác nhau).
- **Lỗi**: pixel "nhấp nháy" khi camera / nhân vật di chuyển → pixel density không chia đều.
- **Fix**: `PixelPerfectController → Low Resolution` = số **chia đều** màn hình (480×270, 640×360). Tránh 512×288 (không chia đều 1920×1080).
- **Test**: di chuyển nhân vật 1 vòng, camera follow → không shimmer.

### 1.2 Jitter (motion rung)
- Chạy clip idle / walk → nhân vật "rung" ở pose hold → Stage 4 snap chưa đủ.
- **Fix**: quay Stage 4, snap rotation 2° (không 5°), linear interp.

### 1.3 Style drift (palette)
- So sánh render Godot với AI sheet gốc (Stage 3).
- **Lỗi**: màu nhòe / banding → dithering thiếu, palette không lock.
- **Fix**: tăng `max_colors`, bật Floyd-Steinberg (Stage 5 §3.2).

### 1.4 Shadow
- Shadow blur → `DirectionalLight → Soft Size` quá lớn (Stage 5 §7).
- Shadow "bơi" khi nhân vật di chuyển → shadow không bám (chỉnh `light shadow bias`).
- Test: di chuyển nhân vật trên nền → shadow bám sát, không trôi.

## 2. QA performance (20 phút)
- **FPS**: target 60fps (mobile) / 60–120 (PC).
  - `Godot → Debugger → Profiler`: check `Rendering` + `Physics`.
- **Memory**: GLB >10MB → giảm texture (512 đủ pixel-art), giảm keyframe density (30→15fps motion chậm).
- **Draw calls**: nhiều nhân vật → **batch** (cùng material), hoặc **instancing** (nhiều copy).
- **Device thật** (không chỉ editor):
  - Mobile: chạy trên điện thoại (không mô phỏng). Pixel-art mobile nặng → giảm resolution (480×270).
  - Console: test shader (mobile / desktop khác).

## 3. Export / Build (30 phút – 2h)

### 3.1 Export template
1. Godot → `Editor → Install Export Templates`.
2. Set target: `Windows / macOS / Linux / Android / iOS / Web`.

### 3.2 Project Settings (production)
- `Project Settings → Application → Run → Main Scene` = scene chính.
- `Rendering → Renderer = Forward+` (mobile) / `Mobile` (mobile thực).
- `Display → Window → Size` = 1920×1080 (pixel density 4×).

### 3.3 Export
- `Project → Export` → chọn target → `Export`.
- File: `build/<project>_<target>.<ext>` (`.exe`, `.apk`, `.aab`, `.zip` web).

### 3.4 Asset archive (gửi team / version)
```
archive/
  glb/          # <char>_<clip>_baked.glb (Stage 4)
  textures/     # albedo_512.png, normal_512.png (Stage 3)
  bvh/          # mocap raw (Stage 2, giữ lại để re-retarget)
  godot/        # .godot project (version pin 4.7)
  README.md     # version pin + build date + tool version
```
- **Giữ BVH raw** (Stage 2) — khi đổi retarget / style, không cần mocap lại (tiết kiệm 1–2h).

## 4. Checklist QC (final)
- [ ] Không pixel flicker / shimmer (3 mức zoom)
- [ ] Không jitter (idle / walk)
- [ ] Palette đúng (so AI sheet gốc)
- [ ] Shadow bám, không blur / trôi
- [ ] 60fps trên device thật
- [ ] Memory < 50MB (mobile), < 200MB (PC)
- [ ] Build chạy (không crash import / run)
- [ ] Asset archive đầy đủ (GLB + texture + BVH + Godot)

## 5. Pitfall log
- **Flicker chỉ mobile** (editor không thấy): chạy device thật, giảm resolution.
- **Jitter chỉ clip nhất định**: clip đó Stage 4 snap sai → quay lại snap 2°.
- **Build web (HTML5) chậm**: WebGL2 + texture nhiều → giảm texture, hoặc target native.
- **GLB import lỗi Godot version**: Godot 4.7 đọc GLB 2.0, không đọc GLB cũ (3.0). Re-export.
- **Android OBB / APK phân tách**: asset >100MB → tách OBB (Godot tự làm, set `Export → OBB`).
- **Console (PS/Xbox) không export trực tiếp**: build PC + submit (nền tảng khác, ngoài scope Route B).

## 6. Thời gian
QA motion 0.5h + performance 0.5h + export 0.5–2h (tuỳ target) ≈ **~2–4h / build**.
Re-export (chỉ đổi asset): ~30 phút.

## 7. Version pin (ghi vào archive/README)
- Godot 4.7 · Blender 4.x · Pixel Perfect addon <version>
- GLB: glTF 2.0, Y-up, baked, no constraints
- Texture: 512/1024, 16–32 màu
- Build date + target
