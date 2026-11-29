# Changelog

Ghi lại các thay đổi đáng chú ý theo từng bản phát hành. Mục mới nhất ở trên cùng.

## [2.2.0] — 2026-11-29

### Chỉ còn bản cài đặt — bỏ bản Portable, cài bản mới là cập nhật

Chi tiết: `docs/deploy/installer.md`.

- Windows chỉ phát hành `…-Setup.exe` — bỏ `…-win.zip` và thư mục portable giải nén sẵn. Mỗi máy chỉ có
  đúng 1 app: chạy Setup bản mới là **cài đè lên bản cũ** (giữ shortcut, nhắc đóng app nếu đang mở), không
  cài thêm app thứ 2.
- Mọi bản đều lưu dữ liệu ở `%APPDATA%\lucky-draw-app\data\` (macOS: `~/Library/Application Support/
  lucky-draw-app/data/`) — không còn `data\` cạnh exe. Cập nhật/gỡ cài đặt không đụng tới dữ liệu.
- macOS: `…-mac.zip` chỉ chứa `Lucky Draw Studio.app`, kéo vào Applications (bản mới: Replace).
- **Đang dùng bản portable cũ**: mở bản cũ đợi đồng bộ xong, xoá thư mục portable, cài Setup rồi đăng nhập —
  dữ liệu tự tải về từ cloud.

## [2.1.0] — 2026-11-29

Đã merge vào `main` nhưng KHÔNG phát hành (không có GitHub Release) — mọi thay đổi dưới đây phát hành cùng 2.2.0.

### Ràng buộc version app tuyệt đối — bản cũ không mở được, không ghi được lên cloud

Chi tiết: `docs/architecture/cloud-sync.md` mục "Ràng buộc version app".

- Worker prod lưu version mới nhất (`LATEST_APP_VERSION`, sửa trên Cloudflare Dashboard). App thấp hơn →
  màn **This version is out of date** ngay khi mở, trước cả Login, có nút tải bản mới từ GitHub Releases.
- Worker từ chối (HTTP 426) đăng nhập + mọi thao tác ghi từ bản cũ — chặn được cả các bản 2.0.0–2.0.3 đã
  phát ra trước đây (màn Login hiện lời nhắn tải bản mới).
- Máy đang chạy dở lúc nâng version không bị đá ra: vẫn quay số bình thường, chỉ ngừng đồng bộ + hiện thanh
  cảnh báo; cài bản mới rồi đăng nhập lại là tự đẩy tiếp.
- **Phát hành**: tạo GitHub Release TRƯỚC, rồi mới nâng `LATEST_APP_VERSION` (`docs/deploy/release.md`
  bước 6).

### Thanh trạng thái chung dưới thanh tab

Chi tiết: `docs/architecture/cloud-sync.md` mục "Thanh trạng thái".

- Cửa sổ chính có 1 thanh trạng thái ngay dưới thanh tab: 1 dòng, 1 chấm (xám = đang đồng bộ/trung tính,
  xanh = cloud đã nhận xong, đỏ = lỗi), mỗi trạng thái là 1 câu ngắn trọn vẹn.
- Mọi thay đổi ở bất kỳ đâu chỉ báo chung "Changes are syncing to the cloud..." rồi "All changes are synced
  to the cloud." — bỏ khung "Prize updated successfully" riêng trong trang Prizes, khung lỗi import trong
  Participants, dòng thông báo trong Settings → Accounts (đều chuyển lên thanh này).
- Mất mạng ở cửa sổ chính báo trên thanh này thay cho popup (Builder/Data Editor vẫn dùng popup); app quá cũ
  giữa phiên báo đỏ trên thanh này kèm nút Download.

## [2.0.3] — 2026-11-29

### Dashboard — bỏ mục Overview, chỉ còn Draw History

### Landing Builder — tự sửa cột/giải bị xoá, khoá tỉ lệ ảnh/video, làm lại panel Image/Video

Chi tiết: `docs/landing/{builder,image,video,prize}.md`.

- Fix cảnh báo "Column not found" kẹt vĩnh viễn ở Digit Roller cho field nó không hề dùng (ẩn khỏi
  Panel theo template) — giờ chỉ kiểm field "Source" (`winnerDisplayField`) nó thật sự đọc.
- Builder tự sửa cột Participant/giải đã bị xoá về giá trị mặc định hợp lệ trong vòng ~5s sau khi sửa
  dữ liệu ở Participants/Prizes — không cần mở đúng Properties Panel của component bị lỗi như trước.
- Bỏ **Fit** (Cover/Contain/Stretch) ở Image, Video, Prize Image — khung Width/Height giờ LUÔN khoá
  đúng tỉ lệ ảnh/video gốc (kéo góc resize lẫn gõ tay số Width), kể cả landing cũ đã lưu lệch tỉ lệ từ
  trước (tự sửa ngay khi mở lại).
- Làm lại "Source" của Image/Video: gộp tên file + nút Choose/Replace thành 1 khung bấm được, bỏ nút
  Remove riêng (muốn bỏ ảnh/video thì xoá cả component).
- Video: bỏ 2 checkbox Loop/Muted độc lập, thay bằng 1 lựa chọn duy nhất **Autoplay / Autoplay with
  Loop / Trigger with Draw** (radio loại trừ lẫn nhau) + **Volume** (0-100) thay cho Muted. Landing cũ
  tự chuyển đổi khi mở lại.
- Đổi tên panel "Prize Image" thành "Prize".
- Bỏ hẳn dropdown **Effect** (hiệu ứng xuất hiện chung none/fadeIn/slideUp/pulse/bounce) — tàn dư từ
  thiết kế cũ trước khi có "Interactions with Draw"/"Self Interactions", nằm ngoài cả 2 hệ đó.

### Multiple Draw — tự tính độ nghỉ cho đủ thời gian hiện hiệu ứng Trigger with Draw

Chi tiết công thức: `docs/landing/button.md` mục "Công thức nghỉ giữa 2 người trong Multiple Draw".

- Trước đây Multiple Draw chỉ nghỉ đúng `multipleDrawPaceMs` cố định giữa mỗi người — nếu trang có
  component Trigger with Draw (vd Winner Name) đặt `appearDelayMs` dài hơn tổng thời gian đó, hiệu ứng
  bị lượt kế tiếp cắt ngang: lượt đầu còn kịp hiện (được "lợi" thêm thời gian), lượt 2 trở đi chỉ kịp
  hiện chớp nhoáng rồi biến mất ngay — bug người dùng báo lại khi dùng thật.
- `computeDrawCycleRevealDelayMs` (`types.ts`) quét mọi component đang bật Trigger with Draw trên trang,
  tính khoảng cần thiết (`1000ms cố định + delay hiện lớn nhất` trong số đó), `multipleDrawPaceMs` giờ
  là mức SÀN — tổng thời gian nghỉ thực tế luôn ≥ mức cần để lượt vừa hiện có đúng `multipleDrawPaceMs`
  thời gian hiện trọn vẹn trước khi lượt kế bắt đầu ẩn nó, không bao giờ rút ngắn lại.
- Không ảnh hưởng gì nếu trang không có component Trigger with Draw nào, hoặc hiệu ứng đã đủ nhanh so
  với `multipleDrawPaceMs` đang đặt — hành vi giữ nguyên như cũ trong các trường hợp đó.

## [2.0.2] — 2026-11-26

### Cloud Sync — Builder/Data Editor đồng bộ ngay cả khi Present đang mở

- Bấm Save ở Landing Builder/Data Editor giờ tự đồng bộ ngay (debounce thích ứng ~2,5s/~9s như cũ) bất kể
  session đang có cửa sổ Present mở hay không — trước đây phải đóng cửa sổ Builder/Data Editor mới đồng
  bộ nếu Present đang chiếu. Đảo lại 1 phần quyết định giai đoạn 0: vận hành thực tế hay mở nhiều cửa sổ
  cùng lúc để so sánh, cần thấy thay đổi trên cloud ngay sau khi Save.

## [2.0.1] — 2026-11-25

### Fix — màn chào mừng kẹt vĩnh viễn khi login lần đầu có session rời

- `Login.tsx`: `afterLogin()` không tắt `showWelcome` trước khi chuyển sang hộp thoại "Found N sessions"
  (máy có sẵn file `.db` rời ở gốc `data/`) — màn chào mừng render đè vĩnh viễn, hộp thoại import không
  bao giờ hiện ra. Chỉ lộ khi lần đăng nhập/tạo admin đầu tiên của 1 account trùng lúc máy đã có sẵn
  session rời từ trước.

## [2.0.0] — 2026-11-25

### Cloud Sync — tách ảnh/video thành asset riêng, gần realtime hơn

Chi tiết: `docs/architecture/cloud-sync.md` mục "Lộ trình tối ưu" + `electron/cloudAssets.ts`. File
`.db` lưu local KHÔNG đổi gì (không migration, không đổi schema) — chỉ bản chụp gửi lên cloud nhẹ hơn.

- Ảnh/video (bảng `media`, `landing_config`, `prizes.display_image`/`image_path`) tách khỏi file đẩy
  lên cloud, lưu riêng theo nội dung (content-addressed) trên R2 — đo thật 1 session: **giảm 88% dung
  lượng mỗi lần đồng bộ** (~13MB → ~1,5MB). Asset không đổi nội dung thì không upload/kiểm tra lại ở
  lần đồng bộ sau.
- Upload asset lớn (video) **chịu được mạng rớt giữa chừng** — resume đúng phần còn thiếu ở lần đồng bộ
  sau, không upload lại từ đầu.
- **Landing Builder/Data Editor giờ tự đồng bộ trong lúc đang mở** (trước đây chỉ đồng bộ lúc đóng cửa
  sổ) — debounce ngắn (~2,5s) cho sửa text/vị trí, dài hơn (~9s) cho Save có ảnh/video mới. Trừ khi
  session đang có cửa sổ **Present** mở (đang chiếu cho khán giả) — giữ nguyên hành vi cũ (chỉ đồng bộ
  lúc đóng cửa sổ), tránh đưa thao tác sửa dở lên màn hình trước khán giả.
- Bấm **Draw** (trước Confirm) giờ cũng tự đồng bộ (gom lại) — lịch sử pick kịp lên cloud sớm hơn kể cả
  khi app gặp sự cố ngay sau khi pick.

### Cloud Sync — đổi hẳn sang mô hình Account đăng nhập, tự động Push/Pull

Chi tiết: `docs/architecture/cloud-sync.md`. **Thay đổi kiến trúc** (không tương thích ngược với Space
cũ, không có migration tự động — xem mục "Migration từ Space cũ" trong doc).

- Bỏ hẳn Space ẩn danh (Read code/Write token dùng chung) — thay bằng **Account**: mỗi account dữ liệu
  riêng hoàn toàn. Đúng 1 account admin duy nhất được tạo account khác.
- **Settings → Accounts** cho admin: mỗi account hiện số session (còn hiện / đã xoá), dung lượng đang
  chiếm trên cloud, lần đồng bộ gần nhất, lần cuối online; tick chọn 1 account rồi dùng thanh công cụ (**View Session**, **Reset Password**, **Logout**, **Disable** — Logout/Disable hỏi lại "Are you sure?", **Create**); View Session mở bảng mọi session của account
  (trạng thái Active/Deleted, lần đồng bộ, số participant, dung lượng, số bản đang giữ) kèm Restore.
- **Kích hoạt + đăng nhập username/password**: lần đầu mở app hiện màn **Activate** — nhập Access Code
  (secret `ADMIN_TOKEN` của Worker) và tạo tài khoản admin; sau đó mọi máy chỉ thấy màn đăng nhập
  username/password. Quên mật khẩu admin → **Forgot admin password?** + Access Code. Tài khoản team do
  admin tạo (username + mật khẩu) và đặt lại mật khẩu trong Settings → Accounts. Sai mật khẩu 5 lần →
  khoá 5 phút.
- **1 account chỉ 1 thiết bị đăng nhập hoạt động tại 1 thời điểm** — Cloudflare Worker enforce bằng
  khoá phiên độc quyền + heartbeat 30s (ngưỡng "nguội" 90s). Admin có **Force logout** để thoát khẩn,
  **Reset password** khi team quên mật khẩu, **Disable/Enable** khi team ngừng mượn app.
- **Đồng bộ tự động theo điểm chốt** — không còn nút bấm tay, không đồng bộ liên tục: đồng bộ khi
  **Confirm** người trúng, khi sửa/xoá ở cửa sổ chính (prize, participant, session), khi **đóng** Landing
  Builder / Data Editor / Present, khi chuyển tab, login và thoát app. Mỗi lần đều **kiểm tra bản trên
  cloud trước**: cloud mới hơn thì tải về, cả 2 cùng đổi thì giữ cả 2 (bản máy này thành session
  "(this computer)") — không bao giờ âm thầm đè bản mới hơn.
- Đồng bộ **không tốn request thừa** (mục tiêu: cloud gần realtime nhất mà không lãng phí): trong lúc
  đang đăng nhập, session không sửa gì thì chuyển tab/đóng cửa sổ không gọi mạng; có sửa thì đẩy thẳng
  (Worker tự kiểm tra phiên bản), bớt 1 request mỗi lần; Worker liệt kê thư mục 1 lần thay vì 2 khi hoàn
  tất upload.
- Xoá session = **xoá hình thức**: session ẩn khỏi account đó (không hiện ở Open, máy khác không tải lại),
  dữ liệu vẫn còn trên cloud. Account tự Restore từ Trash được; admin xem + khôi phục session đã xoá của
  từng account ở Settings → Accounts (chọn account → **View Session**). Bỏ nút xoá vĩnh viễn (Delete) trong hộp thoại
  Restore.
- Danh sách **Open** bỏ nút "Browse..." (mở file `.db` rời trên máy) — dữ liệu nằm trên cloud của
  account; nút **Refresh** giờ hỏi lại cloud trước khi liệt kê.
- Trạng thái đồng bộ trên tab: đám mây có mũi tên chạy lên = đang đồng bộ, chấm than đỏ = lỗi (sẽ tự thử lại).
- Thoát app khi còn session chưa đồng bộ: thử 5 giây, chưa xong thì hỏi **Wait / Quit anyway**.
- App giờ **bắt buộc có mạng** — đổi khỏi định vị "100% offline" trước đây (quyết định kiến trúc đã
  duyệt). Mở app không có mạng → màn **No internet connection** (Retry). **Thoát app = đăng xuất**: lần mở sau
  luôn phải đăng nhập lại (app crash/tắt ngang thì lần mở sau tự nhả khoá cũ, đăng nhập lại được ngay). Mất mạng
  lúc đang dùng KHÔNG tự đăng xuất/đóng cửa sổ nào — hiện popup **Reconnecting...** (không hiện trên cửa
  sổ Present đang chiếu); chỉ đăng xuất khi bị máy khác chiếm/Force logout/Disable, server lỗi tạm thời
  không làm đăng xuất.
- Bản dev (`npm run electron:dev`) dùng Worker `dev` + R2 `lucky-draw-dev` và thư mục dữ liệu riêng — không lẫn với bản
  cài đặt thật trên cùng máy.
- Lần đầu 1 account đăng nhập trên 1 máy có sẵn session cũ (từ trước khi có tính năng này): hỏi 1 lần
  có muốn nhận các session đó vào account không.
- Session đăng nhập lưu mã hoá qua `safeStorage` (OS keychain) ở thư mục ứng dụng, KHÔNG còn trong
  `data/` như file cấu hình Cloud Sync cũ — không đi theo khi copy `data/` sang máy/USB khác.

## [1.4.1] — 2026-11-12

### Session manager — gộp Open với Cloud Sync

Chi tiết: `docs/architecture/cloud-sync.md`.

- Nút **Open** trên thanh tab mở 1 danh sách duy nhất mọi session (trên máy + trên cloud) kèm trạng
  thái; tick 1 hay nhiều rồi Open là vào thẳng app (chỉ có trên cloud → tự Pull rồi mở). Chọn file
  ngoài `data/` (USB, máy khác) chuyển thành link phụ "Browse...". Dùng được cả khi chưa Connect cloud.
- Tự kiểm tra lúc **mở app** (có session lệch với cloud → tự mở danh sách) và lúc **đóng app** (còn
  session chưa Push → hiện danh sách kèm nút **Force Exit**). Mất mạng thì đóng bình thường.
- Session "Changed on both" hiện rõ dòng "Recommended: Push/Pull"; hộp thoại chọn bản trùng báo rõ
  thành công/lỗi và danh sách tự cập nhật sau khi chọn.

### Landing Builder

- **Line height** cho Text và Winner Name (trống = như cũ).
- **Frame**: đặt được nhiều Frame trên 1 trang (vd nhiều cánh LED rời); bỏ tuỳ chọn Dim outside.

### Khác

- Tab **Full lock** giờ đóng được bằng nút × (chỉ ẩn tab, không đụng dữ liệu).
- Data Editor: báo lỗi `Name Contains Unexpected Punctuation` (vd 2 tên dính nhau qua "/") và
  `Missing URL` cho cột đã gán Data Type URL.

## [1.4.0] — 2026-11-02

### Cloud Sync — Push/Pull session qua Cloudflare

Chi tiết: `docs/architecture/cloud-sync.md`.

- Trang **Settings** mới (thay mục Help ở sidebar): khai báo kết nối cloud 1 lần (Server URL + Read
  code, thêm Write token nếu máy cần đẩy lên).
- Nút **Cloud** mới cạnh "Open"/"Restore" ở thanh tab: tự so từng session trên máy với bản trên cloud
  (Up to date / Changed here / Newer in cloud / Changed on both / chỉ có 1 bên) và gợi ý đúng nút
  **Push** hoặc **Sync** — thay cho việc phải cầm USB tới venue. Không có gì tự chạy nền.
- Bỏ trang Help (nội dung cũ chỉ giải thích vài component Landing Builder).
- Server là Cloudflare Worker + R2 tự deploy vào tài khoản Cloudflare của chủ dự án (`cloud/worker/`).
  Mỗi Push là 1 bản mới, giữ 10 bản gần nhất mỗi session; session không đổi gì → "Unchanged", không
  tạo bản trùng. Read code chỉ tải về được, Write token mới Push được.
- Lời gọi network DUY NHẤT trong toàn bộ app (`electron/cloudSync.ts`) — ngoại lệ chủ ý, chỉ chạy khi
  bấm, không thêm dependency (`fetch` global). Mọi tính năng khác vẫn 100% offline như trước.
- Pull không bao giờ ghi đè file trong `data/` — trùng session đang mở thì `SessionConflictDialog.tsx`
  tự hiện (cùng luồng với nút "Open"), gợi ý đúng bản được sửa gần nhất. Kiểm tra sha256 sau khi tải.

## [1.3.0] — 2026-10-08

### Draw Engine — người bị bỏ qua (Not confirmed) không bị quay lại nữa

Chi tiết: `docs/architecture/draw-engine.md`.

- Người đã được quay ra nhưng không Confirm (bấm Draw lại vì vắng mặt, hoặc tắt app khi đang chờ
  Confirm) bị loại khỏi mọi lượt quay sau trong session — đọc từ Draw History trong DB nên mang session
  sang máy khác quay tiếp vẫn không trùng. Chỉ Reset session mới quay lại được họ.
- Lượt Not confirmed KHÔNG tính là "đã trúng" — không ảnh hưởng 2 tuỳ chọn Allow duplicate của giải.

### Present Mode — cảnh báo hết người đủ điều kiện khi Draw lại

Chi tiết: `docs/landing/presentation.md` bảng popup.

- Đang chờ Confirm mà bấm Draw lại tới khi đã loại hết người đủ điều kiện của giải: người cuối cùng vẫn
  giữ nguyên ở trạng thái chờ, bấm Draw tiếp hiện popup "No eligible participant left for this prize"
  chỉ có nút × góc trên phải (không có OK).

### Export Participants / Draw History ra CSV hoặc Excel

Chi tiết: `docs/participants/import.md` mục "Export".

- Trang **Participants** có nút **Export ▾** (Excel `.xlsx` / CSV `.csv`): xuất đúng các cột đang thấy ở
  bảng preview, giữ tên cột gốc → Import/Replace ngược lại được. Không gồm participant đã xoá.
- **Dashboard** có nút **Export ▾** cạnh bảng Draw History (Dashboard giờ có 2 tiêu đề section: Overview và Draw History): xuất Time (giờ máy, `YYYY-MM-DD HH:MM:SS`),
  Prize, các cột participant đã import, Status (Confirmed / Not confirmed).
- CSV có BOM UTF-8 để Excel mở đúng tiếng Việt. Export chỉ đọc dữ liệu nên vẫn dùng được khi session bị khoá.

### Landing — Image/Prize resize khoá tỉ lệ ảnh gốc

Chi tiết: `docs/landing/builder.md` mục 3, `docs/landing/image.md`, `docs/landing/prize.md`.

- Resize (4 tay cầm góc) của component **Image** và **Prize** giờ luôn khoá đúng tỉ lệ ảnh gốc
  (`naturalWidth/naturalHeight`) — không kéo méo/crop sai tỉ lệ được nữa, không có modifier để tắt.

### Session Lock — modal Unlock gọn lại, thanh giữ đổi màu xanh lá

Chi tiết: `docs/architecture/session-lock.md` mục "Giao diện".

- Modal xác nhận Unlock Session/Unlock Inputs/Switch to Input Lock chỉ còn title (căn giữa) + nút giữ
  3 giây — bỏ đoạn mô tả và nút ×. Thoát không cần giữ nút thì bấm **Escape**.
- Thanh fill của nút giữ đổi sang CSS transition (mượt hơn `requestAnimationFrame` cũ) và luôn màu
  xanh lá suốt quá trình giữ, cùng ngôn ngữ hình ảnh với nút Confirm/Reset trên Landing.

### Thanh tab — Duplicate session

Chi tiết: `docs/architecture/database-schema.md` mục "Lưu trữ theo session" (bảng hành động, dòng Duplicate).

- Chuột phải vào tab → **Duplicate**: tạo session mới "<tên> copy" (đã có thì "copy 2", "copy 3"…)
  với nguyên participant, prize, cấu hình cột và Landing. KHÔNG copy kết quả quay — bản sao sạch, mở khoá,
  sẵn sàng quay lại. Tab mới nằm ngay sau tab gốc. Nhân bản được cả session đang khoá.
- Menu chuột phải gọn lại, chỉ còn tên mục, bỏ dòng chú thích: **Input Lock**, **Session Lock**,
  **Duplicate**, **Move to Trash** (khi đang khoá: Unlock Inputs/Unlock Session/Switch to Input Lock).

### Landing — Frame dạng ảnh pixel map (LED hình phức tạp)

Chi tiết: `docs/landing/output-frame.md` mục "Shape Image".

- Frame có thêm Shape **Image (LED mapping PNG)**: import file pixel map bên LED gửi → viền vàng bám
  đúng hình vùng LED (tròn, vành khuyên, cánh cong, nhiều màn rời). Độ phân giải LED lấy từ kích thước
  ảnh, khung tự Fit to canvas.
- Tự nhận diện ảnh nền trong suốt hoặc nền đen; có Invert, lấp lỗ kín (số tấm LED), lấp khe giữa các tấm,
  hiện % diện tích LED để kiểm tra.
- Tuỳ chọn **Dim outside LED area** làm tối phần sẽ bị cắt; hiện mờ ảnh gốc trong Builder để đối chiếu.
- Frame dạng Rectangle cũ giữ nguyên, không đổi landing đã dựng. Không đổi DB, không thêm thư viện.

## [1.2.0] — 2026-10-06

### Session Lock — thêm mức "Input lock" (khoá mềm)

Chi tiết: `docs/architecture/session-lock.md`.

- Chuột phải vào tab → **Lock inputs**: chỉ khoá dữ liệu đầu vào (participant, prize, Data Editor, xoá
  session). Quay số, Landing Builder, Presentation, đổi tên/đóng tab vẫn dùng bình thường. Icon ổ khoá
  màu xanh nhạt trên tab.
- **Lock session** giữ nguyên hành vi cũ (khoá toàn bộ, ổ khoá xám). Có thể chuyển qua lại giữa 2 mức;
  mọi chiều nới lỏng đều phải giữ nút 3 giây.
- Không đổi schema DB: dùng giá trị mới `2` trên cột `sessions.locked` có sẵn — session đang khoá ở bản
  cũ vẫn là khoá toàn bộ.

### Thanh tab — kéo-thả để đổi thứ tự session

Chi tiết: `docs/architecture/database-schema.md` mục "Lưu trữ theo session" (Thứ tự tab).

- Kéo 1 tab sang trái/phải, vạch xanh chỉ chỗ thả. Thứ tự lưu ở `data/.tab-order.json` — bản portable
  mang sang máy khác vẫn giữ nguyên. Tab mới tạo/mới copy vào nằm cuối như cũ. Không đổi schema DB.

### Đóng gói Windows — thêm thư mục portable giải nén sẵn

Chi tiết: `docs/deploy/release.md` mục 1, `docs/deploy/portable.md`.

- `npm run package` trên Windows giờ ra đủ 3 lựa chọn trong `release/`: `…-Setup.exe`, `…-win.zip` và
  thư mục `…-win/` (zip đã giải nén sẵn, dùng ngay).
- Bản portable (zip lẫn thư mục giải nén sẵn, cả Mac) luôn có sẵn thư mục `data/` rỗng.

## [1.1.4] — 2026-10-03

### Landing — component Frame (Output Frame) cho màn LED không phải 16:9

Chi tiết: `docs/landing/output-frame.md`.

- Component mới **Frame** (nhóm Basic): nhập độ phân giải màn LED (vd 3584×2304) → khung nét đứt 1px
  cùng tỉ lệ trên canvas. Kéo viền/nhãn để di chuyển, kéo góc để resize giữ tỉ lệ, nút "Fit to canvas",
  tự bắt dính mép ảnh Background thực tế/mép canvas; hiện toạ độ cắt để cấu hình Resolume/LED
  controller. Toggle "Show in Presentation" để vẽ/ẩn khung trên cửa sổ trình chiếu.
- Canvas vẫn cố định 1920×1080, không đổi gì với landing đã dựng. Thay thế tạm cho plan "canvas tuỳ
  chỉnh kích thước" (hoãn lại).

### Hộp thoại "Different copies of the same session" — thêm nút Keep both

Chi tiết: `docs/architecture/database-schema.md` mục "2 bản của cùng 1 session".

- 2 file `.db` cùng mã session nhưng là 2 bản dựng cố ý khác nhau (vd copy rồi đổi tên LED-Ngang/LED-Doc)
  giờ giữ được cả 2: nút **Keep both (new ID for selected)** cấp mã session mới cho bản đang chọn, mở
  thành tab riêng. File được sao lưu vào `data/.backup/` trước khi sửa. Nút "Keep selected copies" giữ
  nguyên hành vi cũ.

## [1.1.3] — 2026-09-30

### Scoreboard — bỏ hàng tiêu đề cột

Chi tiết: `docs/landing/scoreboard.md`.

- Bảng người trúng không còn hàng NAME/PRIZE/DISPLAY_PHONE... ở trên, chỉ hiện các dòng người trúng.
  Tên cột thường là tên kỹ thuật từ file import (có `_`, không dấu), khán giả không cần đọc.
- Áp dụng cho mọi landing, kể cả landing đã dựng trước đó. Không có tuỳ chọn bật lại.

### Dashboard — bảng lịch sử quay hiện đủ cột gốc đã import, không chỉ 1 cột "Participant"

Chi tiết: `docs/architecture/database-schema.md` (cột `sessions.imported_columns`).

- Trước đây bảng lịch sử quay ở Dashboard chỉ hiện 1 cột "Participant" (tên đã resolve qua Data
  Type) — 2 người trùng tên hiển thị thì không phân biệt được ai vừa trúng thật.
- Thêm cột mới `sessions.imported_columns` (JSON, ghi lại đúng tên cột của lần Import/Replace gần
  nhất) — Dashboard giờ hiện ĐỦ các cột đã import (vd Họ Tên, SĐT, Công ty...) thay cho 1 cột
  "Participant", đủ để phân biệt 2 người trùng tên. Cố ý KHÔNG kèm cột tự tạo sau này qua Generate
  (Data Editor) — 2 loại cột nằm chung `extra_data` nên phải lưu riêng danh sách mới phân biệt được.
- Session tạo trước khi có tính năng này (`imported_columns` rỗng) lùi về đúng hành vi cũ, không vỡ gì.
- Đã kiểm tra qua UI thật: 2 participant cùng tên khác SĐT, Dashboard hiện đúng SĐT của người vừa
  trúng.

### Component Video (nhóm Basic)

Chi tiết: `docs/landing/video.md`.

- Video trên landing (MP4/WebM/MOV, tối đa 500 MB): Fit, Border radius, Loop, Muted (mặc định tắt
  tiếng). Không bật "Trigger with Draw" thì tự phát trong Presentation.
- "Interactions with Draw" cùng model Idle/Draw/Redraw như Image nhưng Appearance là **Play / Pause /
  Stop** (Stop = về khung hình đầu, vẫn hiện), mỗi mốc chỉ có Delay.
- Lưu trữ: BLOB trong bảng mới `media` của chính file session (migration additive, file cũ chỉ được
  thêm bảng) — copy 1 file `.db` vẫn mang đủ video. Phát qua scheme `ldmedia://` có hỗ trợ HTTP Range.
  Video không còn dùng tự dọn (+ `VACUUM`) mỗi lần mở Builder.

