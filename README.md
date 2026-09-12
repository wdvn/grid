# G.R.I.D. — Graphics Rendering for Independent Developers

[![License: BSD 3-Clause](https://img.shields.io/badge/License-BSD_3--Clause-blue.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg?logo=react)](https://react.dev)
[![Vite 8](https://img.shields.io/badge/Vite-8-646cff.svg?logo=vite)](https://vite.dev)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-black.svg?logo=three.js)](https://threejs.org)

**G.R.I.D.** (**G**raphics **R**endering for **I**ndependent **D**evelopers) is a professional, high-performance web-based game studio IDE for 2D/2.5D indie game developers. It features a unified 3-module workflow: asset creation with layers & skeleton rigs, animation state machines, and a real-time 3D sandbox.

---

## 🏛️ 3-Module Studio Architecture

```mermaid
graph TD
    A[Module 1: Creator<br/>Pixel Art, Multi-Layer & Skeleton Rig] -->|Bake & Send Strips| B[Module 2: Animator<br/>Multi-Sheet Slicing, Godot Timeline, Mecanim State Machine]
    B -->|State Machine & 2D Sprites| C[Module 3: Scene<br/>Three.js 3D Sandbox, 2.5D Billboard Locomotion]
    C -->|Feedback & Fine-tuning| B
```

---

## ✨ Studio Modules & Feature Guide

### 🎨 Module 1: Creator (Pixel Art Studio, Layer System & 2D/3D Skeleton Rig)

Công cụ tạo sinh tài nguyên đồ họa pixel art chuyên sâu với đầy đủ tính năng của các phần mềm đồ họa chuyên nghiệp (Aseprite, Blender, Spine2D):

#### 1. Pixel Canvas Editor & Viewport
- **Công cụ cọ vẽ chuẩn studio**: `Pencil` (P), `Eraser` (E), `Paint Bucket` (G), `Eyedropper` (I), `Marquee Selection` (M), `Hand/Pan` (H hoặc giữ phím `Space`).
- **Vùng chọn & Biến đổi (Selection & Transform)**:
  - **Marquee Rectangular Tool (`M`)**: Kéo thả để tạo vùng chọn viền động kiến bò (marching ants). Khi có vùng chọn, các công cụ cọ vẽ và thùng sơn chỉ tác động bên trong vùng giới hạn.
  - **Di chuyển mảng pixel (Floating Selection)**: Kéo rê bên trong khung vùng chọn để nhấc nổi và di chuyển mảng pixel tự do trên canvas. Nhấp ra ngoài hoặc phím `Esc` để ghim (commit) pixel xuống layer.
  - **Lật ngang / Lật dọc (Flip Horizontal / Vertical — `Shift + H` / `Shift + V`)**: Lật đối xứng mảng pixel trong vùng chọn (hoặc toàn bộ cel nếu không chọn vùng) ngay lập tức.
  - **Xóa mảng pixel chọn (`Delete` / `Backspace`)**: Xóa nhanh vùng pixel được khoanh vùng mà không ảnh hưởng phần còn lại của frame.
  - **Bỏ chọn (`Escape` hoặc `Ctrl + D`)**: Hủy vùng chọn an toàn.
- **Kích thước nét cọ**: `1px`, `2px`, `3px`, `4px`, `6px`.
- **Đối xứng gương (Mirror Symmetry)**: Vẽ phản chiếu qua trục X chỉ với 1 phím tắt (`X`).
- **Pixel Grid thông minh**: Lưới pixel sắc nét bật/tắt tùy ý (`#`), tự động kích hoạt khi phóng to $\ge 400\%$.
- **Integer Zoom & Smooth Pan**: Thu phóng từ $100\% \to 6400\%$ neo theo vị trí con trỏ chuột, nút `Fit` vừa vặn màn hình.
- **Lịch sử Undo/Redo**: Lưu lịch sử 25 bước thao tác (`Ctrl + Z` / `Ctrl + Y`).

#### 2. Hệ thống Layer Đa Tầng & Cơ Chế Hoạt Họa Chuẩn Aseprite
- **Kiến trúc Layer & Cel đồng bộ**: Hệ thống quản lý layer liên tục xuyên suốt các frame trên timeline hoạt ảnh; mỗi frame tại một layer tương ứng với một **Cel** độc lập. Thêm, nhân bản, đổi thứ tự hay xóa layer sẽ tự động đồng bộ trên toàn bộ animation.
- **Khóa Kênh Trong Suốt (Alpha Lock / Preserve Transparency — `α`)**:
  - Khi bật `α`, bút vẽ và thùng sơn chỉ phủ màu lên **những pixel đã tồn tại**, bảo toàn 100% các vùng trong suốt.
  - Công cụ tẩy (`Eraser`) tự động được vô hiệu hóa khi Alpha Lock bật nhằm chống làm thủng hoặc biến dạng ranh giới sprite.
- **Mặt Nạ Cắt Lồng (Clipping Mask — `↳`)**:
  - Đánh dấu layer với thuộc tính `↳` sẽ tự động cắt lồng (clip) toàn bộ nội dung pixel của layer đó nằm gọn bên trong hình bóng (silhouette) của layer ngay bên dưới.
  - Cực kỳ hữu dụng để vẽ bóng đổ (shading), ánh sáng phản xạ (highlights), vết nứt hoặc hoa văn áo giáp mà không bao giờ bị lem ra ngoài viền.
- **Hệ Thống Chế Độ Hòa Trộn (Blend Modes)**:
  - Tích hợp 8 chế độ hòa trộn màu sắc chuyên nghiệp chuẩn Aseprite/Photoshop cho từng layer:
    - `Normal`: Hòa trộn màu tiêu chuẩn.
    - `Multiply`: Làm đậm và ngả tối, tối ưu cho đổ bóng (shadows).
    - `Screen`: Làm sáng bừng, thích hợp cho hào quang và phép thuật (glow).
    - `Overlay`: Tăng độ tương phản rực rỡ.
    - `Darken` & `Lighten`: Giữ lại các sắc độ tối nhất hoặc sáng nhất.
    - `Color Dodge`: Tạo điểm nhấn ánh sáng chói lóa.
    - `Difference`: Đảo màu và tạo hiệu ứng tương phản nghệ thuật.
- **Xóa Nhanh Cel Hiện Tại (Clear Cel — `Shift + Delete`)**:
  - Xóa sạch pixel của layer đang chọn trên đúng frame đang mở, bảo toàn sự tồn tại của layer trên tất cả các frame khác của animation.
- **Kỹ Thuật Xem Bóng Mờ Hoạt Ảnh (Onion Skinning — Phím `O`)**:
  - Kích hoạt chế độ `🧅 Onion Skin` để xem bóng ma chuyển động:
    - Frame liền trước ($t - 1$) hiển thị dạng bóng ma phủ sắc đỏ (`#f43f5e`) ở độ mờ 35%.
    - Frame liền sau ($t + 1$) hiển thị dạng bóng ma phủ sắc xanh (`#38bdf8`) ở độ mờ 35%.
  - Giúp căn chỉnh chuyển động giữa các frame (in-betweening) chuẩn xác, mượt mà.
- **Thao Tác Quản Lý Layer Khác**:
  - `+ Add`: Thêm layer trong suốt mới vào stack.
  - `Copy`: Nhân bản layer cùng toàn bộ pixel cel.
  - `Merge Down`: Gộp layer đang chọn xuống layer bên dưới.
  - `Reorder (▲ / ▼)`: Di chuyển thứ tự lớp trên/dưới.
  - `Delete`: Xóa layer khỏi toàn bộ dự án.
  - `Rename`: Double-click vào tên layer để đổi tên nhanh.
  - `Eye` / `Lock`: Ẩn/hiện và khóa layer chống vẽ nhầm.
  - `Opacity Slider`: Tinh chỉnh độ trong suốt từ $0\% \to 100\%$.

#### 3. Hệ thống Skeleton Rig 2D/3D (Zig WASM Core ~16.5KB & Euclidean Live Skinning)
- **Kiến trúc Zig WebAssembly Core siêu nhẹ (~16.5KB raw, 8.2KB brotli)**:
  - Lõi tính toán biến dạng xương và skinning hoàn toàn viết bằng ngôn ngữ **Zig 0.16** biên dịch sang target `wasm32-freestanding` (ReleaseSmall), loại bỏ hoàn toàn độ trễ garbage collection và vòng lặp JavaScript trên từng pixel.
  - **Tải lười không phình bundle (Zero Initial Bundle Bloat)**: WASM binary (`/rig2d.wasm`) và loader chỉ được nạp động khi người dùng kích hoạt Rig Mode (nhấn phím `B` / `R` hoặc bấm tab Rig). Chế độ vẽ Draw Mode ban đầu giữ nguyên dung lượng tải trang tức thì.
  - Xuất 22 hàm WebAssembly tối ưu hóa: `bone_reset_all`, `bone_add`, `bone_set_parent`, `bone_set_transform`, `update`, `bone_get_world_matrix`, `bone_remove`, `weight_assign_auto`, `weight_paint_set`, `skinning_evaluate`, `layer_split_by_bone`, `auto_bind_layer_to_bone`, `ik_add_fabrik`, `limit_rotation_add`, `bendy_set`, `keyframe_insert`, `keyframe_remove`, `anim_evaluate`, `interpolation_set`, `bake_pose_to_frame`, `render_to_rgba_buffer`, `export_json`.
- **Cấu trúc xương phân cấp (Parent-Child FK & FABRIK Inverse Kinematics)**:
  - Cho phép pose nhân vật theo các khớp nối (ví dụ: `Root` $\to$ `Torso` $\to$ `Head`; `Torso` $\to$ `Arm` $\to$ `Weapon`; `Root` $\to$ `Legs`; hoặc chuỗi đốt sống `Head` $\to$ `Neck` $\to$ `Mid Body` $\to$ `Lower Body` $\to$ `Tail`). Khi xoay xương cha, các xương con và layer liên kết tự động xoay và tịnh tiến theo.
  - Tích hợp giải thuật giải ngược động học **FABRIK IK** (`ik_add_fabrik`) kéo đầu ngón tay/chân chạm mục tiêu với tốc độ tức thời.
- **On-Canvas Skeleton Gizmo**:
  - Khung xương hiển thị trực quan dạng hình thoi 3D octahedral ngay trên Canvas.
  - Kéo trực tiếp đầu xương (`Tip Handle`) trên màn hình để xoay góc linh hoạt.
  - Kéo gốc khớp (`Joint Ball`) để di chuyển tâm xoay hoặc dời vị trí nhân vật.
- **Cơ chế Biến Dạng Mượt Cho Sprite Đơn Layer (Live Pixel Skinning)**:
  - Hỗ trợ biến dạng trực tiếp các sprite sheet thông thường (chỉ gồm 1 layer, như asset demo `Dragon Worm` 280×280px).
  - Thuật toán khoảng cách Euclidean phân đoạn (`distToSegment`) tính trực tiếp trong WASM bộ nhớ phẳng, uốn cong cơ thể nhân vật theo thời gian thực mà không làm nhòe pixel art (`imageSmoothingEnabled = false`, `image-rendering: pixelated`).
- **Công Cụ Tách Layer Tự Động (`✂️ Split to Layers`)**:
  - Đối với sprite 1 layer, nhấn nút `✂️ Split to Layers` để hệ thống tự động bóc tách các mảng pixel tương ứng với từng đốt xương thành các Layer riêng biệt và tự động gán (`bindLayerId`), chuyển đổi ngay sang quy trình Cutout Animation chuyên nghiệp.
- **Gán Layer theo Xương (Bone-to-Layer Binding)**:
  - Từng đốt xương có thể liên kết với một Layer cụ thể (ví dụ: xương `Head` gắn với layer `Head`, xương `Arm (Right / Weapon)` gắn với layer `Arms & Weapon`).
  - Nút **`Auto-Bind`**: Tự động so khớp tên layer và tên xương chỉ bằng 1 click.
- **Bộ xương mẫu (Built-in Presets)**:
  - **🐉 Dragon / Worm**: Khung xương 7 đốt dạng chuỗi đốt sống dọc dành cho rồng, sâu bọ, rắn và quái vật dài (`Head`, `Neck & Upper Body`, `Mid Body`, `Lower Body`, `Tail`, `Left Antenna / Horn`, `Right Antenna / Horn`). Tự động phát hiện khi import asset có tên rồng/sâu/snake.
  - **🧍 Humanoid Biped**: Khung xương người 2 chân đầy đủ (Root, Torso, Head, 2 Tay, 2 Chân).
  - **🐕 Quadruped**: Khung xương thú 4 chân (Thân, Cổ/Đầu, 4 Chân, Đuôi).
  - **🔗 Chain / Limb**: Chuỗi 3 đốt khớp mềm dẻo cho xúc tu, đuôi, tóc hoặc vũ khí.

#### 4. ⚡ Tạo Frame Mới từ Frame Có Sẵn (`Bake Pose as New Frame`)
- **Quy trình tạo animation cực nhanh**:
  1. Chọn frame gốc trên Timeline filmstrip (hoặc nạp asset demo `Dragon Worm`).
  2. Bật chế độ `Pose & Rig Mode` (nhấn `B` hoặc `R` hoặc chuyển sang tab `Rig` bên phải).
  3. Chọn đốt xương (ví dụ: `Mid Body` hoặc `Neck`) và điều chỉnh thanh trượt **Rotation** hoặc kéo trực tiếp đầu xương trên Canvas để uốn cong thân rồng.
  4. Nhấn **`⚡ Bake Pose as New Frame`** (hoặc nhấn phím `Enter`): Hệ thống tự động nướng vĩnh viễn hình dạng uốn cong vào một frame mới trên Timeline thông qua hàm `bake_pose_to_frame` của Zig WASM, đồng thời tự động reset các góc xương về $0^\circ$ ở frame mới để bạn sẵn sàng tạo tiếp cử động cho frame tiếp theo!
  5. Xem trước hoạt ảnh chuyển động ngay lập tức ở trình phát Timeline thanh đáy (Bottom Dock Player).

#### 5. ✨ Magic Auto-Rig from Sketch & Thư Viện Chuyển Động (Meta Animated Drawings Pipeline)
Tính năng tạo xương tự động từ bản vẽ phác thảo / sprite pixel art lấy cảm hứng từ kiến trúc Meta Animated Drawings nhưng tối ưu cực nhẹ cho web di động (<10MB tổng runtime):
- **Quy trình 3 bước trực quan (Fix UI Modal)**:
  1. **Nạp & Tự Động Định Vùng (Step 1: Sprite & Bounding Box)**:
     - Chọn sprite hiện có trên canvas hoặc tải file vẽ phác thảo lên (PNG, JPG, SVG).
     - Thuật toán quét kênh alpha (cho pixel art) hoặc độ chênh lệch nền tương phản (cho tranh vẽ giấy) tự động khoanh vùng hộp giới hạn nhân vật.
  2. **Hiệu Chỉnh 17 Khớp Nối Trực Quan (Step 2: Interactive 17-Joint Fix UI)**:
     - Tự động ước lượng 17 điểm khớp nhân vật chuẩn COCO: Đỉnh đầu, 2 Mắt, 2 Tai, 2 Vai, 2 Khuỷu tay, 2 Cổ tay, 2 Hông, 2 Đầu gối, 2 Cổ chân.
     - Cho phép **kéo thả trực tiếp từng viên bi khớp nối trên canvas** để căn chỉnh hoàn hảo vào khuỷu tay, đầu gối, khớp háng của nhân vật. Khung xương liên kết hiển thị thời gian thực theo chuẩn màu ngữ nghĩa.
  3. **Xem Hoạt Ảnh 60 FPS & Nướng Chuyển Động (Step 3: Motion Preview & Bake)**:
     - Thư viện chuyển động phong phú chia theo 4 nhóm chủ đề:
       - 💃 **Dance**: Wave Dance (uốn sóng), HipHop Bounce (nhún nhảy nhịp nhàng).
       - 🚶 **Walk**: Casual Walk (bước đi tự nhiên), Sprint Run (chạy nước rút vung tay chân).
       - 🦘 **Jump**: High Jump (nhún gối $\to$ bật nhảy $\to$ tiếp đất).
       - 🤪 **Funny**: Flail Panic (quơ tay hoảng loạn, lắc đầu).
     - Trình diễn chuyển động uốn cong trực tiếp bằng lõi Zig WASM đạt **solid 60 FPS**.
     - Nút **`Apply Skeleton to Rig`**: Ghim bộ xương vừa hiệu chỉnh vào nhân vật trên Creator để tiếp tục tùy biến thủ công.
     - Nút **`Bake Motion to Timeline`**: Tự động sinh chuỗi 4–8 frame cử động nướng sẵn vào Timeline filmstrip của Creator!

#### 6. ✂️ Import & Slice Sprite Sheet (Cắt Lưới Tự Động & Kéo Chọn 1 Frame Tùy Chỉnh)
Hộp thoại Import Sprite Sheet đa năng hỗ trợ nạp tài nguyên từ file ngoài hoặc thư viện asset mẫu:
- **Chế độ 1: Cắt Lưới Đa Frame (Grid Slicing)**:
  - Tự động nhận diện lưới chia theo Hàng × Cột hoặc Kích thước pixel ô (`cellW × cellH`).
  - Gợi ý kích thước thông minh (Candidates) từ tỷ lệ khung hình (`16×16`, `32×32`, `48×48`, `96×96`, GCD).
  - Tự động bỏ qua các ô trong suốt rỗng (`Skip empty transparent cells`).
  - Cho phép nhấp chọn trực tiếp bất kỳ ô nào trên canvas để xem thông số và nút thao tác nhanh `⚡ Import Frame Này`.
- **Chế độ 2: Kéo Chọn 1 Frame Duy Nhất (Single Frame Drag & Crop)**:
  - **Kéo thả chuột tự do trên Canvas**: Giữ chuột trái và kéo rê chuột trực tiếp trên ảnh sprite sheet để khoanh vùng trích xuất đúng 1 frame mong muốn.
  - **Lớp phủ làm mờ tiêu điểm (Dimmed Overlay)**: Tự động làm tối các vùng ảnh xung quanh, làm nổi bật khung chọn với viền neon Cyan `#06b6d4`, 4 tay nắm góc chữ L và nhãn kích thước pixel thời gian thực (`W × H px`).
  - **Thumbnail xem trước trực tiếp (Live Cropped Preview)**: Hiển thị ngay lập tức sprite đã cắt trên nền caro trong suốt kèm tọa độ `X, Y, W, H`.
  - **Nút `🎯 Auto-Crop (Bám Viền Pixel)`**: Thuật toán quét kênh alpha tự động thu nhỏ khung chọn bám khít từng pixel của nhân vật, loại bỏ hoàn toàn các khoảng trắng/trong suốt thừa.
  - **Tọa độ thủ công & Phím tắt kích thước**: Nhập trực tiếp tọa độ `X, Y, W, H` hoặc chọn nhanh các kích thước chuẩn (`16×16`, `24×24`, `32×32`, `48×48`, `64×64`, `96×96`).
  - **Tùy chọn đích đến linh hoạt (Destination Target)**:
    - `📌 Thêm vào Timeline (+1 Frame)`: Ghép nối frame vừa cắt vào cuối animation timeline hiện có mà không làm mất các frame cũ.
    - `🆕 Tạo Project Mới`: Đặt frame vừa chọn làm frame chính và tự động điều chỉnh độ phân giải canvas theo frame.
  - **Kích thước khung Canvas**: Giữ kích thước gốc của frame đã crop hoặc căn giữa tự động vào độ phân giải Studio hiện tại.

#### 7. Bảng So Sánh Hiệu Năng Skinning (Performance Benchmark)
| Chỉ Số / Môi Trường | JavaScript Skinning (Trước) | Zig WASM Core (Hiện Tại) | Cải Thiện |
| :--- | :--- | :--- | :--- |
| **Kích thước Module** | ~35 KB (JS) | **16.5 KB raw / 8.2 KB brotli** | **Giảm 53% dung lượng** |
| **Tác động Bundle ban đầu** | Tải tĩnh trong main bundle | **0 KB (Lazy loaded khi nhấn B/R)** | **Không tăng bundle ban đầu** |
| **Thời gian biến dạng (96×96)** | ~18.2 ms / frame | **~0.03 ms / frame** (Node) / **~1.2 ms** (Mobile) | **Nhanh gấp >15× lần** |
| **Tốc độ khung hình (iPhone 12)** | ~30–42 FPS (giật lag khi kéo) | **Solid 60 FPS mượt mà** | **Mượt mà hoàn hảo** |
| **Độ sắc nét Pixel Art** | Có nguy cơ nhòe / hở mạch | **Không nhòe, Nearest-Neighbor 100%** | **Chuẩn xác từng pixel** |

#### 8. Bộ Lọc Đồ Họa & Preset Sinh Tự Động
- **Color Palettes**: Bảng màu kinh điển PICO-8, Game Boy, NES, Commodore 64, Cyberpunk Neon, Endesga 32,...
- **Dithering Engine**: Không dither, Floyd-Steinberg, Bayer 4×4, Bayer 8×8.
- **Pixel Outline**: Tạo viền pixel tự động (Đen, Trắng, Vàng, Cyan, Đỏ).
- **Procedural Presets**:
  - `🧑‍🚀 Cosmo Colonist`: Nhân vật phi hành gia sinh tồn mô-đun chuẩn phong cách Cutout Puppet độ phân giải $96\times96\text{px}$:
    - **Cấu trúc 5 Layer chuyên biệt**:
      1. `Backpack & Life Support`: Bình dưỡng khí sinh tồn gắn sau lưng kèm đồng hồ đo áp suất, van điều áp, bóng tóc sau gáy và bóng tiếp xúc mặt đất.
      2. `Legs & Boots`: Quần jumpsuit dày dặn kèm đệm đầu gối và ủng từ tính bảo hộ chống va đập bọc mũi màu cam cảnh báo an toàn.
      3. `Torso & Jumpsuit`: Thân áo liền quần cyan chịu lực, cổ đệm trắng gắn vi mạch giám sát sinh hiệu với đèn LED trạng thái (xanh lá an toàn / đỏ nhấp nháy khi nguy cấp), thắt lưng công cụ đa năng kèm khóa kim loại vàng.
      4. `Head & Face`: Khuôn mặt phong cách chibi má hồng biểu cảm, mái tóc màu hạt dẻ bồng bềnh và hệ thống mắt/miệng động biến đổi theo trạng thái (thư thái, cười tươi, nheo mắt tập trung, hoảng loạn há miệng kêu cứu).
      5. `Arms & Mining Tool`: Cánh tay áo bảo hộ kèm găng tay trắng thao tác cuốc laser khai thác địa chất phát tia plasma cyan rực rỡ và các hạt tia lửa sinh động.
    - **4 Cử động Hoạt ảnh Tích hợp sẵn (Animation Actions)**:
      - `Frame 0 (Idle_Breathe)`: Hơi thở thư thái, nhịp ngực bồng bềnh, cầm cuốc nghỉ ngơi tự nhiên.
      - `Frame 1 (Trot_Walk)`: Bước chạy lon ton, hai chân so le nhịp nhàng, cuốc vung theo quán tính chuyển động.
      - `Frame 2 (Work_Dig)`: Thế đứng choãi chân bám trụ vững chãi, hai tay vung cuốc đập mạnh xuống mặt đất, phát ra tia plasma và tia lửa va chạm kèm giọt mồ hôi nỗ lực.
      - `Frame 3 (Stress_Gasp)`: Tình huống sinh tồn khẩn cấp kiểu hoạt hình hài hước—hai tay vung loạn xạ trên đầu, mắt trợn tròn, miệng há to hít dưỡng khí, giọt mồ hôi hoảng sợ bay tứ phía.
    - **Tự động gán xương (Auto-Bind Skeleton Rig)**: Tự động gắn kết 100% các layer với khung xương Biped (`Head`, `Torso`, `Arm (Right)`, `Arm (Left)`, `Leg (Left)`, `Leg (Right)`, `Root`) qua lõi Zig WASM, sẵn sàng nướng pose mới (`Bake Pose`) hoặc chuyển tiếp sang Animator và Scene 3D Billboard.
  - `Knight HD`: Nhân vật hiệp sĩ 5 layer phân tách sẵn (`Cape & Shadow`, `Legs`, `Torso`, `Head`, `Arms & Weapon`) gắn sẵn khung xương Biped.
  - `Emerald Slime`: Slime nảy chuyển động nhịp nhàng.
  - `Gold Coin`: Đồng xu vàng xoay 3D.
  - `Ethereal Ghost`: Bóng ma bay lơ lửng.

---

### 🎬 Module 2: Animator (Multi-Sheet Slicing, Timeline & Mecanim State Machine)

Module chuyên sâu về hoạt ảnh 2D và máy trạng thái hoạt họa chuẩn studio:

#### 1. Canvas Workspace & Multi-Sheet Slicing
- **Quản lý đa sheet đồng thời**: Làm việc với nhiều sprite sheet cùng lúc trong một dự án (Idle, Run, Attack, Hurt).
- **Cắt khung linh hoạt**:
  - Kéo thả tự do bằng chuột với độ chính xác từng pixel.
  - Cắt lưới tự động theo Hàng × Cột hoặc Kích thước ô (Grid Slicer).
  - Tự động nhận diện ranh giới sprite bằng thuật toán kênh Alpha (Auto-Detect).
  - Nhân bản frame nhanh bằng phím tắt `Ctrl + D`.
- **Anchor Pad 3x3**: Thiết lập điểm tựa pivot chân thực (`Bottom-Center`, `Center`, `Top-Left`,...).

#### 2. Godot 4 SpriteFrames Timeline Dock
- **Cột trái (Animations List)**: Quản lý danh sách clips, điều chỉnh tốc độ FPS, vòng lặp Loop, tự động nhóm 4 hướng di chuyển (`run_down`, `run_up`, `run_left`, `run_right`).
- **Cột phải (Frames Track)**: Danh sách thẻ frame có thumbnail, chỉ số index, thời lượng duration multiplier, đổi thứ tự kéo thả.
- **Dock Player**: Trình phát hoạt ảnh trực tiếp ở thanh đáy với phím Play/Pause và FPS mượt mà.

#### 3. Unity Mecanim Visual Node Graph
- **Đồ thị trạng thái trực quan**: Kéo thả các node `Entry`, `AnyState`, `Idle`, `Run`, `Attack` trên lưới canvas vô cực.
- **Transition & Parameters**: Tạo mũi tên chuyển tiếp giữa các trạng thái với các điều kiện logic (`speed > 0.1`, `isAttacking == true`, `moveX`, `moveY`).
- **Live State Pulse**: Viền phát sáng nhịp nhàng và thanh tiến trình phản ánh trạng thái hoạt động thực thời khi nhân vật di chuyển.

#### 4. Playable Character Preview 60 FPS
- **Arena điều khiển nhân vật**: Thử nghiệm chuyển động ngay trong studio bằng phím `WASD` / Mũi tên và phím `Space` (hành động).
- **Locomotion 4 hướng**: Tự động chuyển đổi hướng nhìn và tư thế chạy theo vận tốc thực tế của người chơi.

#### 5. Khứ Hồi Chỉnh Sửa Frame với Creator (Round-Trip Workflow)
- **Chỉnh sửa frame trực tiếp từ Animator**:
  - Rê chuột vào bất kỳ thẻ FrameCard nào trên Timeline để hiển thị nút thao tác nhanh `Edit in Creator` (biểu tượng cây bút), hoặc nhấn `Edit Frame in Creator` trong tab Inspector.
  - Studio tự động chuyển sang Creator Module với kích thước và nội dung pixel chính xác của frame đó.
- **Ghi đè ngược lại Sprite Sheet (Commit to Sheet)**:
  - Thanh tiêu đề Creator hiển thị banner thông báo frame đang sửa kèm nút `Lưu vào Sheet` (màu xanh lục emerald).
  - Khi nhấn `Lưu vào Sheet`, toàn bộ pixel sửa đổi sẽ được chắp vá (patch) chính xác vào đúng tọa độ của sprite sheet gốc, tự động cập nhật preview hoạt họa và mượt mà quay trở lại Animator Module!
  - Nút `Hủy` cho phép thoát chế độ sửa frame an toàn bất cứ lúc nào.

---

---

### 💾 Quản Lý Dự Án Hợp Nhất & Tự Động Phục Hồi (Unified Project File & Auto-Save)

- **File Dự Án Hợp Nhất G.R.I.D. (`.grid` / `.grid.json`)**:
  - Lưu trữ và phục hồi toàn diện mọi khía cạnh của studio trong một file duy nhất:
    - **Creator**: Toàn bộ các layer, frame, cấu trúc xương rig, tư thế pose, kích thước canvas, và bảng màu (tất cả cel layer canvas được chuyển đổi tự động sang PNG nhúng Base64).
    - **Animator**: Toàn bộ các sprite sheet (ảnh nhúng Base64 nguyên gốc), danh sách frame đã cắt, clips hoạt họa Godot SpriteFrames và đồ thị trạng thái Mecanim.
    - **Scene 3D**: Cấu hình môi trường 3D sandbox.
  - Các nút `Open .grid` và `Save .grid` luôn sẵn sàng ngay trên thanh Header studio (`Ctrl + S` / `Ctrl + O`).
- **Bảo Toàn Trạng Thái Tuyệt Đối Khi Chuyển Tab (Persistent Module DOM)**:
  - Chuyển đổi qua lại tức thì giữa **Creator (Phím 1)**, **Animator (Phím 2)** và **Scene 3D (Phím 3)** mà không bao giờ bị unmount hoặc reset mất tiến độ vẽ, lớp layer, lịch sử Undo hay cấu trúc xương.
- **Kéo Thả File Toàn Cục Thông Minh (Global Drag & Drop)**:
  - Kéo thả bất kỳ file nào từ máy tính vào cửa sổ trình duyệt để tự động nhận diện và định tuyến:
    - File `.grid` hoặc `.grid.json`: Mở và nạp tức thì toàn bộ dự án 3 module.
    - File `.json` Atlas: Mở hộp thoại `Import Atlas` (TexturePacker, Phaser, Aseprite).
    - File ảnh (`.png`, `.jpg`, `.webp`): Nếu đang ở Creator, mở hộp thoại `Import Sheet` để cắt frame; nếu đang ở Animator, thêm ngay vào danh sách Sheet tabs.
- **Hệ Thống Tự Động Lưu Trữ (IndexedDB Auto-Save)**:
  - Cơ chế tự động lưu ngầm (Debounced Auto-Save 2.5s) vào IndexedDB / LocalStorage mỗi khi có thay đổi trên cả Creator lẫn Animator.
  - Chấm tròn trạng thái trên Header hiển thị trực quan: Đang lưu (vàng) / Đã lưu an toàn (xanh lục).
- **Phục Hồi Sự Cố Thông Minh (Crash Recovery)**:
  - Khi mở lại studio sau khi đóng tab hoặc gặp sự cố bất ngờ, banner phục hồi sẽ tự động xuất hiện: `Khôi phục phiên làm việc trước?` kèm thời gian lưu gần nhất.
  - Nhấn `Khôi phục` để lập tức lấy lại toàn bộ tiến độ làm việc của cả 3 Module.

---

### 🌐 Module 3: Scene (3D WebGL Sandbox & Billboard Locomotion)

Đưa hoạt ảnh pixel 2D vào không gian 3D tương tác theo phong cách **HD-2D / 2.5D**:

- **Đồ họa Three.js / WebGL**: Môi trường không gian 3D với hệ thống camera điều khiển (Orbit / Follow Cam), ánh sáng đổ bóng chân thực (Directional + Ambient Light) và mặt đất (Terrain Grid).
- **Billboard 2.5D Sprite**: Nhân vật 2D tự động hướng về phía camera hoặc cố định theo góc nhìn isometric.
- **Đồng bộ State Machine**: Nhân vật trong không gian 3D di chuyển (`W`, `A`, `S`, `D`, `Space`) và kích hoạt chuyển động hoạt ảnh trực tiếp từ State Machine của Animator Module!

---

## 📦 Xuất & Nhập Tài Nguyên (Import & Export)

- **Gửi trực tiếp Creator sang Animator**: Nhấn nút `Send to Animator` ở Creator Module để tự động chuyển toàn bộ dải frame sang Animator cắt sheet và thiết lập timeline.
- **Đồng bộ kích thước Canvas khi Import Frame**: Khi chọn `+1 Timeline` để thêm frame mới vào dự án, khung hình tự động căn giữa chuẩn xác theo kích thước studio hiện tại, chống lệch tọa độ và vỡ bố cục pixel editor.
- **Import Sheet Atlas**: Hỗ trợ metadata từ **TexturePacker** (Hash & Array), **Phaser 3**, **Aseprite** (kèm `frameTags`), **Unity Sprite Atlas**.
- **Export Engine Data**:
  - **Unity Mecanim**: Xuất file `.controller` tương thích Unity Animator Controller 2D BlendTree.
  - **Godot 4.x**: Xuất file `.tres` tương thích Godot `AnimationNodeStateMachine`.
  - **Atlas JSON & PNG**: Xuất ảnh sprite sheet PNG và file JSON tọa độ cho Phaser, PixiJS, Pygame, Raylib.
  - **ZIP Archive**: Tải về toàn bộ từng frame ảnh đơn lẻ đóng gói dạng ZIP.

---

## 🚀 Hướng Dẫn Cài Đặt & Khởi Chạy

### Yêu cầu môi trường
- **Node.js**: Phiên bản 18 trở lên.
- **npm** (hoặc `pnpm` / `yarn`).

### Cài đặt và chạy Local Dev Server

```bash
# Clone source code
git clone git@github.com:wdvn/grid.git
cd grid

# Cài đặt các thư viện phụ thuộc
npm install

# Khởi động server phát triển
npm run dev
```

Mở trình duyệt truy cập: [http://localhost:5173](http://localhost:5173)

### Kiểm tra cú pháp và Build Production

```bash
# Kiểm tra linter
npm run lint

# Đóng gói sản phẩm production
npm run build

# Chạy thử bản production
npm run preview
```

---

## ⌨️ Bảng Phím Tắt Tiện Dụng (Shortcuts Cheat Sheet)

| Phím tắt | Phạm vi áp dụng | Chức năng |
| :--- | :--- | :--- |
| `Alt + 1` / `F1` | Toàn hệ thống | Chuyển sang Module Creator |
| `Alt + 2` / `F2` | Toàn hệ thống | Chuyển sang Module Animator |
| `Alt + 3` / `F3` | Toàn hệ thống | Chuyển sang Module Scene 3D |
| `Ctrl + S` | Toàn hệ thống | Lưu toàn bộ dự án sang file `.grid.json` |
| `Ctrl + O` | Toàn hệ thống | Mở / nạp file dự án `.grid.json` |
| `P` | Creator | Chọn công cụ Bút vẽ (Pencil) |
| `E` | Creator | Chọn công cụ Cọ tẩy (Eraser) |
| `G` | Creator | Chọn thùng sơn đổ màu (Paint Bucket) |
| `I` | Creator | Chọn ống hút màu (Eyedropper) |
| `M` | Creator | Chọn công cụ Vùng chọn hình chữ nhật (Marquee Selection) |
| `Shift + H` | Creator | Lật ngang vùng chọn hoặc cel (Flip Horizontal) |
| `Shift + V` | Creator | Lật dọc vùng chọn hoặc cel (Flip Vertical) |
| `Escape` | Creator | Bỏ chọn vùng chọn (Deselect) |
| `H` / `Space` | Creator / Animator | Công cụ Hand kéo rê khung nhìn (Pan) |
| `B` / `R` | Creator | Bật / tắt chế độ Pose & Skeleton Rig |
| `X` | Creator | Bật / tắt chế độ vẽ đối xứng gương qua trục X |
| `O` | Creator | Bật / tắt chế độ xem bóng ma hoạt ảnh (Onion Skinning) |
| `#` hoặc `\` | Creator | Bật / tắt lưới Pixel Grid |
| `[` / `]` | Creator | Giảm / tăng kích thước cọ vẽ |
| `1` - `6` | Creator | Chọn nhanh kích thước nét cọ (1p, 2p, 3p, 4p, 6p) |
| `F` / `0` | Creator | Căn vừa khung vẽ vào màn hình (Fit Zoom) |
| `Enter` | Creator (Rig Mode) | Nướng dáng pose thành frame mới (Bake Pose) |
| `Ctrl + Z` | Toàn hệ thống | Hoàn tác (Undo) |
| `Ctrl + Y` / `Ctrl+Shift+Z` | Toàn hệ thống | Làm lại (Redo) |
| `Ctrl + D` | Animator / Creator | Nhân bản frame đang chọn (hoặc bỏ chọn nếu đang có vùng chọn) |
| `Shift + Delete` | Creator | Xóa sạch pixel của cel hiện tại (Clear Active Cel) |
| `Delete` / `Backspace` | Toàn hệ thống | Xóa pixel trong vùng chọn (Creator) hoặc xóa frame / node |
| `WASD` / `Mũi tên` | Animator / Scene | Điều khiển nhân vật di chuyển 4 hướng |
| `Space` | Animator / Scene | Kích hoạt hành động Attack / Action state |

---

## 📄 Bản quyền (License)

Dự án được phát hành theo giấy phép **BSD 3-Clause License** — xem chi tiết tại [LICENSE](LICENSE).

Copyright (c) 2026, **wdvn** <nguyenthanhluynd@gmail.com>.
