# Cloud Sync — account đăng nhập, đồng bộ theo điểm chốt qua Cloudflare Worker + R2

Lời gọi network DUY NHẤT trong toàn bộ app (`electron/auth.ts` + `electron/cloudSync.ts`) — vẫn CHỦ Ý,
nhưng giờ **bắt buộc có mạng để đăng nhập + đồng bộ**, khác hẳn mô hình "100% offline, Cloud Sync chỉ
là ngoại lệ tuỳ chọn" trước đây (xem lịch sử ở Git nếu cần, mục này mô tả đúng hành vi HIỆN TẠI). Điều
vẫn đúng: participant/prize/draw/landing vẫn chạy trên 1 file SQLite local để nhanh (`better-sqlite3`,
đồng bộ) — mạng cần lúc **mở app/login** và ở các **điểm chốt đồng bộ** (xem mục "Đồng bộ theo điểm chốt"), không
phải cho từng thao tác quay số/sửa dữ liệu.

Máy hoàn toàn mới (chưa cài gì) cần chạy được app trước — xem [`docs/local/setup.md`](../local/setup.md)
(clone, Node 20, `npm install`, `electron-rebuild`). Mục này chỉ nói phần Cloud Sync/Account riêng.

## Cơ chế hoạt động (giải thích đơn giản, không cần đọc code)

Giống **phần mềm có kích hoạt bản quyền + tài khoản đăng nhập**: lần đầu cài, chủ sở hữu nhập 1 mã kích
hoạt (Access Code) và tạo tài khoản admin; từ đó mọi máy chỉ còn thấy màn đăng nhập username/password.
"Server" là 1 Cloudflare Worker do chính bạn deploy, dữ liệu là các session quay số của từng tài khoản.

```
App (máy của team)  ---HTTPS--->  Cloudflare Worker  <--->  R2 bucket
      │                            (URL cố định)                 │
      │  lần đầu: Access Code + tạo admin ─────────────────>     │
      │  sau đó: username + password  ─────────────────────>     │
      │                    Worker kiểm tra mật khẩu (PBKDF2)     │
      │  <───────────────── đúng thì cấp vé vào (sessionToken)   │
      │  dùng "vé" đó cho mọi lần sau (lấy session, lưu bài...)  │
      └──────────────────────────────────────────────────────────┘
```

| Thành phần | Là gì |
|---|---|
| **Server URL** (`WORKER_URL` trong `electron/config/cloudEnv.ts`) | Cố định sẵn trong code theo môi trường (dev/prod), người dùng không nhập |
| **Access Code** | CHÍNH LÀ secret `ADMIN_TOKEN` của Worker — chỉ chủ sở hữu biết. Dùng đúng 2 việc: kích hoạt lần đầu (tạo admin) và đặt lại mật khẩu admin |
| **Username + password** | Đăng nhập hằng ngày cho MỌI tài khoản (admin lẫn tài khoản team do admin tạo) |
| **R2 bucket** | Nơi Worker cất tài khoản (mật khẩu chỉ lưu dạng băm) + dữ liệu session của từng tài khoản |

Đăng nhập xong Worker phát 1 "vé tạm" (`sessionToken`), app dùng vé này cho các lần gọi tiếp theo. Vé
này cũng tạo ra luật "1 tài khoản chỉ 1 máy dùng tại 1 thời điểm" — Worker chỉ phát 1 vé hoạt động cho
mỗi tài khoản, máy khác đăng nhập khi vé cũ còn hiệu lực bị từ chối.

## Vì sao đổi từ Space ẩn danh sang Account

Trước đây "Space" (Read code/Write token dùng chung) không ngăn được việc 2 team/2 máy cùng sửa chung
1 dữ liệu — mỗi máy tự Push/Pull tay, dễ tạo conflict khi nhiều người mượn app cùng lúc. Giờ:

1. **Account thay Space** — mỗi account dữ liệu riêng hoàn toàn, tách biệt account khác.
2. **1 account chỉ 1 thiết bị đăng nhập hoạt động tại 1 thời điểm** — server (Worker) enforce bằng
   khoá phiên độc quyền + heartbeat, không phải app tự nhường nhau.
3. **Đồng bộ tự động theo điểm chốt** — không còn nút bấm tay; mỗi lần đồng bộ kiểm tra phiên bản trên
   cloud trước (khoá 1 máy chỉ đảm bảo không 2 máy ghi CÙNG LÚC, không đảm bảo máy vừa login có bản mới
   nhất), không bao giờ âm thầm đè bản mới hơn.
4. **Đúng 1 account admin** tạo mọi account khác (không ai tự đăng ký).

## Kích hoạt + đăng nhập username/password

**Màn đầu tiên** (`src/pages/Login.tsx`) phụ thuộc `GET /v1/status` (công khai, chỉ trả `activated`):

| Trạng thái | Màn hiện ra |
|---|---|
| Chưa kích hoạt (chưa có admin trên Worker) | 2 bước: **Welcome to Lucky Draw Studio** — 1 ô Access Code, Continue → Worker chỉ kiểm tra mã (`POST /v1/admin/verify-access-code`, sai thì ô rung + báo lỗi); đúng → trượt sang **Create Admin Account** (username + mật khẩu ×2) → tạo admin (`POST /v1/admin/activate`, kiểm tra lại Access Code) rồi đăng nhập luôn |
| Đã kích hoạt | **Sign in**: Username + Password. Máy khác KHÔNG còn thấy màn Access Code — kích hoạt lần 2 bị từ chối (409) |
| Quên mật khẩu admin | Link **"Forgot admin password?"** → Access Code + mật khẩu mới (`POST /v1/admin/reset-password`), trả lại username admin. Máy đang đăng nhập bằng mật khẩu cũ bị đăng xuất |

- **Access Code = secret `ADMIN_TOKEN`** của Worker (đặt ở Dashboard → Worker → Settings → Variables and
  Secrets, tick **Secret**). Đổi Access Code = đổi secret đó. Không có email/SMS khôi phục.
- **Tài khoản team** do admin tạo trong Settings → Accounts (username + mật khẩu ban đầu). Team quên mật
  khẩu → admin bấm **Reset password** đặt mật khẩu mới.
