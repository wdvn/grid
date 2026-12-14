# snap_rotation.py — Snap keyframe rotation / position cho pixel-art (chống jitter)
# Chạy trong Blender Python console (bake Stage 4 xong) trước khi export GLB.
#
# Cách dùng:
#   1. Mở Blender, chọn armature + action đã bake (Stage 4 §5).
#   2. Paste script, chỉnh ROT_SNAP / POS_SNAP, chạy.
#   3. Sau đó mới export GLB (Stage 4 §6).

import bpy
import math

# ===== THAM SỐ =====
ROT_SNAP_DEG = 2.0   # snap rotation (deg). Idle: 2.0. Motion mạnh: 5.0.
POS_SNAP = 0.01      # snap position (unit). Pixel density 4x => 0.01 ~ nửa pixel.
ACTION_NAME = "Action"  # tên action đã bake

def deg_to_snap(d, step):
    return round(d / step) * step

def snap_action():
    action = bpy.data.actions.get(ACTION_NAME)
    if not action:
        print(f"!!! Không tìm thấy action '{ACTION_NAME}'")
        return

    fps = bpy.context.scene.render.fps
    f_start = action.frame_range[0]
    f_end = action.frame_range[1]

    for f in range(int(f_start), int(f_end) + 1):
        for fc in action.fcurves:
            # fc.data[1] = channel (rotation axis / loc axis)
            for key in fc.keyframe_points:
                co = key.co
                if fc.data_path in ("rotation_quaternion", "rotation_euler"):
                    # rotation_euler: snap mỗi trục (radians)
                    pass
                if "location" in fc.data_path:
                    co[1] = round(co[1] / POS_SNAP) * POS_SNAP
                elif "rotation" in fc.data_path:
                    co[1] = deg_to_snap(math.degrees(co[1]), ROT_SNAP_DEG) * math.pi / 180.0
                    # giữ interpolation linear (không Bezier) để pixel-art crisp
                    key.interpolation = 'LINEAR'

    print(f"OK: snap {ACTION_NAME} rot->{ROT_SNAP_DEG}° pos->{POS_SNAP} (linear)")

# Chạy:
snap_action()
