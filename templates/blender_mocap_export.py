# blender_mocap_export.py — Export mocap/retarget action thành JSON keyframes (Stage 2 §3.5 / Stage 4)
# Chạy trong Blender Python console sau khi retarget (Stage 4) hoặc sau mocap BlenderMocap.
# Output: JSON { fps, duration, bones, frames[ {t, rot, pos} ] } theo format Stage 2 §4.

import bpy
import json
import math

ARMATURE = "Armature"      # tên object armature
ACTION_NAME = "Action"     # tên action đã retarget/bake
OUT_PATH = "//mocap_export.json"   # // = thư mục project

def export_action():
    arm = bpy.data.objects.get(ARMATURE)
    action = bpy.data.actions.get(ACTION_NAME)
    if not arm or not action:
        print(f"!!! thiếu armature '{ARMATURE}' hoặc action '{ACTION_NAME}'")
        return

    fps = bpy.context.scene.render.fps
    f_start, f_end = action.frame_range
    frames = []
    bones = []

    # Thu thập danh sách bones (từ fcurve data_path: bones.BoneName.rotation_euler[0])
    for fc in action.fcurves:
        parts = fc.data_path.split(".")
        if len(parts) >= 3 and parts[1] == "bones":
            bones.append(parts[2])

    for f in range(int(f_start), int(f_end) + 1):
        rot = {}
        for bone in bones:
            b = arm.data.bones.get(bone)
            if not b:
                continue
            pe = b.pose.bones[bone]
            # rotation_euler -> deg (local)
            e = [math.degrees(x) for x in pe.rotation_euler]
            rot[bone] = [round(e[0], 2), round(e[1], 2), round(e[2], 2)]
        loc = [round(v, 4) for v in arm.delta_location]
        frames.append({
            "t": f - int(f_start),
            "rot": rot,
            "pos": loc
        })

    out = {
        "fps": fps,
        "duration": (int(f_end) - int(f_start)) / fps,
        "bones": bones,
        "frames": frames
    }

    with open(OUT_PATH, "w") as fh:
        json.dump(out, fh, indent=2)
    print(f"OK: {len(frames)} frames, {len(bones)} bones -> {OUT_PATH}")

export_action()