- Username: 3–32 ký tự (chữ, số, `.`, `-`, `_`), không phân biệt hoa thường, không trùng. Mật khẩu ≥ 8 ký
  tự.
- Mật khẩu lưu dạng **PBKDF2-SHA256** (salt riêng, 50.000 vòng — lưu số vòng theo từng tài khoản để tăng
  sau được), token chỉ lưu dạng hash — lộ R2 bucket cũng không lộ mật khẩu/token dùng thật.
- Sai mật khẩu 5 lần liên tiếp → khoá đăng nhập tài khoản đó 5 phút (HTTP 423). Sai username hay sai
  mật khẩu đều trả cùng 1 thông báo (không lộ username có tồn tại).
- Admin tạo theo kiểu login-code cũ (`/v1/admin/bootstrap`, `admin/bootstrapped.json`) KHÔNG được tính là
  đã kích hoạt (marker mới là `admin/activated.json`) và bị ẩn khỏi danh sách tài khoản — chỉ ảnh hưởng
  dữ liệu test ở Worker dev.

### Khoá phiên độc quyền + heartbeat

`POST /v1/login` chiếm 1 khoá độc quyền cho account đó (`accounts/<id>/active-session.json`). Máy đã
đăng nhập gửi `POST /v1/heartbeat` mỗi 30 giây (`electron/auth.ts`) để giữ khoá "tươi". Máy khác login
cùng account:

- Khoá còn tươi (heartbeat trong vòng 90 giây gần nhất) → **401/409 bị từ chối ngay** — phải đợi máy
  kia logout hoặc để khoá tự "nguội" (crash/mất mạng không heartbeat được trong 90s).
- Khoá đã nguội → được cấp khoá mới bình thường, không cần admin can thiệp.

Admin có lối thoát khẩn riêng (Settings → Accounts → **Force logout**) — nhả khoá ngay lập tức, không
cần đợi 90 giây, dùng khi 1 máy bị treo/mất mà team cần vào account đó ở máy khác gấp.

### Bắt buộc có mạng — mở app, mất mạng giữa buổi

- **Mở app lúc không có mạng** (hoặc Worker lỗi 5xx): không vào được app — màn **"No internet
  connection"** + nút Retry (`src/App.tsx` `<RequireAuth>`, `auth.getStartupStatus()`/`retryStartup()`).
  Có mạng lại bấm Retry → về màn đăng nhập (mỗi lần mở app đều phải đăng nhập, xem mục dưới).
- **Mất mạng khi ĐANG dùng app KHÔNG tự đăng xuất** (`startHeartbeat()`): cửa sổ chính báo ở **thanh trạng
  thái** dưới TabBar (chấm đỏ "Connection lost and waiting to reconnect...", xem mục "Thanh trạng thái");
  Landing Builder và Data Editor (cửa sổ riêng, không có thanh trạng thái) hiện **popup "Connection lost —
  reconnecting..."** (`ReconnectPopup.tsx`, tự đóng; "Hide" chỉ ẩn tới lần mất mạng kế tiếp). KHÔNG hiện gì
  ở cửa sổ Present (đang chiếu lên LED, khán giả sẽ thấy; main.ts không gửi sự kiện tới cửa sổ đó). Quay số
  vẫn chạy bình thường, Confirm lúc mất mạng được đánh dấu "chưa đồng bộ" và tự đẩy khi có mạng lại
  (heartbeat thành công lại → `syncAll()`).
- **Chỉ đăng xuất khi server trả 401/403** (bị phiên khác chiếm, Force logout, account bị Disable —
  `isSessionInvalid()` trong `auth.ts`). Lỗi 5xx/429 (server lỗi tạm thời) xử lý y như mất mạng. Đăng xuất
  cục bộ (IPC `auth:revoked`) quay về màn Login ở cửa sổ chính — cửa sổ phụ đang mở vẫn chạy bình thường,
  phần chưa đồng bộ vẫn giữ cờ trên đĩa, lần login sau tự đẩy tiếp.

### Ràng buộc version app — TUYỆT ĐỐI (`electron/appVersion.ts`)

Mọi người được tải app tự do, nên rất dễ có nhiều bản khác nhau cùng dùng 1 account. Khoá `baseVersion`
đã chặn chuyện **đè** dữ liệu, nhưng KHÔNG chặn được bản cũ **âm thầm làm mất** dữ liệu của bản mới (vd
Builder bản cũ lọc bỏ component nó không biết lúc mở, Save → bản thiếu component lên cloud như 1 lần sửa
hợp lệ). Vì vậy chủ dự án chốt (2026-11-29): **chỉ đúng bản mới nhất được dùng** — không có mức "cảnh báo
nhưng vẫn cho dùng".

- Worker prod có biến thường (KHÔNG phải secret) **`LATEST_APP_VERSION`** (vd `2.0.4`) và tuỳ chọn
  `DOWNLOAD_URL` (mặc định `https://github.com/nhatquang-nguyen-129/display_lucky_draw/releases/latest`),
  đặt ở Dashboard → Worker `prod` → Settings → Variables and Secrets — sửa là có hiệu lực ngay, không cần
  deploy. `keep_vars = true` trong `wrangler.toml` giữ biến này qua mỗi lần `wrangler deploy`. Bỏ trống =
  không kiểm tra (Worker `dev` để trống).
- Mọi request từ app gửi header `X-App-Version` (`auth.ts` + `cloudSync.ts`).
- **Mở app**: `GET /v1/status` (request vốn đã gọi để biết đã kích hoạt chưa — không tốn thêm request)
  trả thêm `latestVersion`/`downloadUrl`. App thấp hơn → màn **"This version is out of date"** thay cho mọi màn
  khác, trước cả Login/Activate (`App.tsx`): nút **Download latest version** (mở trang GitHub Releases) +
  **Check again**. Không có lối vào app.