## [1.1.2] — 2026-09-29

### Sửa lỗi Image hiện khung xám quanh ảnh PNG trong suốt

Chi tiết: `src/components/landing/views/ImageView.tsx`.

- Component **Image** luôn phủ nền `bg-base-800/40` sau ảnh kể cả khi ĐÃ có ảnh — PNG tách nền (vd
  Podium) lộ ra thành 1 khung chữ nhật xám mờ, cả trong Builder lẫn Present Mode.
- Sửa: nền mờ chỉ còn hiện khi CHƯA có ảnh (placeholder "No image"), đồng nhất với Prize Image
  (`PrizeImageView.tsx`).

## [1.1.1] — 2026-09-29

### Sửa lỗi Normalize Phone xoá nhầm chữ "o" thay vì đổi thành số "0"

Chi tiết: `src/lib/dataEditor/transforms.ts` (`normalizePhoneResult`).

- **Bug quan trọng**: chữ `o`/`O` (gõ nhầm rất phổ biến thay cho số `0`, hình dạng giống hệt) bị lệnh
  **Normalize Phone** XOÁ THẲNG như mọi ký tự không phải số khác, thay vì sửa thành `0` — biến 1 số
  điện thoại 10 chữ số hợp lệ (vd `098760o123`) thành 9 chữ số SAI định dạng (`098760123`) sau khi
  "chuẩn hoá", ngược hẳn mục đích của tính năng.
