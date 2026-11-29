import { ReactNode, createContext, useCallback, useContext, useRef, useState } from "react";

// Thông báo thao tác của cửa sổ chính — hiện ở StatusBar ngay dưới TabBar (1 dòng duy nhất, 1 chấm tín
// hiệu), KHÔNG tự vẽ khung thông báo riêng trong từng trang nữa (nhiều chỗ hiện cùng lúc làm người dùng
// rối). Lỗi gắn với 1 form/popup cụ thể (vd sai mật khẩu trong popup) vẫn hiện tại chỗ.
//
// Thay đổi dữ liệu session (prize, participant, landing, quay số...) KHÔNG đi qua đây — StatusBar tự báo
// "có thay đổi đang đồng bộ" theo trạng thái đồng bộ của tab, không nói cụ thể đổi gì. Chỉ dùng notify cho
// thứ KHÔNG thuộc dữ liệu session:
//  - "success" — thao tác đã xong TRÊN CLOUD ngay (vd admin tạo account — gọi thẳng Worker) → xanh.
//  - "error"   — lỗi (vd import participant lỗi) → đỏ.
// Nguyên tắc chữ (chốt với chủ dự án): mọi trạng thái là 1 câu trọn vẹn, KHÔNG dùng dấu gạch nối "—".
export type StatusKind = "success" | "error";

export interface StatusMessage {
  id: number;
  text: string;
  kind: StatusKind;
}

interface StatusContextValue {
  message: StatusMessage | null;
  notify: (text: string | null | undefined, kind?: StatusKind) => void;
  dismiss: (id?: number) => void;
}

const StatusContext = createContext<StatusContextValue | null>(null);

const AUTO_HIDE_MS: Record<StatusKind, number> = { success: 6_000, error: 12_000 };

export function StatusProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<StatusMessage | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  // `dismiss(id)` chỉ ẩn nếu đúng thông báo đó còn đang hiện (không xoá nhầm thông báo mới hơn).
  const dismiss = useCallback((id?: number) => {
    setMessage((m) => (id === undefined || m?.id === id ? null : m));
  }, []);

  // `notify(null)` = không làm gì (cho phép giữ các chỗ gọi kiểu setError(null) cũ).
  const notify = useCallback((text: string | null | undefined, kind: StatusKind = "success") => {
    if (!text) return;
    if (timer.current) clearTimeout(timer.current);
    const id = ++seq.current;
    setMessage({ id, text, kind });
    timer.current = setTimeout(() => setMessage((m) => (m?.id === id ? null : m)), AUTO_HIDE_MS[kind]);
  }, []);

  return <StatusContext.Provider value={{ message, notify, dismiss }}>{children}</StatusContext.Provider>;
}

export function useStatus(): StatusContextValue {
  const ctx = useContext(StatusContext);
  if (!ctx) throw new Error("useStatus must be used inside <StatusProvider> (Layout.tsx)");
  return ctx;
}
