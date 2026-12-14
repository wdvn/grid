# Stage 3 — Blender: Điêu khắc / Modeling 3D Low-poly từ AI Sheet

> Route B (3D NPR "HD-2D") · Tool: **Blender 4.x** · Output: GLB low-poly + armature, topology khớp để Stage 4 retarget mocap.
> Bản: baseline Godot 4.7 · Blender 4.x · Pixel Perfect addon (latest).

## 0. Mục đích
Đưa 2D pixel-art (AI sheet) thành **mô hình 3D low-poly** có topology "đẹp" (edge loop chạy theo khớp), đủ để:
- Gán texture pixel-art (albedo + 1 normal nhẹ) mà không bị méo.
- Tách armature khớp chuẩn (FK chain) để **retarget mocap người → humanoid** và **retarget vào monster custom** (số chân/đốt khác).

Nếu topology xấu (quá dày, không có loop ở khớp) → Stage 4 retarget sẽ giật, squash-stretch và cloth không chạy. **Đây là stage đắt nhất về thời gian, làm kỹ ngay từ đầu.**

## 1. Input (từ Stage 1–2 + AI gen)
- **Reference sheet** (2D, pixel-art): 1 master view front + 3/4 view, tách thành các vùng (head / torso / arm_l / arm_r / leg_l / leg_r / cape / shadow...). Tách bằng SAM2 hoặc Aseprite.
- **Palette lock** (JSON 16–32 màu) giữ từ frame video gốc.
- Mục tiêu poly: **humanoid 500–1500 tris, monster tùy (đơn giản 300–800, phức tạp tới 2–3k)**. HD-2D không cần hi-poly.

## 2. Quy trình từng bước (Blender)

### 2.1 Setup scene (5 phút)
1. File mới → xóa default Cube. Set unit `Scene Properties > Units = 1.0` (1 unit = 1 m), người ~1.8 units.
2. Camera front + top ortho (View → Camera → Top/Front, bật `Orthographic`) làm reference plane.
3. Import AI sheet làm **image reference** (Add → Image Plane, đặt sau nhân vật, opacity 0.4) — vẽ theo.

### 2.2 Block-out (khối thô, 1–2h)
Nguyên tắc: **block-out trước, sculpt sau**. Không sculpt chi tiết khi chưa đúng block.
1. `Shift+A → Mesh → Cube` cho mỗi khối cơ bản: đầu, ngực, chậu, cánh tay (2 đốt), chân (2 đốt), đuôi/cáp nếu có.
2. Giữ **edge loop chạy theo khớp** — ở cổ, vai, khuỷu, đầu gối, cổ chân, có **1 loop vuông** (4 cạnh) để deform (xem §2.4).
3. Dùng `S` scale + `G` move ráp các khối lại. Tmp: mỗi "block" là 1 object riêng, sau đó `Ctrl+J` join.
4. Mục tiêu block-out: nhìn từ front/top giống silhouette trong AI sheet.

### 2.3 Sculpt / refine (2–4h) — "điêu khắc" đúng nghĩa
1. Vào **Sculpt Mode** (chỉ tinh tiết, KHÔNG phá topology block-out). Brush dùng:
   - `Draw` (độn), `Draw Thin` (mỏng), `Pinch` (hạ), `Smooth` (mượt).
   - Mask bằng `Alpha` brush để không chạm vùng không muốn.
2. Với pixel-art style: **giữ bề mặt tương đối phẳng + silhouette rõ**, không sculpt chi tiết da/nhăn (không cần). HD-2D đẹp nhờ **silhouette + màu**, không phải surface detail.
3. Chi tiết nhỏ (sừng, móng, vây, đuôi): `Extrude` (`E`) từ block-out, giữ quad. **Tránh ngon (tri) dày** — ngon (tri/n-gon) gây méo texture.
4. **Remesh** (chỉ khi topology hỏng): `Sculpt > Remesh > Voxel` (size ~0.05) → `Retopo` hoặc giữ voxel nếu tris còn <3k. Voxel làm mất edge-loop khớp → sau remesh phải **thêm lại loop** ở khớp (§2.4).

### 2.4Topology pass (QUAN TRỌNG NHẤT, 1–3h)
1. `Edit Mode`, `Mesh → Clean Up → Limited Dissolve` (angle 2°) gộp cạnh thừa.
2. **Mỗi khớp cần 1 edge loop 4-cạnh** chạy vuông quanh nó (vai, khuỷu, cổ, đầu gối, cổ chân). Không có loop → deform bẻ gãy.
3. Dùng `Loop Cut` (`Ctrl+R`): thêm loop ở khớp thiếu, **trước khi** sculpt mạnh.
4. Kiểm tra: rotate bone (Stage 4) mà mặt không phồng/nhăn = topology đạt.

