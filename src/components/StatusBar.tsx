import { useEffect, useRef, useState } from "react";
import { OutdatedInfo, SyncStatus } from "@/types";
import { useSession } from "@/context/SessionContext";
import { useStatus } from "@/context/StatusContext";
import { useSyncStatuses } from "@/lib/syncStatus";

// Thanh trạng thái CHUNG của cửa sổ chính — ngay dưới TabBar, trên mọi trang thao tác (Layout.tsx). ĐÚNG 1
// dòng + 1 chấm tín hiệu, màu chấm theo trạng thái CLOUD (chốt với chủ dự án):
//   xám  — trung tính, hoặc đã lưu trên máy nhưng đang chờ/đang đồng bộ lên cloud
//   xanh — CHỈ khi cloud đã nhận xong
//   đỏ   — mọi lỗi: app quá cũ, mất kết nối, đồng bộ lỗi, thao tác lỗi
// KHÔNG nói cụ thể đang đổi gì (Prize/Participant/Landing...): mọi thay đổi ở bất kỳ đâu đều chỉ là "có thay
// đổi" — thanh tự suy ra từ trạng thái đồng bộ của tab đang mở (electron/cloudSync.ts), các trang không cần
// báo gì. Mỗi trạng thái là 1 câu trọn vẹn, KHÔNG dùng dấu gạch nối "—".
// Thứ tự ưu tiên (chỉ hiện 1 thứ): app quá cũ > mất kết nối > thông báo từ trang (useStatus().notify — lỗi
// import, thao tác admin) > trạng thái đồng bộ của tab > "Ready".
// Builder/Data Editor là cửa sổ riêng, không có thanh này (vẫn dùng ReconnectPopup) — nhưng thay đổi ở đó vẫn
// hiện ở đây vì cùng session.
type Tone = "neutral" | "ok" | "error";

const GREEN_HOLD_MS = 5_000; // báo xanh xong giữ chừng này rồi về "Ready"

export default function StatusBar() {
  const { activeSessionId } = useSession();
  const { message, dismiss } = useStatus();
  const syncStatuses = useSyncStatuses();
  const [offline, setOffline] = useState(false);
  const [outdated, setOutdated] = useState<OutdatedInfo | null>(null);
  const [justSynced, setJustSynced] = useState(false);
  const sync: SyncStatus | undefined = activeSessionId ? syncStatuses[activeSessionId] : undefined;

  useEffect(() => {
    const offConn = window.api.auth.onConnectivityChange(setOffline);
    const offOutdated = window.api.auth.onOutdated(setOutdated);
    return () => {
      offConn();
      offOutdated();
    };
  }, []);

  // Báo xanh đúng lúc tab vừa chuyển từ "có thay đổi/đang đồng bộ" sang "đã lên cloud" — không báo xanh khi
  // chỉ chuyển tab (so sánh theo từng session, đổi tab là bắt đầu lại).
  const prev = useRef<{ sessionId: string | null; sync: SyncStatus | undefined }>({ sessionId: null, sync: undefined });
  useEffect(() => {
    const p = prev.current;
    prev.current = { sessionId: activeSessionId, sync };
    if (p.sessionId !== activeSessionId) {
      setJustSynced(false);
      return;
    }
    if (sync === "synced" && (p.sync === "dirty" || p.sync === "syncing")) {
      setJustSynced(true);
      const t = setTimeout(() => setJustSynced(false), GREEN_HOLD_MS);
      return () => clearTimeout(t);
    }
    if (sync !== "synced") setJustSynced(false);
  }, [activeSessionId, sync]);

  let tone: Tone = "neutral";
  let text: string;
  let action: { label: string; onClick: () => void } | null = null;
  let closable = false;

  if (outdated) {
    tone = "error";
    text = "This version is out of date, so please install the latest version.";
    action = { label: "Download", onClick: () => void window.api.shell.openExternal(outdated.downloadUrl) };
  } else if (offline) {
    tone = "error";
    text = "Connection lost and waiting to reconnect...";
  } else if (message) {
    tone = message.kind === "error" ? "error" : "ok";
    text = message.text;
    closable = true;
  } else if (sync === "error") {
    tone = "error";
    text = "Sync failed and is retrying automatically...";
  } else if (sync === "dirty" || sync === "syncing") {
    text = "Changes are syncing to the cloud...";
  } else if (justSynced) {
    tone = "ok";
    text = "All changes are synced to the cloud.";
  } else {
    text = "Ready";
  }

  const dot = { neutral: "bg-base-600", ok: "bg-teal-500", error: "bg-danger-500" }[tone];
  const color = { neutral: "text-base-400", ok: "text-teal-600", error: "text-danger-500" }[tone];

  return (
    <div className={`flex h-8 shrink-0 items-center gap-2 border-b border-base-800 bg-base-900 px-4 text-xs ${color}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0 truncate" title={text}>
        {text}
      </span>
      {action && (
        <button onClick={action.onClick} className="shrink-0 rounded border border-danger-500/40 px-2 py-0.5 font-medium hover:bg-danger-500/10">
          {action.label}
        </button>
      )}
      {closable && message && (
        <button onClick={() => dismiss(message.id)} title="Dismiss" className="shrink-0 opacity-60 hover:opacity-100">
          ×
        </button>
      )}
    </div>
  );
}