- Sửa: đổi `o`/`O` → `0` TRƯỚC khi xoá ký tự không phải số — `098760o123` giờ ra đúng `0987600123`
  (10 số, hợp lệ). Đã kiểm tra lại qua UI thật (Data Editor → Normalize Phone), không chỉ đơn vị hàm.

## [1.1.0] — 2026-09-29

### Close / Move to trash / Open / Restore — tách rõ 4 hành động trên session

Chi tiết: `docs/architecture/database-schema.md` mục "Lưu trữ theo session".

- **Close** (nút × trên tab): giờ CHỈ ẩn tab khỏi thanh tab — file `.db` KHÔNG di chuyển đi đâu, vẫn
  nằm nguyên trong `data/` (cột `sessions.closed` mới, migration additive). Không còn confirm vì hoàn
  toàn vô hại/dễ hoàn tác.
- **Move to trash** (đổi tên từ "Delete", menu chuột phải/Option+click trên tab): chuyển file vào
  `data/.trash/` như trước — vẫn có confirm vì khó hoàn tác hơn.
- **Open** (thay chỗ nút "Data folder" cũ ở thanh tab): mở hộp thoại chọn 1 file `.db` bất kỳ (mặc
  định mở ngay `data/`) — mở lại 1 session đang Close, khôi phục 1 file đang ở `.trash/`, hoặc nạp 1
  session từ ngoài `data/` (USB, backup máy khác — copy vào `data/`, giữ nguyên bản gốc; trùng id với
  session có sẵn thì tự hiện đúng hộp thoại conflict đã có sẵn).