### 2.5 UV + texture pixel-art (1–2h)
1. `Edit Mode > UV > Smart UV Project` (mỗi part) hoặc unwrap thủ công nếu muốn texture pixel-art không méo.
2. **Texture = pixel-art albedo** (dùng palette lock 16–32 màu):
   - Paint trong Substance / Aseprite / Blender (Shader Node → Principled → Base Color = texture).
   - HD-2D: **không cần PBR full**. Chỉ `Albedo` + **1 normal map nhẹ** (để pixel-perfect render có chiều sâu) + `Metallic/Roughness` thường (gửi shader flat).
3. Texture size: **power of 2, thường 512×512 hoặc 1024×1024** (pixel-art → không cần 4K). Dithering (Floyd-Steinberg) sẽ áp ở Stage 5 Godot, không phải đây.

### 2.6 Armature (rig) (1–2h)
1. `Shift+A → Armature` ở gốc nhân vật.
2. Build **FK chain** khớp chuẩn (Blender rig): `Root → Pelvis → Spine → Chest → Neck → Head`; `Chest → Shoulder_l/r → UpperArm → ForeArm → Hand`; `Pelvis → Thigh → Shin → Foot`.
3. **Quy tắc đặt bone:**
   - Origin khớp ở **trên** (gối: origin trên, mắt cá: origin dưới) để rotate đúng.
   - Tên bone **chuẩn hóa** (dùng prefix `mixamorig:` nếu retarget từ mocam người, hoặc đặt tên tự do nhưng ghi trong §5 template).
4. Parent: `Ctrl+A > Armature Deform` (chọn mesh trước, armature sau).
5. **Weight paint** (Brush: `Mask`): paint vùng ảnh hưởng đúng, blend ở khớp (2 bone overlapping). Kiểm tra: vào Pose Mode, rotate từng bone, mesh phồng đúng, không "xé" ở khớp.

### 2.7 Export GLB (10 phút)
1. `File → Export → glTF 2.0`:
   - `Animations: Export Animations` (nếu đã bake), `Y-up` (Godot đọc).
   - `Apply: Modifiers = Yes`, `Textures: Include` (gán albedo+normal).
   - Tắt `Constraints` sống (bake trước — Stage 4 làm).
2. Đặt tên theo §5 template → `assets/<character>.glb`.

## 3. Template (đặt trong `templates/`)
- `templates/blender_armature_bone_names.json` — bảng tên bone chuẩn (FK) để retarget khớp.
- `templates/blender_export_glb.glb` — sample export.
- `templates/pixel_texture_512.png` — sample albedo pixel-art 16 màu.

## 4. Checklist QC (trước khi sang Stage 4)
- [ ] Tris: humanoid 500–1500 / monster đúng budget (không >3k).
- [ ] Mỗi khớp có **1 edge loop 4-cạnh** (vai, khuỷu, cổ, gối, cổ chân).
- [ ] Không tam giác (tri) dày, không n-gon (đa giác >4 cạnh) — chỉ quad.
- [ ] Silhouette khớp AI sheet (front + 3/4 view).
- [ ] Palette đúng (16–32 màu, lock từ frame video).
- [ ] Armature: FK chain đủ, origin khớp đúng, weight paint không "xé".
- [ ] GLB export: Y-up, texture gán, không có constraint sống.
- [ ] Chạy 1 lần: rotate foot bone → mesh không phồng (topology pass đạt).

## 5. Pitfall log (ghi khi gặp)
- **Loop cut thiếu ở khớp** → deform bẻ gãy: fix = thêm `Ctrl+R` trước khi sculpt mạnh, không sửa sau khi topology vỡ.
- **Voxel remesh ăn mất edge-loop** → phải thêm loop lại bằng tay ở mỗi khớp.
- **Texture méo** (pixel-art bị kéo) → unwrap sai, dùng Smart UV + kiểm tra UV không chồng.
- **Bone origin sai** (gối origin dưới → xoay ngược) → rotate bone 180° hoặc đặt lại origin.
- **Monster nhiều chân**: FK chain mỗi chân riêng, parent cùng `Pelvis`, bone names `leg_1_thigh/shin/foot` (xem `docs/monster_notes.md`).
- **GLB không chạy Godot**: kiểm tra Y-up + texture path, mở Godot console xem log.

## 6. Thời gian ước tính (nhân vật humanoid)
Block-out 2h + Sculpt 3h + Topology 2h + UV/texture 1.5h + Armature 1.5h + Export 0.5h ≈ **~12h / nhân vật**.
Monster đơn giản ~8h, monster phức tạp (nhiều chân/đuôi) ~15–20h.