- **Worker từ chối HTTP 426** mọi request không phải `GET` (trừ `/v1/logout`, `/v1/heartbeat`) khi
  `X-App-Version` thấp hơn `LATEST_APP_VERSION`, hoặc thiếu/sai định dạng. Đây là chốt chặn thật:
  - App **2.0.0–2.0.3** (phát ra TRƯỚC khi có tính năng này, không gửi header) bấm Sign in → bị từ chối, màn
    Login hiện nguyên văn lời nhắn "This version of Lucky Draw Studio is out of date. Download the latest
    version (x.y.z) at …" (code cũ vốn hiện lỗi của server) — chặn được cả bản đã phát ra.
  - Không bao giờ có thao tác ghi (Push, asset, xoá session, quản lý account) nào từ bản cũ lọt lên cloud.
- **Không đá ra giữa sự kiện**: heartbeat/logout/mọi `GET` vẫn cho qua — máy đang chạy dở lúc nâng
  `LATEST_APP_VERSION` vẫn quay số/trình chiếu bình thường tới lúc tắt app. Từ lần đồng bộ kế tiếp thì bị
  426: dữ liệu vẫn lưu trên máy + giữ cờ "chưa đồng bộ", thanh trạng thái của cửa sổ chính chuyển chấm đỏ
  "This version is out of date, so please install the latest version." kèm nút Download (ưu tiên cao nhất,
  giữ nguyên tới khi tắt app). Cài bản mới rồi đăng nhập lại (cùng máy, cùng thư mục dữ liệu) → tự đẩy tiếp
  phần chưa đồng bộ.
- Bản CAO hơn `LATEST_APP_VERSION` không bị chặn (lỡ quên tăng biến sau khi phát hành không khoá cả hệ
  thống). Biến sai định dạng → bỏ qua, không chặn nhầm.
- 426 có chủ ý, KHÔNG dùng 401/403 — app hiểu 401/403 là "phiên bị thu hồi" và đăng xuất.
- Thứ tự khi phát hành bản mới: xem [`docs/deploy/release.md`](../deploy/release.md) bước 6.

## Dữ liệu theo account — `data/accounts/<accountId>/`

Login xong, `electron/db.ts`'s `switchAccount(accountId)` trỏ lại toàn bộ `data/` (DATA_DIR/TRASH_DIR/
BACKUP_DIR/.tab-order.json) sang thư mục riêng của account đó — mọi session/tab vẫn hoạt động y hệt
trước (nhiều tab trong 1 account, Session Lock, Duplicate...), chỉ khác "gốc" vật lý. Logout
(`switchAccount(null)`) trả về thư mục gốc — **dữ liệu KHÔNG bị xoá**, máy quen (venue cố định) login
lại không cần tải lại từ đầu.

**Lần đầu 1 account login trên 1 máy**: nếu máy đó có sẵn file `.db` rời nằm thẳng trong `data/` (từ
trước khi có tính năng Account), app hỏi 1 lần "Found N sessions on this computer" (`Login.tsx`) — chọn
Import thì file được CHUYỂN (không copy) vào thư mục account, Skip thì để nguyên chỗ cũ, không đụng tới
(`listRootLooseSessionFiles()`/`importLooseFileToAccount()` trong `db.ts`).

## Đồng bộ theo điểm chốt (`electron/cloudSync.ts`)

### Mục tiêu (định hướng cho mọi thay đổi về đồng bộ)

**Cloud phải gần realtime nhất có thể so với app** — đó là mục đích của Cloud Sync: máy hỏng/mất giữa sự
kiện thì máy khác login vào account là có ngay dữ liệu mới nhất (đặc biệt kết quả Confirm). Đi kèm 2 ràng
buộc:

1. **Không tốn request thừa** — request nào không thể làm thay đổi kết quả thì bỏ (xem "Đường nhanh" bên
   dưới).
2. **Không làm chậm/giật app** — file SQLite local vẫn là nguồn chạy chính; mạng chậm thì cloud trễ hơn,
   app không bao giờ phải chờ mạng.

Bất kỳ đề xuất mới nào (thêm điểm chốt, đổi debounce, đổi định dạng upload) đều đánh giá theo 3 tiêu chí:
độ trễ dữ liệu lên cloud, số request, dung lượng mỗi lần đẩy. Ảnh/video đã tách thành asset riêng trên
R2 (content-addressed, upload 1 lần dùng lại — xem "Lộ trình" ở cuối mục) nên Builder/Data Editor/Draw
chưa Confirm giờ ĐÃ đồng bộ trong lúc đang mở (không còn chỉ chờ đóng cửa sổ) — điểm chốt "chỉ đánh dấu,
đồng bộ lúc đóng cửa sổ" CÒN LẠI DUY NHẤT là khi session đang có Present mở (quyết định có chủ đích,
không phải vì dung lượng — xem bảng dưới).

Không đồng bộ liên tục, không có nút Push/Pull tay. Mọi IPC ghi dữ liệu chỉ **đánh dấu "chưa đồng bộ"**
(`markDirty`, không gọi mạng); đồng bộ thật chạy ở các **điểm chốt**:

| Điểm chốt | Cách đồng bộ |
|---|---|
| Bấm **Draw** (`draw:pick` — ghi 1 dòng `draw_results` chưa Confirm) | Đánh dấu + đồng bộ ngay (gom 1,5s) — redraw liên tiếp tự gộp 1 lần nhờ debounce, không tốn N request; app crash ngay sau pick (trước Confirm) vẫn kịp lên cloud |
| **Confirm** (`draw:commit`), **Reset session** | Đồng bộ ngay (gom 1,5s) — kết quả trúng giải chính thức luôn lên cloud |
| Edit/delete ở **cửa sổ chính**: prize, participant (kể cả Import/Replace), tạo/đổi tên/khoá/duplicate/đóng tab session | Đồng bộ ngay (gom 1,5s) |
| Cùng các IPC trên nhưng gọi từ **Landing Builder/Data Editor** (mỗi lần Save, đổi Data type, import video) — **KỂ CẢ khi session đang có Present mở** | Đồng bộ trong lúc đang mở, debounce **thích ứng**: ~2,5s cho Save chỉ đổi text/vị trí, ~9s cho Save có ảnh/video mới/lớn (tránh dehydrate/upload asset nhiều lần nếu Save liên tục lúc đang chỉnh ảnh). Đã bỏ quyết định giai đoạn 0 (đợi đóng cửa sổ mới đồng bộ khi Present đang chiếu) — vận hành thực tế hay mở nhiều cửa sổ cùng lúc để so sánh, bấm Save cần thấy ngay trên cloud, không đợi đóng cửa sổ |
| **Đóng** Landing Builder / Data Editor / Present | Đồng bộ session đó (không sửa gì thì 0 request) |
| **Chuyển tab** (`sync:session` từ `SessionContext.tsx`) | Session vừa rời + session vừa mở — chỉ gọi mạng nếu session đó có sửa chưa đẩy |
| **Xoá** session | Xoá HÌNH THỨC: file local vào Trash + gửi dấu "đã xoá" lên cloud (`POST /v1/sessions/:id/delete`). Dữ liệu (mọi bản lưu) vẫn còn nguyên trên cloud — xem mục "Xoá session = xoá hình thức" |
| **Login**, mở app với phiên đã lưu, **có mạng lại** | `syncAll()` — toàn bộ account |
| **Thoát app**, Logout | `flushDirty()` — xem bên dưới |