- **Restore** (đổi tên từ "Trash"): hộp thoại liệt kê session trong `data/.trash/`, chọn nhiều bằng
  checkbox, 3 nút **Cancel / Restore / Delete** — Delete ở đây là xoá **vĩnh viễn** khỏi `data/.trash/`
  (không còn đường lấy lại, có confirm riêng), khác hẳn Restore.
- Sửa bug tạo trùng session: ô nhập tên tab mới nghe cả `onKeyDown` (Enter) lẫn `onBlur`, có thể cả 2
  cùng bắn gần như đồng thời và tạo 2 session trùng tên trước khi state kịp reset — chặn bằng ref-guard.

### Session Lock — khoá session sau khi quay xong

Chi tiết: `docs/architecture/session-lock.md`.

- Thêm: khoá/mở khoá từng session (chuột phải, hoặc Option + click trên macOS, vào tab) để tránh nhầm
  lẫn chỉnh sửa sau khi đã có kết quả cuối — KHÔNG phải bảo mật, không có password, không có khôi phục.
- Session khoá: chặn hẳn mở Data Editor/Presentation/Builder, mọi thao tác Add/Edit/Delete/Import trên
  Participant/Prize, và cả đổi tên/đóng tab (Dashboard vẫn xem được bình thường — chỉ-xem thật sự).
