# Stage 2 — Mocap: Video → BVH / JSON Keyframes

> Route B · Tool: **DeepMotion (free tier)** hoặc **BlenderMocap addon** · Input: clip 10s (Stage 1) · Output: BVH hoặc JSON keyframes humanoid 33-bone.

## 0. Mục đích
Biến clip video thành **keyframe rotations per bone** (FK) để Stage 4 retarget vào armature Blender. Đây là stage "nối" video → 3D. Chất lượng mocap quyết định 50% "động như thật" — detector lỗi → jitter → pixel flicker ở Godot.

## 1. Chọn tool

| | DeepMotion (Kinetix) | BlenderMocap (addon) | Rokoko Video |
|---|---|---|---|
| Giá | Free (3 render/ngày) / Pro $30/th | Free (Blender addon) | $30/th |
| Input | Video MP4 | Video MP4 (Blender VSE) | Video MP4 |
| Output | FBX / BVH / JSON | BVH (Blender armature) | BVH |
| Quality | ★★★★ (cloud, nhiều model) | ★★★ (local, cần chỉnh) | ★★★★★ |
| Setup | Upload web, 5 phút | Install addon + Blender | Upload web |
| Privacy | Video upload cloud | 100% local | Video upload cloud |

**Khuyến nghị:**
- **Quick (indie 1 người):** DeepMotion — upload, nhận FBX trong 5 phút, không cần Blender skill mocap.
- **Local / privacy (không upload video):** BlenderMocap — chạy Blender, 30–60 phút setup + chỉnh.
- **Budget có + quality cao nhất:** Rokoko Video.

## 2. Quy trình DeepMotion (10–20 phút)

### 2.1 Upload
1. Truy cập `deepmotion.ai` → Create Motion → upload clip (Stage 1).
2. Chọn model: **Humanoid 33-bone** (đủ cho humanoid). Monster → Stage 4 retarget.
3. Set: `Output: BVH + FBX`, `FPS: 30`, `Start/End frame` khớp clip.
4. Upload → chờ 2–5 phút (free tier queue).

### 2.2 QC output
1. Download BVH → mở Blender (File → Import → BVH).
2. Nạp vào 1 armature humanoid có sẵn (BlenderMocap có template, hoặc Mixamo).
3. Play animation → check:
   - **Jitter**: keypoint rung >2°/frame → detector lỗi (nền động, blur). Fix: chọn đoạn khác (Stage 1) hoặc tăng `confidence threshold`.
   - **Foot slide**: chân trượt trên sàn → Stage 4 fix bằng Foot IK.
   - **Arm drift**: tay bay ra xa → detector mất keypoint (chặn bởi tay đối diện). Fix: chọn view khác.
4. Nếu lỗi >5% frames → quay lại Stage 1 (chọn clip khác).

### 2.3 Export BVH
- File: `mocap/<character>_<clip_name>.bvh`
- FPS ghi trong file phải khớp clip (30fps).
- Bone names: DeepMotion dùng `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `LeftShoulder`, `LeftArm`, `LeftForeArm`, `LeftHand`, ... (chuẩn FBX).

## 3. Quy trình BlenderMocap (30–60 phút, local)

### 3.1 Setup addon
1. Blender 4.x → `Edit → Preferences → Add-ons` → tìm `BlenderMocap` (nếu chưa, install từ GitHub).
2. Hoặc: `Extensions` (Blender 4.2+) → search "mocap" → install.

### 3.2 Import video
1. `Video Sequence Editor` → `Add → File` → chọn clip (Stage 1).
2. Set `Frame Range` = 0–300 (10s × 30fps).

### 3.3 Track keypoints
1. `BlenderMocap` panel (N-panel) → `New Mocap Session`.
2. Chọn model: `Humanoid 33` hoặc `Custom` (monster).
3. **Manual tracking** (chính xác nhất):
   - Frame-by-frame: click từng keypoint trên video (2–3 phút/frame × 300 frame = quá lâu).
   - **Auto + refine**: chạy auto-tracker (BlenderMocap có) → sau đó refine manual frame có lỗi (chỉ ~10–20% frames cần sửa).
4. **Semi-auto** (khuyến nghị):
   - Frame 0: đặt keypoints thủ công (1 lần, ~5 phút).
   - Chạy `Auto Track Forward` (BlenderMocap → Track → Forward).
   - Frame 300: đặt keypoints → `Auto Track Backward`.
   - Chỉnh frames giữa có jitter (mở timeline, zoom, fix 10–20 frames).

### 3.4 Retarget vào armature
1. Tạo armature humanoid (BlenderMocap có template `Humanoid33`).
2. `Mocap → Retarget`: map tracked keypoints → bone rotations.
3. Set `Root Motion`: bật (giữ vị trí feet) hoặc tắt (chỉ rotation, feet đứng yên).
4. `Bake` → keyframes vào armature.

### 3.5 Export
1. `File → Export → glTF/BVH` → `mocap/<character>_<clip_name>.bvh`.
2. Hoặc export JSON (script Python, paste vào Blender console):

```python
# blender_mocap_export.py — export action -> JSON keyframes (chạy trong Blender Python console)
import bpy, json, math
ARMATURE, ACTION_NAME, OUT_PATH = "Armature", "Action", "//mocap_export.json"