Phân biệt cửa sổ gọi tới bằng `touched(e, sessionId)` trong `main.ts` (`BrowserWindow.fromWebContents(e.sender)`).

### Mỗi lần đồng bộ = kiểm tra rồi mới làm (`syncSession`)

Trạng thái local lưu ở `data/accounts/<id>/.sync-state.json`, mỗi session `{ baseVersion, baseHash,
dirty }` — `baseVersion` = bản cloud (tên file `<pushedAtMs>.db`) mà file local được dựng từ đó. Không
đổi schema SQLite. Session chưa có trong file này (vừa tạo, Duplicate, Restore, Import file rời) = "chưa
đồng bộ".

**Đường nhanh — mọi điểm chốt trong lúc đang đăng nhập** (`doSync` không có head lấy sẵn): khoá phiên
độc quyền đảm bảo trong phiên này KHÔNG máy nào khác ghi được lên account → cloud chỉ đổi do chính máy
này, nên:

- Không sửa → **0 request** (thay đổi từ máy khác đã được bắt ở `syncAll()` lúc login).
- Có sửa → **Push thẳng**, không hỏi head trước — bước complete của Worker tự kiểm tra `baseVersion`.
  Nhận 409 (rất hiếm, vd bucket bị sửa tay) → rơi xuống kiểm tra đầy đủ bên dưới với head mới.
- Sửa xong nội dung y hệt bản đã đẩy (`baseHash`) → xoá cờ, không upload.

**Kiểm tra đầy đủ** — chỉ chạy ở `syncAll()` (login/có mạng lại/Refresh/Restore), session chưa có
trạng thái, hoặc sau 409. Hỏi Worker bản mới nhất (`GET /v1/sessions/:id/head` — rất nhẹ, không tải
file; `syncAll` dùng luôn listing, không gọi head), rồi:

| Local | Cloud so với `baseVersion` | Làm gì |
|---|---|---|
| Không sửa | Không đổi | Không làm gì |
| Có sửa | Không đổi | **Push** — Worker kiểm tra lại `baseVersion` ở bước complete, lệch thì 409 |
| Không sửa | Mới hơn | **Pull** — thay file local (`replaceSessionFile`, bản cũ sao lưu vào `.backup/`) |
| Có sửa | Mới hơn (hoặc Push nhận 409) | **Giữ cả 2**: bản local tách thành session mới "<tên> (this computer)" (`forkSessionAsLocalCopy`), bản cloud giữ id gốc. Không bao giờ âm thầm đè |
| Không sửa | Đã bị xoá | Chuyển bản local vào Trash |
| Có sửa | Đã bị xoá | Push (ưu tiên không mất dữ liệu — Worker tự gỡ dấu xoá) |

- Session chưa có trạng thái mà nội dung y hệt bản cloud mới nhất → nhận luôn làm `baseVersion`, không
  tách bản thừa (vd mất file `.sync-state.json`).
- Không Pull đè/chuyển vào Trash session đang mở cửa sổ phụ (Present/Builder/Data Editor giữ dữ liệu
  trong bộ nhớ) — giữ nguyên, làm lại lúc đóng cửa sổ đó (`setBusyCheck`).
- Mỗi session chạy lần lượt, tối đa 1 lượt chờ phía sau lượt đang chạy — nhiều Confirm liên tiếp lúc mạng
  chậm chỉ gộp thành 1 lượt kế tiếp, không xếp hàng N lần upload.
- Lỗi mạng → giữ nguyên cờ, chấm trên tab báo lỗi, thử lại ở điểm chốt kế tiếp hoặc khi có mạng lại.
- `syncAll()` dùng luôn listing `GET /v1/sessions` (kèm `deleted[]`), tải về session cloud mà máy chưa có
  (trừ session đã bị xoá), rồi chạy đúng quy tắc trên cho từng session local.

### Chi phí 1 lần đồng bộ (request lên Worker)

| Việc | Request | Ghi chú |
|---|---|---|
| Điểm chốt, không sửa | 0 | Đường nhanh |
| Push 1 session | 2 + số phần 5MB | Mở upload, từng phần, complete (Worker liệt kê thư mục session ĐÚNG 1 lần cho cả kiểm tra `baseVersion` lẫn dọn bản cũ) |
| Pull 1 session | 2 | head + tải |
| `syncAll()` | 1 + số session phải tải về | Listing `GET /v1/sessions` |
| Heartbeat | 1 / 30 giây | Giữ khoá phiên |

### Lộ trình tối ưu (theo thứ tự ưu tiên)

Đo thực tế (2026-11-22, session `HCM-BE-BO-Final`): file ~17,5MB, dữ liệu thật ~13MB = video bảng
`media` 5,5MB + ảnh nhúng trong `landing_config` 4,1MB + ảnh prize 2,2MB + participants 1,1MB, còn
`draw_results` chỉ vài KB. → **Mỗi Confirm đẩy ~13MB dù chỉ đổi vài trăm byte** — đây là nút thắt
chính của mục tiêu "gần realtime" (mạng upload ~3Mbps mất 30–40 giây/lần), không phải số request.

1. ✅ **Bỏ request thừa** (đã làm 2026-11-22): đường nhanh ở trên + Worker gộp 2 lần liệt kê thư mục
   ở bước complete thành 1.