- Từ chối khoá nếu session đó đang có cửa sổ Data Editor/Landing Builder/Presentation mở sẵn — báo rõ
  cửa sổ nào cần đóng trước.
- Mở khoá bắt buộc giữ nút 3 giây (tránh 1 cú bấm nhầm gỡ khoá).
- Chặn thật nằm ở tầng IPC (`assertSessionUnlocked()`, `electron/main.ts`), không chỉ ẩn nút ở
  renderer — gọi thẳng API bị khoá qua DevTools console vẫn bị từ chối.
- Cột mới `sessions.locked` (migration additive, không ảnh hưởng session cũ — mặc định chưa khoá).

### Confirm/Reset trên Landing Page — giữ 3 giây ngay trên nút, bỏ popup xác nhận

- Confirm và Reset không còn hiện popup hỏi lại — giữ nút 3 giây là đủ (thanh tối phủ dần lên nút,
  nhãn đổi thành "Hold 3s to confirm/reset"; giữ đủ 3s thì nút xanh "✓ Confirmed"/"✓ Reset" 1.5s, thả
  sớm quay lại nhãn cũ ngay). Bấm/Enter/Space thường không có tác dụng. Popup duy nhất còn lại là cảnh
  báo Redraw (bấm Draw khi còn 1 kết quả chưa Confirm).

