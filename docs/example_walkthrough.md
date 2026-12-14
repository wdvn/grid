# Ví dụ xuyên suốt — Knight + Wyrm (chạy đủ 7 stage)

> Mục đích: 1 ví dụ cụ thể (số thật, file thật, thời gian thật) để thấy đầu–cuối liền mạch. Dùng làm "kịch bản mẫu" khi bắt đầu nhân vật mới — copy, đổi tên, chạy.

## Nhân vật
- **Knight** (humanoid): retarget thẳng, 10s clip `walk + attack`.
- **Wyrm** (monster, 4 chân + spine + đuôi): retarget custom, clip `crawl`.
- Nguồn: 1 video documentary 10s (con người đi + 1 cảnh wyrm/beast bò, hoặc 2 clip tách riêng).

## Số liệu xuyên suốt

| Stage | Knight | Wyrm | File | Thời gian |
|---|---|---|---|---|
| 1 Input | 1 clip 10s, 30fps, 1080p | 1 clip 10s (hoặc reuse) | `ref/knight_walk.mp4`, `ref/knight_palette.json` | 0.5h |
| 2 Mocap | DeepMotion humanoid33 → BVH | DeepMotion humanoid (làm base) | `mocap/knight_walk.bvh` | 0.5h |
| 3 Blender | Low-poly ~1200 tris, palette 32 | Wyrm ~2000 tris (spine 5 đốt + 4 chân + đuôi) | `assets/knight.glb`, `assets/wyrm.glb` | 12h / 15h |
| 4 Retarget | Retarget thẳng + Foot IK + snap 2° | Gait diagonal-pair + Spline IK spine + đuôi follow + snap 5° | `assets/knight_walk_baked.glb`, `assets/wyrm_crawl_baked.glb` | 7h / 12h |
| 5 Godot | Pixel Perfect 4×, dither 16 màu, shadow size 4 | Cùng preset, low-res 3× (nhiều mesh) | `scenes/knight.tscn`, `scenes/wyrm.tscn` | 4h / 5h |
| 6 QA/Export | 60fps, memory <50MB, archive | 60fps, giảm keyframe density (spine nhiều) | `build/windows/`, `archive/` | 2h / 3h |

**Tổng:** Knight ~26h, Wyrm ~32h. (Clip đầu tốn setup; nhân vật tiếp theo cùng style: −40%.)

## Chạy từng stage (knight, rút gọn)

### Stage 1
- `ref/knight_walk.mp4` (10s, 30fps, 1080p, nền đơn, camera 3/4).
- `ref/knight_frames/` = 5 frame (front + 3/4 + profile).
- `ref/knight_palette.json`:
```json
{ "palette": ["#1a2436","#33405a","#5a6b8c","#c9a227","#d8c0a0","#7a1f1f","#2b2b2b"],
  "source": "knight_frame_003.png", "max_colors": 32 }
```
- QC: toàn thân, không backlit, không crop.

### Stage 2
- DeepMotion → upload `knight_walk.mp4` → model `Humanoid 33` → BVH.
- Download `mocap/knight_walk.bvh`. QC: foot-slide ~1cm (Stage 4 fix), arm-drift <10°.

### Stage 3 (Blender)
- Import AI knight sheet → block-out → sculpt → **topology pass** (edge loop ở vai/khuỷu/cổ/gối/cổ chân) → UV 512 → texture pixel-art (palette 32) → armature `mixamorig:` → export `assets/knight.glb` (~1200 tris, Y-up).
- Checklist Stage 3 §4: tất cả tick.

### Stage 4
- Nạp BVH → retarget `mixamorig:` vào knight armature → **Foot IK** (2 empty + pole, blend FK/IK) → squash-stretch nhẹ → **BAKE** → snap rotation (script trong `docs/04_retarget_physics.md` §5.2, ROT_SNAP=2.0) → export `assets/knight_walk_baked.glb`.
- QC: chân không trượt, rotation snap, linear interp.

### Stage 5 (Godot)
- Import GLB → Pixel Perfect 4× (low-res 480×270) → dither shader 16 màu → light shadow size 4 → `AnimationTree`: idle↔walk↔attack.
- QC: không flicker, không shimmer, shadow bám.

### Stage 6
- QA motion + perf (60fps, memory 38MB) → export Windows → `archive/` (giữ `mocap/knight_walk.bvh`).

## Wyrm — điểm khác (xem `monster_notes.md`)
- Stage 3: spine 5 đốt (`Body1..Body5`), 4 chân (`leg_1..4_thigh/shin/foot`), đuôi (chain 3, weight mép gốc). Topology: edge loop mỗi đốt + mỗi chân.
- Stage 4: retarget `Hips+Spine+Neck+Head` → thân; **4 chân duplicate + phase diagonal** (leg 1+3 / leg 2+4); **Spline IK** spine (uốn "sóng"); đuôi follow-through damping 0.25; **snap 5°** (motion chậm, 2° quá chặt). BAKE + xóa Spline IK.
- Stage 5: low-res 3× (nhiều mesh, giảm density), giảm keyframe 30→20fps (crawl chậm), shadow size 4.
- QC đặc biệt: gait diagonal (không 4 chân cùng bước), spine có sóng, đuôi lag.

## File layout (1 project hoàn chỉnh)
```
ref/            # Stage 1 (giữ lại)
  knight_walk.mp4
  knight_frames/
  knight_palette.json
mocap/          # Stage 2 (giữ lại để re-retarget)
  knight_walk.bvh
  wyrm_base.bvh
assets/         # Stage 3 + 4 (baked)
  knight.glb
  knight_walk_baked.glb
  wyrm.glb
  wyrm_crawl_baked.glb
scenes/         # Stage 5
  knight.tscn
  wyrm.tscn
  world.tscn
build/          # Stage 6
  windows/
archive/        # Stage 6 (version + tool pin)
  glb/ textures/ bvh/ godot/ README.md
```

## Kịch bản cho nhân vật mới (checklist nhanh)
1. Copy file layout trên, đổi tên `<char>`.
2. Stage 1: clip + palette (so `knight_palette.json`).
3. Stage 2: mocap (humanoid → thẳng; monster → base + `monster_notes`).
4. Stage 3: low-poly + topology (budget tris theo loại, xem `monster_notes`).
5. Stage 4: retarget + IK/secondary + bake + snap (snap 2° người / 5° monster chậm).
6. Stage 5: Godot pixel-perfect (preset `templates/godot_pixel_perfect.md`).
7. Stage 6: QA + export + archive (giữ BVH).