2. ✅ **Tách ảnh/video ra asset riêng trên R2** (đặt tên theo hash, upload 1 lần, dùng lại giữa các bản
   và giữa các session — `accounts/<id>/assets/<sha256>`, xem `electron/cloudAssets.ts`) — bản `.db`
   gửi lên chỉ giữ tham chiếu `"cloudasset:<sha256>"` → mỗi lần đẩy còn ~1MB (đo thật `HCM-BE-BO-Final`:
   12,77MB → 1,50MB, giảm 88,3%). Tách ở TẦNG ĐỒNG BỘ — file local giữ nguyên, không đổi schema/renderer.
   Upload asset resumable theo chunk (mạng rớt giữa chừng → resume đúng phần còn thiếu, không upload lại
   từ đầu) — quan trọng với video lớn qua mạng sự kiện thường yếu. Chi tiết đủ ở mục TODO trong
   `CLAUDE.md` (giai đoạn 1–3).
3. ✅ Sau bước 2: chuyển Landing Builder/Data Editor sang **đồng bộ trong lúc đang mở** (debounce thích
   ứng ~2,5s/~9s tuỳ có ảnh/video mới hay không — xem bảng điểm chốt ở trên), và Draw chưa Confirm cũng
   đồng bộ ngay (gom 1,5s) — kể cả khi session đang có Present đang mở (đã bỏ quyết định giai đoạn 0 chờ
   đóng cửa sổ, xem CLAUDE.md giai đoạn 0/4).
4. Giữ lịch sử theo thời gian (vd 10 bản gần nhất + 1 bản/giờ) thay vì chỉ 10 bản gần nhất — hiện 10
   lần Confirm là xoay hết, không lùi được về trước sự kiện.
5. Xác thực Worker đọc 3 object R2/request (token → active session → account) — rút còn 1 để giảm độ trễ
   mỗi request (~20–50ms), không ảnh hưởng chi phí.

### Thoát app / Logout (`flushDirty`)

Đồng bộ mọi session còn cờ, chờ tối đa 5 giây (Logout: 10 giây). Thoát app mà vẫn còn session chưa xong →
hộp thoại **"Wait" / "Quit anyway"** (Wait = thử thêm tối đa 30 giây rồi hỏi lại). Chọn gì thì cờ vẫn còn
trên đĩa — lần login sau account này trên máy này tự đẩy tiếp.

### Thanh trạng thái (`src/components/StatusBar.tsx`)

Cửa sổ chính có ĐÚNG 1 thanh trạng thái ngay dưới TabBar, trên mọi trang thao tác (`Layout.tsx`): **1 dòng,
1 chấm tín hiệu**, mỗi trạng thái là **1 câu trọn vẹn, ngắn, KHÔNG dùng dấu gạch nối "—"**. Màu chấm theo
trạng thái CLOUD: **xám** = trung tính hoặc đã lưu trên máy nhưng đang đồng bộ, **xanh** = CHỈ khi cloud đã
nhận xong, **đỏ** = mọi lỗi. KHÔNG nói cụ thể đang đổi gì (prize/participant/landing...) — thanh tự suy ra từ
trạng thái đồng bộ của tab đang mở, các trang không tự hiện khung "đã lưu" riêng nữa (trước đây khung trong
trang + cảnh báo khác hiện chồng lên nhau làm người dùng rối).

| Ưu tiên | Chấm | Câu |
|---|---|---|
| 1 | Đỏ | This version is out of date, so please install the latest version. (+ nút Download — app bị Worker báo 426 giữa phiên) |
| 2 | Đỏ | Connection lost and waiting to reconnect... |
| 3 | Đỏ/xanh | Thông báo KHÔNG thuộc dữ liệu session qua `useStatus().notify` (`src/context/StatusContext.tsx`): lỗi import participant (đỏ), thao tác admin trong Settings (xanh — đã xong trên Worker) |
| 4 | Đỏ | Sync failed and is retrying automatically... |
| 5 | Xám | Changes are syncing to the cloud... (tab có thay đổi chưa đồng bộ / đang đồng bộ) |
| 6 | Xanh | All changes are synced to the cloud. (tab vừa chuyển từ "có thay đổi" sang "đã lên cloud", giữ 5s; chuyển tab KHÔNG báo xanh) |
| 7 | Xám | Ready |

Thông báo mới thêm sau này theo đúng nguyên tắc trên (1 câu, ngắn, không "—", không vẽ khung riêng trong
trang). Lỗi gắn với 1 form/popup cụ thể (vd sai mật khẩu trong popup) vẫn hiện tại chỗ.

### Chấm trạng thái trên tab

Tab (`TabBar.tsx`) chỉ hiện 2 biểu tượng: đám mây có mũi tên chạy lên (`CloudSyncIcon.tsx`) = đang đồng bộ, chấm than đỏ = lần gần nhất lỗi (tự thử
lại ở điểm chốt kế tiếp/khi có mạng lại). Đã lên cloud, hoặc chỉ "có sửa chưa đồng bộ" (chờ điểm chốt, vd
đang mở Data Editor), thì không hiện gì. `SessionsModal.tsx` ghi rõ trạng thái từng session.
Nguồn: `sync:getStatuses` + sự kiện `sync:status` (`src/lib/syncStatus.ts`).

Không còn lối "Browse..." mở file `.db` rời trên máy (dữ liệu nằm trên cloud của account) — danh sách
Open (`SessionsModal.tsx`) chỉ liệt kê session của account, nút **Refresh** = `syncAll()` rồi liệt kê lại.
`SessionConflictDialog` vẫn còn (generic) nhưng chỉ kích hoạt khi ai đó tự copy tay 1 file trùng id vào
thư mục dữ liệu.

### Tách môi trường dev/prod trên cùng 1 máy

`electron/config/cloudEnv.ts` (import ĐẦU TIÊN của `main.ts`): chạy chưa đóng gói (`npm run electron:dev`)
→ Worker `dev` + `userData` riêng `%APPDATA%\lucky-draw-app-dev` (không dùng chung phiên đăng nhập lẫn
`data/` với bản Setup cài trên cùng máy); bản đóng gói → Worker `prod`, `userData` mặc định. Phiên đã lưu
có `workerUrl` khác môi trường đang chạy → bỏ qua.

