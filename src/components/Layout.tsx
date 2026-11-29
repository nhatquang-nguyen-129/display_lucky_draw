import { Outlet, useMatch } from "react-router-dom";
import Sidebar from "./Sidebar";
import TabBar from "./TabBar";
import { SessionProvider } from "@/context/SessionContext";
import SessionConflictDialog from "./SessionConflictDialog";
import StatusBar from "./StatusBar";
import { StatusProvider } from "@/context/StatusContext";

export default function Layout() {
  // Landing Page Builder cần toàn bộ chiều rộng/cao cho canvas 3 cột — không dùng khung
  // max-w-6xl/padding như các trang form/bảng còn lại.
  const isFullBleed = useMatch("/landing");
  // Participants cần freeze thanh header (Data Editor/Import/Delete all) — trang tự chiếm đủ chiều
  // cao còn lại của main, chỉ bảng preview bên trong mới scroll (dọc lẫn ngang).
  const isFullHeight = useMatch("/participants");

  return (
    <SessionProvider>
      <StatusProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden">
        <TabBar />
        {/* Thanh trạng thái chung: thông báo thao tác, mất mạng, app quá cũ, đồng bộ cloud — xem StatusBar.tsx.
            Thay cho popup ReconnectPopup ở cửa sổ chính (Builder/Data Editor vẫn dùng popup). */}
        <StatusBar />
        <div className="flex flex-1 overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-y-auto bg-base-950">
            {isFullBleed ? (
              <div className="h-full px-4 py-4">
                <Outlet />
              </div>
            ) : isFullHeight ? (
              <div className="mx-auto flex h-full max-w-6xl flex-col px-8 pb-8 pt-4">
                <Outlet />
              </div>
            ) : (
              <div className="mx-auto max-w-6xl px-8 pb-8 pt-4">
                <Outlet />
              </div>
            )}
          </main>
        </div>
      </div>
      <SessionConflictDialog />
      </StatusProvider>
    </SessionProvider>
  );
}
