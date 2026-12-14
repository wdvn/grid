# Templates

> File mẫu dùng chung cho các stage (Route B). Copy vào project thật, sửa theo nhân vật.

## Index
| File | Dùng ở | Nội dung |
|---|---|---|
| `bone_names.json` | Stage 4 (retarget) | Tên bone humanoid FK chuẩn + aliases (map mocam → rig) + IK targets |
| `bone_names_monster.json` | Stage 3/4 (monster) | Armature template: quad 4-chân, spine chain, cánh + gait/flap |
| `mocap_json.sample.json` | Stage 2 (mocap) | Sample JSON keyframes (2 frame minh họa format) |
| `blender_mocap_export.py` | Stage 4 (export) | Script Blender: export action → JSON (retarget/mocap) |
| `snap_rotation.py` | Stage 4 (bake) | Script Blender: snap rotation/position cho pixel-art (chống jitter) |
| `godot_pixel_perfect.md` | Stage 5 (Godot) | Preset Pixel Perfect: node script, Project Settings, shader dither, shadow, state machine |

## Quy ước
- Snippet Python/GDScript trong đây là **minh họa tài liệu** (chạy trong Blender/Godot, không chạy standalone trong repo — đúng GEMINI §3 "no code").
- Bản / version pin: Godot 4.7 · Blender 4.x (xem `GEMINI.md` §4).
- Mỗi khi đổi tool version → cập nhật file tương ứng + ghi vào `docs/<stage>.md` Pitfall log.