## Xoá session = xoá hình thức

Xoá session trong app (chuột phải tab → Delete) KHÔNG xoá dữ liệu trên cloud — chỉ ẩn khỏi account đó:

- Máy đang dùng: file vào Trash, dấu "đã xoá" (`accounts/<id>/deleted/<sessionId>.json`) gửi lên Worker. Session
  không còn hiện ở danh sách Open; máy khác của account đó khi đồng bộ cũng chuyển bản local vào Trash, và
  không bao giờ tải lại session đã xoá.
- Account tự khôi phục được: **Restore** trong Trash → lần đồng bộ kế tiếp đẩy lên lại, Worker tự gỡ dấu xoá.
- **Admin** xem + khôi phục session đã xoá của bất kỳ account nào: Settings → Accounts → chọn account → **View Session**
  (bảng mọi session của account đó, lọc Deleted, nút Restore). Restore chỉ gỡ
  dấu xoá — máy của account đó tự tải session về lại ở lần đồng bộ kế tiếp (login, Open → Refresh, có mạng
  lại). Admin không mở được nội dung session (Worker không đọc file `.db`). Session chưa từng lên cloud thì
  không hiện trong bảng (Worker không có bản nào).
- Không có thao tác xoá vĩnh viễn nào trong app (hộp thoại Restore chỉ có Restore) — kể cả Trash trên máy
  cũng không xoá hẳn. Muốn xoá hẳn dữ liệu trên cloud thì dọn tay qua Cloudflare Dashboard.

## Lưu session đăng nhập local — `safeStorage`, KHÔNG phải `data/`

**Thoát app = đăng xuất.** Đóng cửa sổ chính (Main Display): đẩy nốt phần chưa đồng bộ (`flushDirty`, hộp
thoại Wait/Quit anyway nếu cần) rồi `auth.logoutOnQuit()` — nhả khoá phiên trên Worker (`POST /v1/logout`,
tối đa 3 giây) và xoá phiên đã lưu, rồi `app.quit()` **thoát HẲN cả app** — tự đóng theo mọi cửa sổ
Present/Builder/Data Editor còn mở (Builder/Data Editor vẫn hỏi "unsaved changes" nếu đang dở, chặn quit
cho tới khi người dùng chọn Cancel/Close and discard). Đóng RIÊNG LẺ 1 cửa sổ Present/Builder/Data Editor
(không qua Main Display) chỉ đóng đúng cửa sổ đó, không ảnh hưởng gì tới các cửa sổ khác hay toàn app. Mở
app lần sau LUÔN hiện màn đăng nhập (không tự đăng nhập lại).

Phiên vẫn được lưu trong lúc app đang chạy, CHỈ để phòng app bị crash/tắt ngang (không kịp đăng xuất): lần
mở sau `doInit()` dùng phiên sót lại đó gọi `/v1/logout` nhả khoá cũ (không phải chờ 90s mới đăng nhập lại
được trên chính máy này) rồi xoá, vẫn hiện màn đăng nhập. Phiên của môi trường khác (dev/prod) chỉ xoá.

`electron/auth.ts` lưu `{workerUrl, accountId, sessionToken}` mã hoá qua Electron `safeStorage` (OS
keychain) ở `app.getPath("userData")/auth-session.enc` — **CỐ Ý KHÔNG** theo pattern
`data/.cloud-sync.json` cũ (file JSON plaintext trong thư mục dữ liệu, thời còn bản portable): đây là credential thật, không
nên đi theo khi ai đó copy `data/` sang máy/USB khác. `safeStorage.isEncryptionAvailable()` là `false`
(hiếm, vài cấu hình Linux không có keyring) → không lưu gì, bắt login lại mỗi lần mở app thay vì âm
thầm ghi plaintext.

## Quản lý account (Settings → Accounts, chỉ admin thấy)

| Việc | Route Worker | Ghi chú |
|---|---|---|
| Tạo account mới | `POST /v1/accounts` | `{username, password}` — admin tự đưa username/mật khẩu cho team |
| Liệt kê mọi account | `GET /v1/accounts` | Username, Online/Offline + lần cuối thấy, Disabled, **số session** (còn hiện / đã xoá), **dung lượng cloud** (mọi bản đang giữ, kể cả session đã xoá), **lần đồng bộ gần nhất** — tính từ đúng 1 lần list `accounts/`, không tốn thêm request |
| Team quên mật khẩu | `POST /v1/accounts/:id/reset-password` | `{password}` — đặt mật khẩu mới, mở khoá nếu đang bị khoá do sai nhiều lần |
| Xem mọi session của account + khôi phục session đã xoá | `GET /v1/accounts/:id/sessions`, `POST /v1/accounts/:id/restore-session` `{sessionId}` | Tick chọn 1 account rồi bấm **View Session** trên thanh công cụ (cạnh Reset Password / Logout / Disable / Create — Logout và Disable hỏi lại "Are you sure?"): bảng mọi session (lọc All/Active/Deleted) — tên, trạng thái, lần đồng bộ gần nhất, số participant, dung lượng bản mới nhất, dung lượng cloud + số bản đang giữ, phiên bản app; Restore cho session đã xoá |
| Máy bị treo, cần vào gấp ở máy khác | `POST /v1/accounts/:id/force-logout` | Nhả khoá ngay, không đợi 90s |
| Team ngừng mượn app | `POST /v1/accounts/:id/disable` / `/enable` | KHÔNG xoá dữ liệu trong R2 |

Admin KHÔNG đọc được participant/prize bên trong session của account khác — Worker vẫn chỉ chuyển file
`.db` opaque, không mở file ra xem (giống hệt nguyên tắc cũ của Space).

Dữ liệu của CHÍNH account Admin không có gì đặc biệt — vẫn login bằng 1 mã, vẫn có khoá phiên độc
quyền riêng, vẫn tự tạo session/quay số được như account thường (`accounts/<adminId>/sessions/...`).
Khác biệt DUY NHẤT là cờ `isAdmin: true` mở khoá bảng quản lý ở trên.

## Deploy Worker (1 lần — chỉ cần làm trên MỘT máy, không phải mỗi máy)

