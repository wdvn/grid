# Monster / Non-Humanoid Notes (retarget đặc biệt)

> Route B · Áp dụng khi nhân vật **không khớp humanoid 33-bone** (số chân khác, không đầu/chân rõ, cơ thể dài, cánh, vảy...). Tool: Blender + Godot, như các stage khác.

## 0. Vì sao monster khó hơn người
Mocap (Stage 2) chỉ ra **humanoid 33-bone**. Monster thường:
- Số chân khác (4, 6, 8 chân; không chân — rắn, nhện).
- Cơ thể dài / chuỗi đốt sống (rắn, rồng, sâu) — không khớp `Spine/Chest` 3 đốt.
- Cánh, đuôi, phụ bộ nhiều → secondary motion phức tạp.
- Silhouette lạ → AI sheet (Stage 3) khó tách layer / topology.

**Nguyên tắc:** Retarget **không 1:1** từ mocap người → monster. Dùng mocap người làm **động lực gốc**, rồi **remap + thêm chain** vào bộ xương custom.

## 1. Phân loại monster (chọn strategy)

| Loại | Ví dụ | Strategy |
|---|---|---|
| **Humanoid-like** | Zombie, skeleton, robot người | Retarget thẳng (Stage 4 §1) — dễ nhất |
| **Quad / nhiều chân** | Sói, ngựa, bọ, giga | FK chain per chân, parent `Pelvis`, dùng mocap `Hips+Spine` cho thân, chân riêng |
| **Spine chain (dài)** | Rắn, rồng, sâu | `Head → Neck → Body1..N → Tail`, mỗi đốt 1 bone, follow-through |
| **Flying / cánh** | Chim, rồng, dơi | Thêm `Wing_L/R` chain, flap = sine driver, không mocap |
| **Soft / blob** | Nhầy, slime | Mesh morph / soft-body, không armature phức tạp |

## 2. Topology (Stage 3 — bổ sung monster)
- **Nhiều chân**: mỗi chân = FK chain riêng (`Thigh→Shin→Foot`), parent cùng `Pelvis`. Bone names `leg_1_thigh/shin/foot`, `leg_2_...` (xem `templates/bone_names_monster.json`).
- **Spine chain**: `N` đốt, mỗi đốt 1 bone + 1 mesh part. Topology: edge loop theo mỗi đốt (Stage 3 §2.4).
- **Cánh**: mesh cánh tách riêng (không weld vào thân) → gán `Wing_L/R` bone, weight paint mép gốc.

## 3. Retarget monster (Stage 4 — bổ sung)

### 3.1 Quad / nhiều chân
1. Retarget `Hips + Spine + Neck + Head` từ mocap người → thân monster (Blender Retarget, Stage 4 §1.2).
2. **Chân**: mocap người chỉ có 2 chân → monster N chân. Strategy:
   - **Duplicate + phase**: dùng motion chân người, duplicate thành N chân, offset phase (chân 1: 0°, chân 2: 90°, chân 3: 180°, ...). Tạo **walk cycle** tự nhiên.
   - Blender: copy armature foot chain, thêm `driver` cho rotation theo `phase` (sin).
3. **Gait** (bước đi): quad = diagonal pair (chân 1+4, 2+3) — phase pair. 6 chân = 2-3-2 pattern.
4. Ground: mỗi foot 1 Foot IK (Stage 4 §2), nhiều foot → nhiều empty IK.

### 3.2 Spine chain (rắn / rồng / sâu)
1. Armature: `Root → Head → Body1..N → Tail` (N đốt).
2. **Không retarget mocap trực tiếp** (spine người 3 đốt ≠ N đốt). Thay vào đó:
   - **Procedural follow-through**: mỗi đốt bone `i` = `Track To` (empty phía trước) + **damping** (lag) → tạo chuyển động "sóng" thân.
   - Hoặc **Spline IK** (Blender addon `Spline IK`): 1 spline cong → N đốt bám theo → thân uốn mềm.
3. **Head**: retarget mocap `Neck+Head` (nhìn theo, target).
4. **Swim/crawl cycle**: thêm driver (sin) cho spine → chuyển động "sống" không cần mocap.

### 3.3 Cánh (flap)
1. `Wing_L/R` chain (3–5 đốt).
2. **Flap = driver sine**: `Rotation Z = A * sin(t * freq + phase)`, `A`=amplitude (rad), `freq`=Hz.
3. Phase L/R đối lập (L flap + , R flap −). Gliding (chờ): amplitude → 0 (driver blend).
4. Không cần mocap cho cánh (cánh người không khớp).

## 4. Secondary motion (Stage 4 — bổ sung)
- **Rất quan trọng** với monster (nhiều phụ bộ). Mỗi chain (đuôi, râu, sừng, chân) thêm spring/damping (Stage 4 §3.2).
- **Squash-stretch** mạnh hơn người (monster "mềm" hơn, cảm giác sống).

## 5. Godot (Stage 5 — bổ sung)
- Nhiều foot IK / spline → GLB nặng + nhiều animation. **Batch** hoặc chia clip.
- Cánh / đuôi: bake driver sine thành keyframe (Stage 4 §5) — Godot không chạy driver.
- Performance: monster nhiều chain → giảm N đốt (dưới 8–10), giảm keyframe density.

## 6. Checklist QC (monster)
- [ ] Số chân / đốt khớp design (silhouette AI sheet)
- [ ] Gait (bước đi) tự nhiên (phase pair đúng)
- [ ] Spine follow-through (không cứng, có "sóng")
- [ ] Cánh flap (phase L/R đối lập)
- [ ] Nhiều foot IK (không trượt)
- [ ] Secondary (đuôi/râu) lag đúng
- [ ] Tris budget (monster không >3k, hoặc chia nhiều mesh)
- [ ] GLB bake, không driver / constraint sống

## 7. Pitfall log
- **Gait robot** (4 chân đi cùng lúc): phase sai. Quad = diagonal pair (1+4, 2+3).
- **Spine cứng** (không sóng): damping thiếu. Tăng `Influence` follow-through hoặc dùng Spline IK.
- **Cánh lệch phase** (2 cánh vạt cùng pha → nhìn "mở/đóng" thay vì "vỗ"): phase L/R phải **đối lập**.
- **Nhiều foot IK nặng**: 8 foot × IK + ground constraint → FPS tụt. Giảm `Chain Count`, hoặc chỉ 4 foot IK (chân chính).
- **Retarget người → monster "nhìn người"**: monster quá humanoid. Chỉnh topology (Stage 3) + scale (khác người) + thêm phụ bộ → phá vỡ "người".
- **AI sheet monster khó tách** (vảy, nhiều chi tiết): dùng SAM2 tách, hoặc topology đơn giản hóa (HD-2D không cần chi tiết).

## 8. Thời gian
- Humanoid-like: +0h (retarget thẳng, như Stage 4).
- Quad / nhiều chân: +2–3h (gait + nhiều foot IK).
- Spine chain: +3–4h (procedural follow-through / Spline IK).
- Cánh: +1–2h (flap driver).
- Monster phức tạp (nhiều loại cùng lúc): +6–10h.
