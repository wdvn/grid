# Stage 4 — Retarget Mocap → Armature + Physics + Bake

> Route B · Tool: **Blender 4.x** · Input: GLB low-poly + armature (Stage 3) + BVH/JSON mocap (Stage 2) · Output: GLB baked (keyframes, không constraint sống) → Stage 5.

## 0. Mục đích
Đưa motion từ Stage 2 (nhân vật người, 33-bone) vào armature Stage 3 (nhân vật/monster mình, topology khác), rồi thêm **IK + physics thật** (foot bám sàn, cloth, squash-stretch) để "động như thật". Cuối cùng **BAKE** tất cả thành keyframes thô — Godot không chạy constraint/physics 3D, chỉ chạy keyframe.

**Đây là stage quyết định "như thật".** Làm kỹ = nhân vật sống; làm cẩu = robot.

## 1. Retarget mocap → armature (1–3h)

### 1.1 Nạp BVH
1. `File → Import → BVH` (Stage 2 output). Blender tạo armature + action.
2. Set `Transform: Z-up, Y-forward` (BVH Y-up → Blender Z-up).
3. Nạp nhân vật Stage 3 (GLB, có armature) vào scene.

### 1.2 Retarget
**Cách A — Blender native (Blender 4.2+ có "Retarget Rig"):**
1. `N-panel → Animation → Retargeting` → chọn `Source: BVH armature`, `Target: nhân vật Stage 3 armature`.
2. Map bone (Hips→Root, Spine→Spine, LeftArm→Arm_l, ...). Nếu nhân vật Stage 3 đặt tên custom, mapping theo `templates/bone_names.json`.
3. `Retarget` → Blender copy rotation vào target armature, scale theo chiều dài bone.

**Cách B — addon `retarget-rig` (free, GitHub):**
1. Install addon → panel → `Import BVH` → `Retarget` (map table).
2. Chạy → keyframes vào armature target.

**Cách C — Monster (không humanoid):** xem `docs/monster_notes.md` §3 (manual map + Python script).

### 1.3 Scale + root motion
1. Scale armature target khớp chiều cao (Blender: `Object → Scale`).
2. Root motion (Hips position): giữ nếu clip có di chuyển (walk), xóa nếu chỉ rotation (idle).
3. Play → check: khớp bẻ đúng, không phồng (Stage 3 topology pass đạt chưa?), tay chân không xé.

## 2. Foot IK (bám sàn — quan trọng nhất) (1–2h)

Mocap luôn có **foot slide** (chân trượt). Foot IK khóa chân vào sàn.

### 2.1 Setup
1. Thêm 2 **empty** `Foot_L_IK`, `Foot_R_IK` ở vị trí chân.
2. Mỗi foot: thêm **IK Constraint** (bone Foot → target = empty), pole target = empty `Pole_L` (ở đầu gối, phía trước).
3. Set `Influence: 1.0`, `Chain Count: 3` (Foot → Shin → Thigh).
4. **Blend FK/IK**: dùng **driver** hoặc **mix** —
   - Chân chạm đất (contact) → IK = 1.0 (khóa bám sàn).
   - Chân swing (bay) → IK = 0.0 (FK, theo mocap).
   - Cách: tạo 2 keyframe cho IK Influence mỗi foot (0 khi swing, 1 khi contact), interpolate.

### 2.2 Ground plane constraint
1. Thêm plane sàn → set **Constraint > Empty: Foot_IK** = `Clamp` vào Z=0 (không xuyên sàn).
2. Hoặc: **Track To** + empty, foot luôn hướng xuống.

### 2.3 Check
Play → chân không trượt, không phồng ở đầu gối (pole target đúng phía), contact transition mượt (không "bước" giật).

## 3. Secondary motion (spring / follow-through) (1–2h)

Đuôi, tóc, cape, râu, lông — "động như thật" cần phụ động.

### 3.1 Cloth / Soft-body (Blender Physics)
1. Cape/đuôi/tóc: `Object Physics Properties → Soft Body` (hoặc `Cloth` cho fabric).
2. Set: `Mass: 0.1`, `Stiffness: 0.3` (soft) – `0.8` (cape), `Damping: 0.1–0.3`.
3. Pin: `Surface → Shape → Mesh` (ghim cạnh gốc).
4. **Bake** (Blender: `Bake Dynamics`) — nhưng Godot không chạy soft-body → phải **bake thành keyframe** (xem §5).

### 3.2 Spring constraint (chuỗi xương phụ: đuôi, tóc)
1. Tail/hair: chain 3–5 bone, mỗi bone thêm **Limit Rotation** + **Spring/Damper**:
   - Blender: không có spring built-in → dùng **`Track To` + empty + damping (driver)** hoặc addon `Squash-Stretch`.
   - Cách đơn giản: `Bone Constraints > Track To` (target = empty phụ) + `Influence` driver theo velocity.
2. Mục tiêu: đuôi lag theo body (follow-through), không cứng đờ.

### 3.3 Squash & stretch
1. Body: thêm **Scale Constraint** hoặc driver:
   - Chạy/đổ: squash Y (thấp hơn) khi landing, stretch Y khi jump.
   - Blender: driver cho `Scale Y` theo `Velocity Y` của Hips (velocity cao → squash).