Deploy gắn với tài khoản Cloudflare, không gắn với máy nào. **2 môi trường tách biệt hoàn toàn** (Worker
+ R2 bucket riêng, dữ liệu không lẫn vào nhau), khai báo chung 1 file `cloud/worker/wrangler.toml` qua
`[env.dev]` — không phải 2 project/2 tài khoản Cloudflare riêng.

**Bước 0 — đổi subdomain tài khoản (1 lần, làm TRÊN Cloudflare Dashboard, không phải file code)**: mặc
định Cloudflare cấp 1 subdomain ngẫu nhiên dạng 1 từ liền (vd `luckydrawstudio`) — đổi sang dạng có gạch
nối `lucky-draw-studio` cho dễ đọc, ở Dashboard → **Workers & Pages** → Overview/Account Home → mục hiện
subdomain hiện tại, có nút đổi. Lưu ý: subdomain `workers.dev` là DUY NHẤT trên toàn Cloudflare (không
chỉ riêng tài khoản bạn) — cần thử xem tên còn trống không; đổi xong ảnh hưởng URL của **mọi** Worker
trong tài khoản, không chỉ riêng project này.

| Môi trường | Worker | R2 bucket | URL | Deploy | App nào trỏ vào |
|---|---|---|---|---|---|
| **prod** (mặc định, không `--env`) | `prod` | `lucky-draw-prod` | `prod.lucky-draw-studio.workers.dev` | `npx wrangler deploy` | Bản đóng gói thật (`npm run package`) |
| **dev** | `dev` | `lucky-draw-dev` | `dev.lucky-draw-studio.workers.dev` | `npx wrangler deploy --env dev` | `npm run electron:dev` (Vite dev server) |

Tên Worker ngắn (`prod`/`dev`) vì nằm trong URL. Bucket có tiền tố project (`lucky-draw-prod`/
`lucky-draw-dev`): bucket không nằm trong URL nào (chỉ hiện ở mục R2 riêng của Dashboard, tách khỏi danh
sách Worker), tên trần `prod`/`dev` sẽ không cho biết bucket thuộc project nào nếu tài khoản có thêm
project khác. Tạo bucket: Location **Automatic**, KHÔNG chọn jurisdiction, Storage Class **Standard**
(Infrequent Access tính phí đọc + tối thiểu 30 ngày lưu — app đọc/ghi thường xuyên và tự xoá bản cũ),
để **private** (chỉ Worker truy cập qua binding `BUCKET`).

`src/pages/Login.tsx`'s `WORKER_URL` tự chọn theo `import.meta.env.DEV` (Vite tự phân biệt dev server
với production build) — KHÔNG có cờ/biến nào phải nhớ truyền tay lúc build.

Trong `cloud/worker/`:

```bash
npm install
npx wrangler login                              # mở trình duyệt, làm 1 lần

# --- Prod ---
npx wrangler r2 bucket create lucky-draw-prod   # hoặc tạo trên Dashboard; đã tồn tại (code 10004) thì bỏ qua
npx wrangler deploy                             # in ra https://prod.lucky-draw-studio.workers.dev
npx wrangler secret put ADMIN_TOKEN              # dán 1 chuỗi ngẫu nhiên dài, lưu ở trình quản lý mật khẩu

# --- Dev ---
npx wrangler r2 bucket create lucky-draw-dev
npx wrangler deploy --env dev                   # in ra https://dev.lucky-draw-studio.workers.dev
npx wrangler secret put ADMIN_TOKEN --env dev   # nên đặt KHÁC prod — không sao nếu bị lộ, chỉ ảnh hưởng dữ liệu test
```

- R2 cần bật trong Cloudflare Dashboard (bắt buộc khai thẻ thanh toán, kể cả free tier 10GB) — làm 1 lần,
  dùng chung cho cả 2 môi trường.
- Phải `deploy` TRƯỚC `secret put` — secret gắn vào 1 Worker đã tồn tại.
- Nếu subdomain `lucky-draw-studio` không đặt được (đã có người khác dùng) — đổi sang tên khác ở Bước 0,
  rồi sửa lại `WORKER_URL` trong `electron/config/cloudEnv.ts` cho khớp.

### Kích hoạt (đúng 1 lần cho MỖI môi trường, NGAY TRONG APP)

Không còn chạy `curl` bootstrap. Sau khi deploy + đặt secret `ADMIN_TOKEN`, mở app (bản dev → Worker dev,
bản đóng gói → Worker prod): màn **Activate** hiện ra → nhập Access Code (= `ADMIN_TOKEN` của môi trường
đó) + username/mật khẩu admin. prod và dev là 2 Worker/2 bucket riêng nên mỗi bên kích hoạt riêng, nên
đặt `ADMIN_TOKEN` khác nhau.

Chạy thử Worker local không cần deploy: `npm run dev` trong `cloud/worker/` với `.dev.vars` chứa
`ADMIN_TOKEN=...` (đã gitignore) — R2 giả lập nằm trong `.wrangler/state/`, URL `http://localhost:8787`.

## API Worker (`cloud/worker/src/index.ts`)

Mọi request (trừ status/activate/reset-password admin/login) gửi `Authorization: Bearer <sessionToken>`. Mọi
request gửi `X-App-Version`; request không phải GET (trừ logout/heartbeat) từ app thấp hơn
`LATEST_APP_VERSION` → **426** (xem "Ràng buộc version app").