## [1.0.1] — 2026-09-28

### Luật trùng giải — chỉ còn ở cấp giải, sửa "Allow duplicate" không có tác dụng

Chi tiết: `docs/architecture/draw-engine.md` mục "Luật trùng lặp — CHỈ ở cấp giải".

- Sửa: **Allow duplicate with itself** + **Max wins per person** giờ thật sự cho 1 người trúng lại chính
  giải đó tới Max lần; **Allow duplicate with other prizes** cho người đã trúng giải khác trúng tiếp giải
  này. Trước đây cờ session `exclude_previous_winners` (luôn bật, không có UI) loại mọi người đã trúng,
  và kiểm tra "other prizes" đếm nhầm cả chính giải đó.
- Không tick cả 2 (mặc định giải mới) = mỗi người 1 giải, 1 lần. Mặc định "other prizes" đổi thành tắt.
- Session cũ: migration 1 lần (`user_version` 0 → 1) tắt 2 tuỳ chọn trên các giải của session đang bật
  cờ cũ → kết quả quay y như trước. Sửa lại hint trong Prize form cho đúng nghĩa.

### Lưu trữ theo session — mỗi session là 1 file

Chi tiết: `docs/architecture/database-schema.md` mục "Lưu trữ theo session".

- Mỗi session (tab) là 1 file SQLite `<tên-session>__<8 ký tự mã>.db` trong `data/` (bản portable:
  cạnh app; dev/cài đặt: `<userData>/data/`). Copy 1 file sang `data/` máy khác là có y nguyên session
  đó (participants, prizes, landing, lịch sử quay). Định danh theo mã bên trong file — trùng tên
  session không sao.
