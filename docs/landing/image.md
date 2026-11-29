# Image (`image`) — nhóm Basic

Ảnh PNG tĩnh: logo, banner, ảnh trang trí (vd Podium). Mặc định 300×300. Ảnh lưu base64 thẳng trong
`landing_config` (`srcDataUrl`), giống cách trang Prizes lưu `display_image`.

## Properties Panel (`ImagePanel.tsx`)

**Basic options**

| Field | Prop | Mặc định | Ghi chú |
|---|---|---|---|
| Source | `srcDataUrl`, `fileName` | trống | Khung bấm được, hiện tên file đã chọn (cùng kiểu với Video, xem `video.md`) — bấm để Choose/Replace. Chỉ nhận `image/png` (giữ nền trong suốt). Chưa có ảnh → khung hiện "No image" |
| Border radius | `borderRadius` | 0 | px |

Không còn **Remove image** riêng — muốn bỏ hẳn ảnh thì xoá cả component (cùng nguyên tắc với Video).

Không còn field **Fit** — khung Width/Height LUÔN khoá đúng tỉ lệ ảnh gốc (resize kéo góc trên canvas
lẫn gõ tay số Width đều tự suy Height theo tỉ lệ, xem `LandingCanvas.tsx`'s effect tự sửa width/height),
không cho kéo méo/crop sai tỉ lệ nữa — luôn vẽ `object-fit: contain`.

**Interactions with Draw** — `DrawCycleFields` với đủ 4 Appearance **Appear/Disappear/Dim/Blur**
(Dim/Blur có thêm **Amount**: Dim % mặc định 80, Blur px mặc định 16). Tắt (mặc định) = ảnh tĩnh luôn
hiện. Model đầy đủ: [presentation.md mục 4](./presentation.md#4-interactions-with-draw--model-idledrawredraw).

## Hành vi

- Dim/Blur vẽ bằng CSS `filter: brightness(1 − dim%) blur(px)` thẳng lên `<img>` (chuyển mượt 500ms) —
  KHÔNG dùng lớp phủ đen như Background, vì PNG trong suốt sẽ bị tô đen thành 1 khung chữ nhật.
  `brightness(1 − dim%)` cho đúng màu của lớp phủ đen opacity dim% trên phần ảnh đặc.
- Builder canvas luôn hiện ảnh "sạch" (appear) để còn chọn/kéo.
- Resize (4 tay cầm góc) luôn khoá đúng tỉ lệ ảnh gốc (`naturalWidth/naturalHeight` của `srcDataUrl`)
  — không kéo méo/crop sai tỉ lệ được, không có cách tắt. Xem [builder.md mục 3](./builder.md#3-canvas-landingcanvastsx).
- Dùng khi 1 ảnh PNG cần tự ẩn/hiện/tối đi theo quy trình quay mà không cần tạo loại component riêng —
  vd Podium tách khỏi Background để không bị dim theo nền: Idle = Appear, Draw = Disappear, Redraw =
  Disappear (tự hiện lại bằng Effect của Draw).
- Khác **Prize**: Image không gắn giải nào, không click chọn được.

## File liên quan

`src/lib/landing/types.ts` (`ImageProps`), `views/ImageView.tsx`, `panels/ImagePanel.tsx`,
`panels/DrawCycleFields.tsx`.
