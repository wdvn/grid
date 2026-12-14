# Stage 1 — Input Video (Chọn & chuẩn bị đoạn source)

> Route B · Tool: bất kỳ video editor (DaVinci Resolve / CapCut / ffmpeg) · Output: clip 10s chuẩn, sẵn sàng cho mocap.

## 0. Mục đích
Đoạn video documentary là **source duy nhất** cho toàn pipeline. Chụp sai → mocap sai → retarget sai → Godot flicker. Stage này chỉ tốn 30 phút nhưng quyết định chất lượng 80% output.

## 1. Yêu cầu clip 10s
| Thuộc tính | Yêu cầu | Lý do |
|---|---|---|
| Độ dài | **8–12s** (không ngắn <8s, không dài >15s) | Mocap 8s đủ 1 cycle walk/run; >15s → file nặng, mocap chậm |
| Resolution | ≥1080p (1920×1080), 24/30/60 fps | Mocap cần tối thiểu 960p để detect keypoints |
| Nền | Đơn sắc hoặc ít detail, nhân vật tách rõ | Detector lẫn background → jitter |
| Ánh sáng | Đều, không backlit, không shadow cứng trên mặt | Keypoint drift ở vùng tối |
| Nhân vật | 1 người/monster trong khung, toàn thân (đầu–gót chân) | Không crop mất foot/hand |
| Camera | Cố định (trípod) hoặc handheld ổn định | Camera shake → mocap noise |
| Nhân vật | Nhìn thẳng camera hoặc 3/4 (không back) | Detector chỉ phát hiện front/3-4 view |

## 2. Chọn đoạn từ video documentary
1. Duyệt video → đánh dấu đoạn có **1 pose cycle rõ** (walk, idle, run, attack, or monster movement).
2. Ưu tiên đoạn **nhiều chuyển động liên tiếp** (không stand-still, không cut giữa đoạn).
3. Nếu video có nhiều nhân vật → chọn **1 nhân vật rõ nhất**, isolate bằng crop (DaVinci/CapCut).
4. Export clip:
```
ffmpeg -ss <start> -i doc.mp4 -t 10 -r 30 \
  -vf "scale=w=1920:h=1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=black" \
  -c:v libx264 -crf 18 -an out.mp4
```

## 3. Reference frame (cho AI gen — Stage 3)
Cùng lúc export clip, **cất 3–5 frame** đẹp nhất (front + 3/4 view) làm reference cho AI character sheet:
```
frames/
  frame_001.png   ← front view, nhân vật rõ
  frame_004.png   ← 3/4 view
  frame_007.png   ← profile (nếu có)
  palette.json    ← 16–32 màu chính (extract bằng color picker)
```
Palette JSON mẫu:
```json
{
  "palette": ["#1a2a3a", "#3b5c8a", "#6a9fcf", "#c41e3a", "#f5e6d0", ...],
  "source": "frame_004.png",
  "max_colors": 32
}
```

## 4. Checklist QC (trước khi sang Stage 2)
- [ ] Clip 8–12s, 1080p, 30fps
- [ ] Nhân vật toàn thân (đầu→gót), không crop
- [ ] Nền đơn, không backlit
- [ ] Camera ổn định
- [ ] Đã export 3–5 reference frame + palette.json
- [ ] Clip chạy được trong VLC (không corrupt)

## 5. Pitfall log
- **Nhầm đoạn cut**: video documentary có nhiều shot cắt → chọn 1 shot liên tục, không gộp 2 shot.
- **Nhân vật bị vật che**: mocap detector drop keypoint khi che → jitter. Chọn đoạn không che.
- **FPS mismatch**: clip 24fps → mocap 30fps = speed off. Giữ nguyên FPS source.
- **Nền động** (đám đông, lá cây bay): detector lẫn → jitter. Crop lại hoặc chọn đoạn nền tĩnh.