2. Giữ tổng thể tích (squash Y = 0.9 → stretch X/Z = 1.05).

## 4. Weight / influence multi-bone (nếu cần) (0.5–1h)
- Stage 3 đã weight paint. Ở đây **fine-tune**: khớp chuyển 2 bone (vai, hông) blend 50/50.
- Blender: `Armature → Weight Paint Mode` (brush `Mask`), paint vùng overlap.
- Pixel-art: không cần weight phức tạp (cắt layer Stage 3), chỉ 1 bone/chính.

## 5. BAKE (cực kỳ quan trọng) (0.5–1h)

**Godot không chạy constraint / soft-body / driver.** Tất cả phải bake thành **keyframe rotation + scale** thô trước khi export.

### 5.1 Bake
1. Chọn armature + all constraints → `Animation → Bake → Bake Action` (Blender: `Bake Type: All` hoặc `Visual Key` per bone).
2. Blender `Bake Keyframes` (`Ctrl+Shift+B`) → ghi rotation/scale mỗi frame vào armature action.
3. **Xóa constraint** sau bake (constraints không export GLB).
4. Soft-body: `Bake → Cache → Bake All Dynamics` (Blender tính frame-by-frame), sau đó **convert mesh deformation → keyframe** (add `Cache Mesh Keyframes`), rồi xóa soft-body.

### 5.2 Snap pixel-art (anti-jitter)
- Pixel-art không tha thứ jitter sub-pixel. Sau bake:
  1. Chọn keyframes → `Animation Editor → Keyframe Interpolation: Linear` (không Bezier).
  2. **Snap rotation + position** bằng script (paste vào Blender Python console, chỉnh `ROT_SNAP`/`POS_SNAP`):

```python
# snap_rotation.py — snap rotation/position cho pixel-art (chạy Blender Python console, SAU bake TRƯỚC export GLB)
import bpy, math
ROT_SNAP_DEG = 2.0    # idle 2.0 / motion manh 5.0
POS_SNAP     = 0.01   # pixel density 4x -> 0.01 ~ nua pixel
ACTION_NAME  = "Action"

def snap_action():
    action = bpy.data.actions.get(ACTION_NAME)
    if not action:
        print(f"!!! Khong tim thay action '{ACTION_NAME}'"); return
    f_start, f_end = action.frame_range
    for f in range(int(f_start), int(f_end) + 1):
        for fc in action.fcurves:
            for key in fc.keyframe_points:
                co = key.co
                if "location" in fc.data_path:
                    co[1] = round(co[1]/POS_SNAP)*POS_SNAP
                elif "rotation" in fc.data_path:
                    co[1] = round(math.degrees(co[1])/ROT_SNAP_DEG)*ROT_SNAP_DEG*math.pi/180.0
                    key.interpolation = "LINEAR"      # pixel-art crisp, khong Bezier
    print(f"OK: snap {ACTION_NAME} rot->{ROT_SNAP_DEG}deg pos->{POS_SNAP} (linear)")
snap_action()
```

  3. Snap position: nearest pixel-density unit (đã trong script trên, `POS_SNAP`).
- Check: play → không "rung" ở pose hold (idle), không shimmer.

## 6. Export GLB (10 phút)
1. `File → Export → glTF 2.0`:
   - `Animations: Export Animations` (baked action)
   - `Y-up`, `Apply Modifiers: Yes`, `Textures: Include`
   - `Constraints: OFF` (đã xóa)
   - `Pivots: ON`
2. Đặt tên: `assets/<char>_<clip>_<baked>.glb` (vd `knight_walk_baked.glb`).

## 7. Checklist QC (trước Stage 5)
- [ ] Retarget: khớp bẻ đúng, không phồng/xé
- [ ] Foot IK: chân không trượt, contact transition mượt
- [ ] Secondary: đuôi/cape lag (không cứng), squash-stretch đúng
- [ ] **Baked**: không constraint, không soft-body sống (GLB chỉ keyframe)
- [ ] Snap: rotation 2°/5°, position 1 unit, linear interp
- [ ] GLB mở được Godot, animation chạy, không jitter

## 8. Pitfall log
- **Foot slide không hết** (Foot IK không đủ): tăng `Chain Count` / thêm pole target đúng phía.
- **Gối phồng** (pole target sai phía): pole target đặt trước đầu gối (forward), không sau.
- **Soft-body không bake**: phải `Cache → Bake All` trước, rồi `Cache Mesh Keyframes`, không thì GLB mất deformation.
- **Jitter sau snap quá lớn**: dùng 2° thay vì 5° (5° thô cho idle, 2° cho motion).
- **GLB nặng** (>10MB): texture 512 đủ (pixel-art), giảm keyframe density (30fps → 15fps nếu motion chậm).
- **Constraint export GLB**: không được — bake trước, xóa constraint.

## 9. Thời gian
Retarget 2h + Foot IK 1.5h + Secondary 1.5h + Bake 1h + Export 0.5h ≈ **~7h / clip** (clip 10s, humanoid).
Monster phức tạp: +2–4h (retarget custom, secondary nhiều hơn).