| Method + path | Auth | Việc |
|---|---|---|
| `GET /v1/status` | — | `{activated, latestVersion, downloadUrl}` — app chọn màn Activate hay Sign in, hoặc màn "This version is out of date" nếu thấp hơn `latestVersion` |
| `POST /v1/admin/verify-access-code` | `{accessCode}` | Chỉ kiểm tra Access Code (bước 1 màn kích hoạt), không tạo gì. 401 sai mã, 409 đã kích hoạt |
| `POST /v1/admin/activate` | `{accessCode, username, password}` | Tạo admin (chỉ khi chưa kích hoạt; 401 sai Access Code, 409 đã kích hoạt) |
| `POST /v1/admin/reset-password` | `{accessCode, password}` | Đặt mật khẩu admin mới, trả `username`, nhả khoá phiên admin đang giữ |
| `POST /v1/login` | `{username, password, deviceId}` | Chiếm khoá phiên, trả `sessionToken` + `isAdmin`. 401 sai thông tin, 423 bị khoá do sai nhiều lần, 409 nếu máy khác giữ khoá còn tươi, 403 nếu bị Disable |
| `POST /v1/logout` | sessionToken | Nhả khoá (chỉ khi token còn khớp) |
| `POST /v1/heartbeat` | sessionToken | Làm mới khoá, trả lại `name`/`isAdmin` hiện tại |
| `GET /v1/sessions` | sessionToken | Mọi bản mọi session CỦA ACCOUNT ĐÓ, mới nhất trước, kèm metadata + `deleted[]` (session đã bị xoá) |
| `GET /v1/sessions/:id/head` | sessionToken | Bản mới nhất của 1 session (`version`, `sha256`) + cờ `deleted` — không tải file |
| `POST /v1/sessions/:id/delete` | sessionToken | Đánh dấu đã xoá (tombstone), KHÔNG xoá các bản đã lưu |
| `GET /v1/accounts/:id/sessions` | sessionToken (`isAdmin`) | Mọi session của 1 account: `status` (active/deleted), `deletedAt`, `lastSyncedAt`, `participantCount`, `appVersion`, `versions`, `latestSize`, `totalSize` (từ metadata bản mới nhất, không mở file; 2 lần list, không GET từng object) |
| `POST /v1/accounts/:id/restore-session` | sessionToken (`isAdmin`) | `{sessionId}` — gỡ dấu đã xoá |
| `GET /v1/objects/<sessionId>/<pushedAtMs>.db` | sessionToken | Tải 1 bản, header `X-Sha256` |
| `POST /v1/uploads` → `PUT .../parts/<n>` → `POST .../complete` / `DELETE` | sessionToken | Multipart upload. `complete` nhận `baseVersion`: cloud đã có bản khác `baseVersion` → huỷ upload, 409. Thành công trả `version` + gỡ dấu đã xoá |
| `POST /v1/accounts` | sessionToken (`isAdmin`) | Tạo account thường mới `{username, password}` |
| `GET /v1/accounts` | sessionToken (`isAdmin`) | Liệt kê mọi account |
| `POST /v1/accounts/:id/reset-password` \| `/force-logout` \| `/disable` \| `/enable` | sessionToken (`isAdmin`) | Xem bảng ở mục "Quản lý account" |

R2 layout: `accounts/<id>/account.json` (username, mật khẩu PBKDF2, isAdmin, disabled), `usernames/<username>.json`,
`admin/activated.json`, `accounts/<id>/active-session.json`,
`sessionTokens/<hash>.json`, `accounts/<id>/sessions/<sessionId>/<pushedAtMs>.db` (giữ 10 bản gần nhất
mỗi session, không đổi so với Space cũ — `pruneOldVersions()`), `accounts/<id>/deleted/<sessionId>.json`
(dấu đã xoá).

## Migration từ Space cũ

**Không có đường chuyển tự động.** Team nào đang dùng Read/Write code cũ cần được admin tạo account
mới (Settings → Accounts) với username/mật khẩu — chi phí 1 lần, đã được chủ dự án chấp nhận khi duyệt
thiết kế này. Dữ liệu từng Push lên Space cũ vẫn còn nguyên trong R2 dưới `spaces/<spaceId cũ>/` (không
tự xoá) nhưng không còn route nào đọc lại được qua app — dọn tay qua Cloudflare Dashboard nếu cần.

## File liên quan

| File | Vai trò |
|---|---|
| `cloud/worker/` | Cloudflare Worker + `wrangler.toml` (binding R2 `BUCKET`) — project riêng, `npm install` riêng |
| `electron/auth.ts` | Login/logout/heartbeat, lưu session qua `safeStorage`, quản lý account (admin) |
| `electron/config/cloudEnv.ts` | Chọn môi trường dev/prod (`WORKER_URL`) + `userData` riêng cho bản dev — import ĐẦU TIÊN của `main.ts` |
| `electron/cloudSync.ts` | `markDirty`/`syncSoon`/`syncSession`/`syncAll`/`flushDirty`/`markSessionDeleted`, `.sync-state.json`, `contentHash()`, multipart upload/download |
| `electron/db.ts` | `switchAccount()`, `listRootLooseSessionFiles()`/`importLooseFileToAccount()`, `snapshotSession()`, `listSessionFiles()`, `replaceSessionFile()`, `forkSessionAsLocalCopy()` |
| `electron/main.ts` | IPC `auth:*`/`sync:*`, `touched()` ở cuối các handler ghi dữ liệu, đồng bộ lúc đóng cửa sổ phụ, hộp thoại Wait/Quit anyway |
| `src/App.tsx` | `<RequireAuth>`: đã đăng nhập / màn Login / màn "No internet connection" |
| `src/pages/Login.tsx` | Màn đăng nhập (chỉ gửi mã, địa chỉ Worker do main process chọn) |
| `src/pages/Settings.tsx` | Bảng quản lý Accounts (chỉ admin) |
| `src/components/Sidebar.tsx` | Nút Log out dưới cùng menu trái (popup xác nhận trong app) |
| `src/components/SessionsModal.tsx` | Liệt kê + mở session của account đang login, trạng thái đồng bộ từng session, Refresh = `sync:all` |
| `src/components/ReconnectPopup.tsx` | Popup mất kết nối — chỉ dùng ở `LandingBuilderWindow.tsx`, `DataEditorWindow.tsx` (cửa sổ chính báo ở thanh trạng thái; KHÔNG ở Present) |
| `src/components/StatusBar.tsx`, `src/context/StatusContext.tsx` | Thanh trạng thái chung dưới TabBar (mục "Thanh trạng thái") |
| `electron/appVersion.ts` | Ràng buộc version app — so version, trạng thái "quá cũ", báo sang renderer |
| `src/components/TabBar.tsx`, `src/lib/syncStatus.ts` | Chấm trạng thái đồng bộ trên tab |
| `src/components/SessionConflictDialog.tsx` | Vẫn generic — chỉ kích hoạt khi có file trùng id bị copy tay vào thư mục dữ liệu |