- File dùng `journal_mode = DELETE` (bỏ WAL): không có `-wal`, copy file lúc nào cũng đủ dữ liệu.
- Tự tách `lucky-draw.db` kiểu cũ (và file nhiều session bất kỳ trong `data/`) thành từng file lúc khởi
  động; file gốc giữ lại thành `*.migrated-<thời điểm>.bak`.
- Có ≥ 2 file của cùng 1 session: hộp thoại **"Different copies of the same session"** hiện ngay khi mở
  app — gợi ý bản sửa gần nhất, người dùng tự chọn; bản không chọn vào `data/.trash/`.
- Copy file vào `data/` lúc app đang mở: quay lại cửa sổ app là tab mới tự hiện. Nút **Data folder**
  ở góc phải thanh tab mở thư mục `data/`.
- Xoá tab = chuyển file vào `data/.trash/` thay vì xoá hẳn dữ liệu.
- IPC: bỏ kết nối DB chung, dùng `getDb(sessionId)`; `participants:update/delete/bulkDelete/reorder`,
  `prizes:update/delete` nhận thêm `sessionId`; thêm `sessions:conflicts`, `sessions:resolveConflict`,
  `sessions:openDataFolder`.

### macOS — bản thư mục (portable), đã test trên Mac thật — ký ad-hoc mặc định KHÔNG chạy được

Chi tiết + hướng dẫn build/test: `docs/deploy/portable.md` (mục macOS, đặc biệt "Ký số"), `docs/deploy/installer.md`.

- `npm run package` trên Mac ra `Lucky Draw Studio-<version>-mac.zip` (universal: Intel + chip M):
  thư mục mẹ `Lucky Draw Studio/` chứa `Lucky Draw Studio.app`, dữ liệu ở `data/` cạnh `.app`
  (không ghi vào trong bundle). Kéo riêng `.app` vào Applications thì dùng
  `~/Library/Application Support/lucky-draw-app/` như app cài đặt.
- **Test trên Mac thật (MacBook Pro M-series, macOS 26.6.2) xác nhận**: ký ad-hoc mặc định
  (`identity: null`) bị macOS **AMFI chặn cứng lúc chạy** (`Code=-423`), không phải chỉ cảnh báo
  Gatekeeper bấm "Run Anyway" được như dự tính ban đầu — app tự thoát trong 1-2s, không cửa sổ,
  không dialog.
- **Cách chạy được, MIỄN PHÍ** (không cần Apple Developer ID $99/năm): ký lại `.app` bằng 1 chứng chỉ
  "Apple Development" tạo qua Xcode + Apple ID thường, cộng thêm cài chứng chỉ trung gian WWDR đúng
  thế hệ (G3) — **chỉ có tác dụng trên đúng máy Mac đã tạo chứng chỉ đó**. Chi tiết đầy đủ + cách xử
  lý tạm thời khi chuyển sang máy Mac khác: `docs/deploy/portable.md` mục "Ký số" và "Mở trên Mac khác
  chưa có chứng chỉ".
- Muốn 1 bản chạy thẳng trên MỌI Mac tại venue mà không cần cấu hình gì trước vẫn cần Apple Developer
  ID + notarization thật sự — chưa làm.
- `sudo spctl --add` (từng dự tính là phương án tạm) đã bị Apple khai tử trên macOS hiện tại, loại
  khỏi danh sách lựa chọn.
