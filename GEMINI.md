# G.R.I.D. Studio — Project Rules & Guidelines (v3.0 — Docs-Only Pipeline Repo)

## 0. Định vị (Pivot 2026-12-14)

**G.R.I.D. giờ là repo LƯU QUY TRÌNH (docs), KHÔNG CÒN CODE.**

Quyết định chốt **Route B (pro 3D NPR "HD-2D")** là pipeline sản xuất chính:
```
Video documentary → Mocap (DeepMotion / BlenderMocap)
  → Blender (retarget + IK + physics + cloth + pixel texture)
  → Godot 4 + Pixel Perfect addon (render 3D → pixel-art 2D)
```

- Tool (Blender, Godot, mocap, AI gen) là **công cụ chuyên nghiệp, chạy ngoài repo này**.
- Repo G.R.I.D. **chỉ chứa**: quy trình từng bước, template file (JSON mocap, GLB), checklist, quyết định tool, pitfall log.
- **Không viết code pipeline** trong repo này. Snippet Blender Python / Godot GDScript chỉ dùng để minh họa, không chạy standalone.

## 1. Nội dung bắt buộc của mỗi stage (docs)
Mỗi pipeline stage có 1 trang, gồm:
1. **Mục đích** — giai đoạn làm gì, input / output.
2. **Công cụ** — tool cụ thể + link + chi phí (free / paid) + version pin.
3. **Từng bước** — step-by-step, copy-paste được (script Blender Python, setting Godot addon).
4. **Template file** — JSON mocap, GLB naming, pixel density presets.
5. **Checklist QC** — lỗi hay gặp (pixel flicker, jitter, monster retarget lệch) + cách fix.
6. **Pitfall log** — lần nào vấp, sửa sao.

## 2. Index các stage
| File | Stage |
|---|---|
| `docs/01_input_video.md` | Chọn / đoạn video, chuẩn quay, clip 10s |
| `docs/02_mocap.md` | DeepMotion / BlenderMocap → BVH / JSON |
| `docs/03_blender_3d.md` | Low-poly từ AI sheet, UV, texture, armature |
| `docs/04_retarget_physics.md` | Retarget, IK foot, cloth, squash-stretch, bake |
| `docs/05_godot_pixel.md` | Godot 4 + Pixel Perfect, dithering, palette snap |
| `docs/06_qa_export.md` | QC flicker, shadow, build |
| `docs/monster_notes.md` | Riêng: retarget monster (đổi số chân / đốt) |
| `docs/example_walkthrough.md` | Ví dụ xuyên suốt (knight + wyrm) chạy đủ 7 stage |
| `templates/` | JSON mocap, bone names, Godot pixel-perfect preset (script Blender inline trong `docs/`) |

## 3. Quy tắc repo
- **Không code** trong repo (chỉ snippet minh họa tài liệu).
- Mỗi thay đổi quy trình → cập nhật file stage + ghi vào Pitfall log.
- Tool upgrade (Blender / Godot version) → ghi version pin trong file tương ứng.
- Giữ repo **đọc được trong 15 phút** cho người mới: index → 1 stage → checklist.

## 4. Version pin (baseline)
- Godot **4.7** · Blender **4.x** · Pixel Perfect addon (latest, ghi version)
- Mocap: DeepMotion (free tier) / BlenderMocap
- AI gen sheet: SDXL / Flux + IP-Adapter (style lock từ frame video)
