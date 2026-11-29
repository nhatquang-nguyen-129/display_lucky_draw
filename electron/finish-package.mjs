// Bước cuối của "npm run package", chạy sau electron-builder trên đúng hệ điều hành đang build:
//   - Windows: CHỈ phát hành bản cài đặt (…-Setup.exe, electron-builder tự tạo) — từ 2.2.0 KHÔNG còn bản
//              portable (zip/thư mục giải nén sẵn): mỗi máy chỉ có đúng 1 app, cài Setup bản mới = cập nhật
//              đè lên bản cũ. Script chỉ xuất README.txt đi kèm.
//   - macOS:   ký ad-hoc "Lucky Draw Studio.app" (codesign) rồi nén thành "<productName>-<version>-mac.zip"
//              bằng ditto (giữ đúng symlink/metadata của .app bundle — zip thường làm hỏng bundle). Người
//              nhận giải nén rồi KÉO .app VÀO Applications (kéo đè bản cũ = cập nhật).
// Không thêm dependency. Xem docs/deploy/release.md, docs/deploy/installer.md.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const productName = pkg.build.productName;
const releaseDir = join(root, pkg.build.directories.output);

function fail(message) {
  console.error(`finish-package: ${message}`);
  process.exit(1);
}

function run(cmd, args) {
  execFileSync(cmd, args, { cwd: releaseDir, stdio: "inherit" });
}

if (process.platform === "win32") {
  const setup = join(releaseDir, `${productName}-${pkg.version}-Setup.exe`);
  if (!existsSync(setup)) fail(`không thấy ${setup} — electron-builder chưa tạo được bản cài đặt`);
  console.log(`finish-package: ${setup}`);
} else if (process.platform === "darwin") {
  // electron-builder đặt tên thư mục output theo arch: mac-universal / mac-arm64 / mac (x64).
  const srcDirName = ["mac-universal", "mac-arm64", "mac"].find((d) => existsSync(join(releaseDir, d, `${productName}.app`)));
  if (!srcDirName) fail(`không thấy release/mac-*/${productName}.app — chạy electron-builder trước`);

  // Ký ad-hoc TOÀN BỘ bundle (không cần Apple Developer ID). Không ký/chữ ký hỏng → máy khác báo
  // "is damaged" không có nút mở; ký ad-hoc → chỉ báo "chưa xác minh" + có "Open Anyway".
  const appPath = join(releaseDir, srcDirName, `${productName}.app`);
  run("codesign", ["--force", "--deep", "--sign", "-", appPath]);
  run("codesign", ["--verify", "--deep", "--strict", appPath]);

  // Nén ĐÚNG .app (không thư mục mẹ, không data/) — giải nén ra 1 "Lucky Draw Studio.app" để kéo vào Applications.
  const zipName = `${productName}-${pkg.version}-mac.zip`;
  rmSync(join(releaseDir, zipName), { force: true });
  run("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", join(srcDirName, `${productName}.app`), zipName]);
  console.log(`finish-package: ${join(releaseDir, zipName)}`);
} else {
  console.log("finish-package: bỏ qua (chỉ hỗ trợ Windows/macOS)");
}

// README.txt hướng dẫn nhanh cho người nhận file — nguồn ở assets/distribution/README.txt (release/ bị xoá
// và sinh lại mỗi lần build nên không sửa tay ở đó). Điền version, CRLF + BOM để Notepad mọi bản
// Windows hiện đúng tiếng Việt.
const readmeSrc = join(root, "assets", "distribution", "README.txt");
if (existsSync(readmeSrc)) {
  const text = readFileSync(readmeSrc, "utf8").replace(/\{\{version\}\}/g, pkg.version).replace(/\r?\n/g, "\r\n");
  writeFileSync(join(releaseDir, "README.txt"), "﻿" + text, "utf8");
  console.log(`finish-package: ${join(releaseDir, "README.txt")}`);
}