def export_action():
    arm, action = bpy.data.objects.get(ARMATURE), bpy.data.actions.get(ACTION_NAME)
    if not arm or not action:
        print(f"!!! thieu armature '{ARMATURE}' hoac action '{ACTION_NAME}'"); return
    fps, f_start, f_end = bpy.context.scene.render.fps, *action.frame_range
    frames, bones = [], []
    for fc in action.fcurves:                      # bones.X.rotation_euler[0]
        p = fc.data_path.split(".")
        if len(p) >= 3 and p[1] == "bones": bones.append(p[2])
    for f in range(int(f_start), int(f_end) + 1):
        rot = {}
        for b in bones:
            pe = arm.data.bones[b].pose.bones[b]
            e = [math.degrees(x) for x in pe.rotation_euler]
            rot[b] = [round(e[0],2), round(e[1],2), round(e[2],2)]
        frames.append({"t": f-int(f_start), "rot": rot,
                       "pos": [round(v,4) for v in arm.delta_location]})
    json.dump({"fps":fps,"duration":(int(f_end)-int(f_start))/fps,"bones":bones,"frames":frames},
              open(OUT_PATH,"w"), indent=2)
    print(f"OK: {len(frames)} frames, {len(bones)} bones -> {OUT_PATH}")
export_action()
```

## 4. JSON format (nếu export thay vì BVH)
```json
{
  "fps": 30,
  "duration": 10,
  "bones": ["Hips","Spine","Chest","Neck","Head","LeftShoulder","LeftArm","LeftForeArm","LeftHand","RightShoulder","RightArm","RightForeArm","RightHand","LeftUpLeg","LeftLeg","LeftFoot","LeftToe","RightUpLeg","RightLeg","RightFoot","RightToe"],
  "frames": [
    { "t": 0, "rot": { "Hips":[0,0,0], "Spine":[2,0,-1], "Chest":[1,0,0.5], ... }, "pos": [0,0,0] },
    { "t": 1, "rot": { "Hips":[0,0,1], "Spine":[2.5,0,-1.5], ... }, "pos": [0.01,0,0] },
    ...
  ]
}
```
- `rot` = Euler XYZ (deg), local-space.
- `pos` = Hips position (root motion).
- 300 frames × 21 bones × 3 axes = ~18,900 số. File ~500KB–2MB.

## 5. Checklist QC (trước Stage 4)
- [ ] File BVH/JSON mở được (Blender import không lỗi)
- [ ] FPS khớp clip (30fps)
- [ ] Bone names khớp template (so `templates/bone_names.json`)
- [ ] Không jitter >3°/frame (play animation, zoom timeline)
- [ ] Foot slide < 2cm (chân bám sàn, hoặc ghi chú "Stage 4 Foot IK fix")
- [ ] Arm drift < 15° (tay không bay)
- [ ] File đặt đúng path: `mocap/<char>_<clip>.bvh`

## 6. Pitfall log
- **DeepMotion free queue 30+ phút**: tránh giờ cao điểm, hoặc dùng BlenderMocap local.
- **BVH import vào Blender: Y-up vs Z-up**: Blender dùng Z-up, BVH thường Y-up. Blender tự convert (check `Import → Transform: Z-up, Y-forward`).
- **Key points bị che** (tay trước mặt che tay sau): detector drop → jitter. Fix: chọn view 3/4 thay vì front.
- **Monster không humanoid**: DeepMotion/BlenderMocap chỉ có humanoid model. → Stage 4 (retarget custom) + `docs/monster_notes.md`.
- **Foot slide nhiều**: bình thường với mocap. Stage 4 Foot IK sẽ fix. Không cần fix ở Stage 2.
- **FPS mismatch** (clip 24fps, mocap 30fps): animation nhanh/chậm hơn thật. Kiểm tra `fps` field trong BVH/JSON.

## 7. Thời gian
- DeepMotion: **10–20 phút** (upload + download + QC)
- BlenderMocap: **1–2 giờ** (manual track) hoặc **30–60 phút** (semi-auto)
