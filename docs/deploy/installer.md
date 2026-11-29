# Installer — định dạng phân phối DUY NHẤT (từ 2.2.0)

> **Trạng thái**
> - **Windows**: `…-Setup.exe` (NSIS) là file phát hành duy nhất. Cài bản mới = cập nhật đè bản cũ.
> - **macOS**: không có file cài đặt riêng. `…-mac.zip` chỉ chứa `Lucky Draw Studio.app`, "cài đặt" = kéo
>   `.app` vào Applications (kéo bản mới đè lên = cập nhật). Chưa test trên Mac từ khi bỏ bản portable.

Build, test, phát hành, xử lý lỗi: [release.md](./release.md). Bản portable (thư mục giải nén chạy thẳng,
`data/` cạnh exe) đã NGỪNG từ 2.2.0 — [portable.md](./portable.md) chỉ còn là tài liệu lịch sử + phần ký số
macOS vẫn dùng.

## 1. Triết lý thiết kế

### Vì sao chỉ còn bản cài đặt

Chủ dự án chốt (2026-11-29): **mỗi máy chỉ có ĐÚNG 1 app**. Trước đây mọi người tải bản portable tự do, mỗi
lần 1 thư mục mới → trên 1 máy có nhiều bản cũ/mới lẫn lộn, dễ mở nhầm bản cũ thiếu tính năng (đi kèm ràng
buộc version tuyệt đối, xem [cloud-sync.md → Ràng buộc version app](../architecture/cloud-sync.md#ràng-buộc-version-app--tuyệt-đối-electronappversionts)).
Từ khi có account + đồng bộ cloud, lý do chính của bản portable (mang dữ liệu theo USB) cũng không còn —
dữ liệu đã nằm trên cloud của account, đăng nhập ở máy nào cũng có.

### Nguyên tắc

1. **Cài bản mới = cập nhật, không cài thêm.** NSIS nhận ra app đã cài qua `build.appId`, cài đè đúng thư
   mục cũ, giữ shortcut; app đang mở thì trình cài đặt nhắc đóng trước.
2. **Dữ liệu tách khỏi app.** App nằm ở thư mục cài đặt, dữ liệu luôn ở `<userData>/data/` (`userData` =
   `…/lucky-draw-app/`) — mọi bản (dev, Setup, macOS) đều vậy, không còn vị trí nào khác. Cập nhật hay gỡ
   cài đặt đều **không đụng tới dữ liệu**. Hệ quả trên máy dev: bản cài đặt và bản dev dùng CHUNG thư mục
   dữ liệu gốc (nhưng bản dev dùng `userData` riêng `lucky-draw-app-dev` cho phiên đăng nhập, xem
   `electron/config/cloudEnv.ts`).
3. **Không cần quyền Admin theo mặc định** (Windows cài cho riêng người dùng hiện tại).
4. Chặn mở 2 app cùng lúc, đóng DB khi thoát, đóng cửa sổ cuối là thoát (cả trên Mac).

## 2. Thực thi kỹ thuật

### Thư mục dữ liệu — `electron/db.ts`

`ROOT_DATA_DIR = <userData>/data/`, cố định. Không còn nhận biết "bản thư mục" (trước 2.2.0:
`folderBuildBaseDir()` đặt `data/` cạnh exe/`.app` nếu không phải bản cài, kèm kiểm tra chạy từ thư mục
tạm/App Translocation — đã bỏ hết). Lỡ chạy 1 bản giải nén cũ hay `release\win-unpacked\` thì dữ liệu vẫn
vào đúng `userData`, không rải rác thêm chỗ nào.

### Vì sao thư mục dữ liệu tên `lucky-draw-app`, không phải `Lucky Draw Studio`

`userData` của Electron lấy theo tên app lúc được đọc lần đầu. `db.ts` đọc nó ngay khi main process
nạp module, TRƯỚC `app.setName("Lucky Draw Studio")` trong `main.ts`, và `package.json` không có
`productName` ở cấp gốc, nên tên là `name` = `lucky-draw-app`. Đổi tên thư mục này sẽ làm người dùng
cũ "mất" dữ liệu (app đọc thư mục `data/` rỗng ở chỗ mới), nên nếu muốn đổi phải kèm migration copy các
file session cũ sang.

### `appId` — TUYỆT ĐỐI không đổi

`package.json` → `build.appId` (trông như giá trị mẫu `com.yourcompany.luckydraw` nhưng đã phát cho người
dùng) là thứ NSIS dùng để nhận ra bản đã cài. Đổi `appId` thì Setup bản mới bị coi là app khác: không cài
đè, ra 2 mục trong Settings → Apps — phá đúng nguyên tắc "mỗi máy 1 app". (Không ảnh hưởng thư mục dữ
liệu — xem mục trên.)

### Cấu hình NSIS (`package.json` → `build.nsis`)

```json
"nsis": {
  "oneClick": false,
  "allowToChangeInstallationDirectory": true,
  "createDesktopShortcut": true,
  "artifactName": "${productName}-${version}-Setup.exe"
}
```

- `oneClick: false`: trình cài đặt có giao diện từng bước, không cài âm thầm 1-click, người dùng biết
  rõ đang cài gì vào đâu.
- `perMachine` không đặt (mặc định `false`): có màn hình chọn **Only for me** (mặc định) hoặc
  **Anyone who uses this computer**.
- `allowToChangeInstallationDirectory: true`: có màn hình chọn thư mục cài. Lần cập nhật sau NSIS tự đề
  xuất đúng thư mục đã cài lần trước (lưu trong registry).
- `createDesktopShortcut: true`: tạo shortcut ngoài Desktop, ngoài Start Menu.
- Không bật `deleteAppDataOnUninstall`: gỡ cài đặt KHÔNG xoá dữ liệu.

### Đóng gói — `electron/finish-package.mjs`

Chạy sau electron-builder trong `npm run package`: Windows chỉ kiểm tra có `…-Setup.exe` (không còn nén
zip/giải nén sẵn); macOS ký ad-hoc `.app` rồi nén thành `…-mac.zip` (chỉ chứa `.app`, không thư mục mẹ,
không `data/`); cả 2 xuất `README.txt` (nguồn `assets/distribution/README.txt`).

## 3. Khác biệt Windows / macOS

| | Windows | macOS |
|---|---|---|
| File phân phối | `…-Setup.exe` (NSIS, x64, ~85 MB) | `…-mac.zip` chứa `Lucky Draw Studio.app` |
| Cách cài | Chạy Setup.exe, trình cài đặt từng bước | Giải nén, kéo `Lucky Draw Studio.app` vào Applications |
| App nằm ở | `%LOCALAPPDATA%\Programs\Lucky Draw Studio` (Only for me) hoặc `C:\Program Files\Lucky Draw Studio` (Anyone) | `/Applications` hoặc `~/Applications` |
| Cần Admin | Chỉ khi chọn "Anyone who uses this computer" | Tuỳ quyền ghi vào `/Applications` |
| Dữ liệu | `%APPDATA%\lucky-draw-app\data\` | `~/Library/Application Support/lucky-draw-app/data/` |
| Mở app | Start Menu, shortcut Desktop | Launchpad, Applications |
| Cảnh báo lần đầu | SmartScreen: **More info → Run anyway** | AMFI chặn hẳn chữ ký ad-hoc → ký lại bằng Apple Development ([portable.md → Ký số](./portable.md#ký-số-code-signing)); sau đó Gatekeeper **Open Anyway** |
| Cập nhật | Chạy Setup bản mới, cài đè | Kéo `.app` bản mới vào Applications → **Replace** |
| Gỡ | Settings → Apps → Lucky Draw Studio → Uninstall | Kéo app từ Applications vào Trash |

Chung cả 2: dữ liệu **mỗi user hệ điều hành một bản riêng**, sau khi đăng nhập nằm trong
`data/accounts/<accountId>/` và đồng bộ với cloud. Cập nhật hay gỡ đều **giữ nguyên dữ liệu**; muốn dọn sạch
thì tự xoá thư mục `lucky-draw-app` (dữ liệu đã đồng bộ vẫn còn trên cloud, đăng nhập lại là tải về).

### Windows — các bước cài / cập nhật

1. Chạy `Lucky Draw Studio-<version>-Setup.exe`. SmartScreen lần đầu (app chưa ký số): **More info →
   Run anyway**.
2. Chọn chế độ cài (lần cập nhật sau giữ nguyên lựa chọn cũ):

   | Lựa chọn | Thư mục cài mặc định | Cần Admin |
   |---|---|---|
   | **Only for me** (mặc định) | `%LOCALAPPDATA%\Programs\Lucky Draw Studio` | Không |
   | Anyone who uses this computer | `C:\Program Files\Lucky Draw Studio` | Có |

3. Chọn thư mục cài (hoặc giữ mặc định) → Install → Finish.
4. Mở app từ Start Menu hoặc shortcut ngoài Desktop.

Dù cài ở chế độ nào, dữ liệu vẫn ở `%APPDATA%\lucky-draw-app\data\` của user đang chạy app.

### macOS — các bước cài / cập nhật

Không build `.dmg`: `.dmg` chỉ là 1 ổ đĩa ảo để người dùng kéo app vào Applications, cho ra kết quả y hệt
cách dưới mà thêm 1 bước build/phân phối. Có thể thêm target `dmg` sau nếu cần.

1. Giải nén `Lucky Draw Studio-<version>-mac.zip` → ra `Lucky Draw Studio.app`.
2. Kéo `Lucky Draw Studio.app` vào **Applications** (đã có bản cũ: chọn **Replace**).
3. Mở từ Launchpad/Applications. `.app` ký ad-hoc bị **AMFI chặn** trên Mac không phải máy build — phải ký
   lại bằng chứng chỉ Apple Development trên chính máy đó trước (xem
   [portable.md → Ký số](./portable.md#cách-chạy-được-miễn-phí--ký-bằng-chứng-chỉ-apple-development-từng-máy)).

## 4. Chuyển từ bản portable cũ (≤ 2.1.0) sang bản cài đặt

1. Mở bản portable cũ, đăng nhập, đợi đồng bộ xong (thanh trạng thái/tab không còn báo đang đồng bộ) rồi tắt
   app. Nếu bản cũ đã bị chặn version (không đăng nhập được) thì dữ liệu đã đồng bộ trước đó vẫn còn trên
   cloud; phần chưa kịp đồng bộ còn trong `data\` của thư mục portable.
2. Xoá thư mục portable (`Lucky Draw Studio\` giải nén từ zip).
3. Cài `…-Setup.exe`, đăng nhập — session tự tải về từ cloud.
