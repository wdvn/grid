# G.R.I.D. — Graphics Rendering for Independent Developers

> **Repo docs — nơi lưu quy trình sản xuất nhân vật / monster 2D-pixel-from-video theo Route B (3D NPR "HD-2D"). Không còn code pipeline.**

**Pivot (2026-12-14):** Toàn bộ code (React/Blender UI, rig engine, 3 module) đã được **xóa**. G.R.I.D. giờ chỉ là repo tài liệu lưu quy trình để team indie chạy được pipeline pro bằng tool chuyên nghiệp.

## Quy trình (Route B)

```
Video documentary
   │
   ▼  [docs/01_input_video.md]
Chọn clip 10s, chuẩn quay
   │
   ▼  [docs/02_mocap.md]
Mocap — DeepMotion / BlenderMocap → BVH / JSON
   │
   ▼  [docs/03_blender_3d.md]
Blender — low-poly từ AI sheet, UV, texture, armature
   │
   ▼  [docs/04_retarget_physics.md]
Retarget + IK foot + cloth + squash-stretch + BAKE
   │
   ▼  [docs/05_godot_pixel.md]
Godot 4 + Pixel Perfect — render 3D → pixel-art, dithering, palette snap
   │
   ▼  [docs/06_qa_export.md]
QC flicker / shadow / build
```

Nhân vật không humanoid (số chân / đốt khác) → xem `[docs/monster_notes.md]`.

## Mục lục

| File | Nội dung |
|---|---|
| [GEMINI.md](GEMINI.md) | Quy tắc repo, cấu trúc docs, version pin |
| [docs/01_input_video.md](docs/01_input_video.md) | Stage 1 — input video |
| [docs/02_mocap.md](docs/02_mocap.md) | Stage 2 — motion capture |
| [docs/03_blender_3d.md](docs/03_blender_3d.md) | Stage 3 — 3D low-poly trong Blender |
| [docs/04_retarget_physics.md](docs/04_retarget_physics.md) | Stage 4 — retarget + physics + bake |
| [docs/05_godot_pixel.md](docs/05_godot_pixel.md) | Stage 5 — Godot Pixel Perfect |
| [docs/06_qa_export.md](docs/06_qa_export.md) | Stage 6 — QA & export |
| [docs/monster_notes.md](docs/monster_notes.md) | Monster / non-humanoid |
| [docs/example_walkthrough.md](docs/example_walkthrough.md) | Ví dụ xuyên suốt (knight + wyrm) |
| [templates/](templates/) | File mẫu (JSON mocap, snippet Blender, preset Godot) |
| [DECISIONS.md](DECISIONS.md) | Lịch sử quyết định (pivot, vì sao bỏ code) |

## Version pin (baseline)
- Godot **4.7** · Blender **4.x** · Pixel Perfect addon (latest)
- Mocap: DeepMotion (free) / BlenderMocap
- AI gen sheet: SDXL / Flux + IP-Adapter

---
Copyright (c) 2026, **wdvn**. BSD 3-Clause (xem LICENSE).
