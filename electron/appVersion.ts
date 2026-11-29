/**
 * Ràng buộc version app — TUYỆT ĐỐI: Worker lưu `LATEST_APP_VERSION` (biến trên Dashboard), app thấp hơn
 * bản đó bị chặn ngay màn đầu tiên (trước cả Login) và Worker từ chối mọi thao tác ghi (HTTP 426). Mục đích:
 * không bao giờ có 2 bản app khác nhau cùng ghi lên 1 account (bản cũ có thể âm thầm làm mất dữ liệu của bản
 * mới, vd Builder cũ lọc bỏ component nó không biết rồi Save). Xem docs/architecture/cloud-sync.md mục
 * "Ràng buộc version app".
 *
 * Module này chỉ giữ trạng thái + so sánh; auth.ts (lúc mở app) và cloudSync.ts (nhận 426 giữa phiên) báo
 * vào đây, main.ts chuyển sự kiện sang renderer.
 */
import { app } from "electron";

export const APP_VERSION_HEADER = "X-App-Version";
export const DEFAULT_DOWNLOAD_URL = "https://github.com/nhatquang-nguyen-129/display_lucky_draw/releases/latest";

export interface OutdatedInfo {
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
}

function parseVersion(v: string): number[] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** true nếu `current` thấp hơn `latest`. Bản CAO hơn (vd quên tăng biến trên Worker) không bị chặn. */
export function isOlder(current: string, latest: string): boolean {
  const c = parseVersion(current);
  const l = parseVersion(latest);
  if (!c || !l) return false;
  for (let i = 0; i < 3; i++) if (c[i] !== l[i]) return c[i] < l[i];
  return false;
}

let outdated: OutdatedInfo | null = null;
let listener: ((info: OutdatedInfo) => void) | null = null;

export function getOutdated(): OutdatedInfo | null {
  return outdated;
}

export function onOutdated(cb: (info: OutdatedInfo) => void) {
  listener = cb;
}

/** Ghi nhận version mới nhất Worker báo về (`/v1/status` lúc mở app, hoặc body lỗi 426 giữa phiên). */
export function reportLatest(latestVersion: string | null | undefined, downloadUrl?: string | null): OutdatedInfo | null {
  const current = app.getVersion();
  if (!latestVersion || !isOlder(current, latestVersion)) {
    // Worker không còn đòi bản cao hơn (vd hạ/xoá biến LATEST_APP_VERSION) — bỏ chặn, "Check again" vào được.
    outdated = null;
    return null;
  }
  outdated = { currentVersion: current, latestVersion, downloadUrl: downloadUrl || DEFAULT_DOWNLOAD_URL };
  // Báo MỌI lần (không chỉ lần đầu) — cửa sổ chính có thể vừa tải lại (StatusBar mount sau lần báo trước),
  // mỗi lần đồng bộ bị 426 là 1 cơ hội hiện lại cảnh báo. Renderer set cùng giá trị nên không tốn gì.
  listener?.(outdated);
  return outdated;
}
