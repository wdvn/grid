# DECISIONS — Lịch sử quyết định

## 2026-12-14 — Bỏ code, chuyển G.R.I.D. thành repo docs-only (Route B)

**Yêu cầu (user):**
> "Bỏ mẹ đống code đi, giờ lưu spec / quy trình thôi."
> "Bỏ mẹ grid đi, xài công cụ chuyên nghiệp."

**Quyết định:**
- Xóa toàn bộ code: `src/`, `public/`, `package.json`, `vite.config.js`, `index.html`, `.agents/`, `.oxlintrc.json`.
- G.R.I.D. giờ = **repo tài liệu** lưu quy trình Route B. Không code pipeline.
- Route B = `Video doc → Mocap (DeepMotion/BlenderMocap) → Blender (retarget+IK+physics+cloth) → Godot 4 + Pixel Perfect`.

**Lý do (context):**
- User đã cân nhắc: "sao không xài Blender/Aseprite?" → kết luận G.R.I.D. không win ở feature depth, chỉ win ở gluing.
- Nhưng user chọn "bỏ gluing, xài pro tools" → G.R.I.D. không còn làm pipeline.
- Giá trị còn lại = **chỗ lưu quy trình** để team indie chạy được, không phải tool.

**Không làm nữa:**
- ✗ Pose estimation / mocap / IK / physics trong code G.R.I.D.
- ✗ "Blender web" / "Aseprite web"
- ✗ Blender bridge import JSON (đã bỏ)

**Trạng thái:** Đã xóa code + ghi spec docs-only (commit này).