- App báo lỗi rồi thoát khi bị macOS App Translocation (app còn cờ quarantine) — kèm lệnh `xattr`
  để sửa; báo rõ USB NTFS là chỉ-đọc trên Mac.
- Bản đóng gói trên Mac thoát hẳn khi đóng cửa sổ cuối cùng (giống Windows) để DB được đóng ngay.
  Bản dev giữ hành vi Mac mặc định.
- Checklist chức năng đầy đủ qua UI (tạo session, import, quay, landing, Present Mode…) **chưa test
  bằng tay** — mới xác nhận app khởi động và giữ tiến trình ổn định.

## [1.0.0] — 2026-09-27

Bản production đầu tiên.

### Đóng gói & phân phối (Windows)

Chi tiết: `docs/deploy/` (đặc biệt `portable.md`, `installer.md`, `build.md`).

- **Bản thư mục (portable) mang theo dữ liệu**: `npm run package` ra
  `Lucky Draw Studio-<version>-win.zip`. Giải nén được đúng 1 thư mục `Lucky Draw Studio\`, database
  nằm ở `data\lucky-draw.db` ngay trong thư mục đó. Copy nguyên thư mục sang máy khác là mang theo
  toàn bộ participant/prize/landing/kết quả quay.
  - Zip có sẵn thư mục mẹ (tự nén bằng `electron/make-portable-zip.mjs` qua `tar.exe` của Windows,
    thay target `zip` của electron-builder vốn bung file lẻ), bỏ qua `data\` của `win-unpacked`.
  - App báo lỗi rồi thoát nếu chạy từ thư mục tạm (mở exe ngay trong zip chưa giải nén) hoặc thư mục
    `data\` không ghi được — không âm thầm lưu dữ liệu vào chỗ khác.
- **Bỏ file `.exe` portable 1-file**: tự giải nén ra `%TEMP%` mỗi lần chạy và xoá khi tắt, nên
  không giữ được dữ liệu cạnh app.
- **Installer (Setup.exe)** giữ nguyên, dữ liệu vẫn ở `%APPDATA%\lucky-draw-app\`.
- **Chặn mở 2 app cùng lúc** (bản đóng gói): mở lần 2 chỉ đưa cửa sổ đang chạy lên trước, không có 2
  process cùng ghi 1 file DB.
- **Đóng DB khi thoát** (bản đóng gói) để dữ liệu `-wal` gộp hết vào `lucky-draw.db`.
- **Sửa** `npm run build` không tạo `dist-electron/package.json` (`{"type":"commonjs"}`) — build từ
  bản clone sạch sẽ ra app crash ngay khi mở.
- Bản dev (`npm run electron:dev`) không đổi gì: DB vẫn ở `%APPDATA%\lucky-draw-app\`.
- Tài liệu: sửa đường dẫn DB sai (`Lucky Draw Studio\` → `lucky-draw-app\`), thêm troubleshooting lỗi
  symlink `winCodeSign` khi build trên Windows không bật Developer Mode.

### Lucky Wheel — ĐÃ CHỐT cho production

Code Lucky Wheel (Wheel Circular + Digit Roller) ở trạng thái này là bản dùng cho production. Từ đây
chỉ sửa bug, không đổi hành vi/giao diện nếu không có yêu cầu rõ ràng.

File liên quan: `src/components/landing/luckyWheelTemplates/` (`WheelTemplate.tsx`,
`DigitRollerTemplate.tsx`), `src/components/landing/panels/LuckyWheelPanel.tsx`,
`LuckyWheelProps` trong `src/lib/landing/types.ts`. Chi tiết kỹ thuật: `docs/landing/components/lucky-wheel.md`.

**Hành vi đã chốt**

- 2 template: **Wheel Circular** (vòng tròn chia segment theo participant) và **Digit Roller** (ô ký
  tự kiểu máy quay số, Style **Flicker** hoặc **Reel**).
- Luôn dừng ở người trúng thật do Draw Engine trả về (`results[0]`), chỉ tự quay với kết quả live của
  lượt Draw hiện tại, không quay lại tới winner cũ đọc từ DB.
- Trường hiển thị (Source) resolve qua Data Type của cột, không đọc cứng `participant.name`/`phone`.
- Quick Draw: Digit Roller đứng yên ở `-` trong lúc chạy, xong thì quay đúng 1 lượt và chốt ở `-`.
- Properties Panel, mục **Spin**: chỉ còn **Spin duration** và **Style** (Style chỉ có ở Digit
  Roller). Component mới tạo luôn dùng dừng lần lượt từng ô (`sequential`) + hiệu ứng `pop`.
- Tốc độ quay: mọi template luôn **giảm tốc đều** tới lúc dừng.
  - Digit Roller (cả Flicker lẫn Reel) dùng chung 1 mô hình 3 pha: tăng tốc (~8%) → chạy đều → giảm
    tốc đều (~28% cuối) của riêng từng ô. Flicker đổi ký tự khoảng mỗi 40ms lúc chạy đều.
  - Wheel Circular chậm dần đều từ lúc bắt đầu tới lúc dừng, không dừng khựng.

**Thay đổi trong đợt chốt này**

- **Bỏ** dropdown **Spin style** (Linear / Fast Start and Slow Stop / Smooth Start and Stop): đã thử
  các kiểu, khác biệt khi xem thật không đáng kể, chỉ giữ giảm tốc đều. Landing cũ còn lưu
  `spinEasing` được bỏ qua, không cần migration.
- **Sửa** Digit Roller Flicker khi dừng lần lượt từng ô: trước đây chỉ ô đầu tiên giảm tốc, các ô
  sau chạy nhanh rồi dừng đột ngột. Giờ ô nào cũng có đủ pha giảm tốc riêng, giống Reel.
