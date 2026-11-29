import { useRef } from "react";
import { ImageProps } from "@/lib/landing/types";
import DrawCycleFields from "./DrawCycleFields";

interface ImagePanelProps {
  props: ImageProps;
  onChange: (patch: Partial<ImageProps>) => void;
}

const fieldClass =
  "w-full rounded border border-base-700 bg-base-800 px-2 py-1 text-xs text-base-100 outline-none focus:border-gold-500";
const labelClass = "mb-1 block text-[10px] uppercase tracking-wide text-base-500";
const groupLabelClass = "text-[10px] font-semibold uppercase tracking-wide text-base-400";

// "Interactions with Draw" dùng chung DrawCycleFields.tsx với TextPanel.tsx (xem doc-comment ở đó) —
// Image là 1 ảnh TĨNH do người dùng tự đặt, không đổi theo từng lượt quay, hợp với model Idle/Draw/
// Redraw x Appearance chung. "Interactions with Draw" mặc định TẮT (checkbox "Trigger with Draw") —
// Image vẫn TĨNH/luôn hiện như cũ trừ khi CHỦ ĐỘNG bật, giữ nguyên hành vi mọi landing đã lưu trước
// khi có tính năng này (xem ImageView.tsx). Cho chọn đủ 4 giá trị Appearance (Appear/Disappear/Dim/
// Blur) giống BackgroundPanel.tsx — Text/Winner Name vẫn chỉ Appear/Disappear.
export default function ImagePanel({ props, onChange }: ImagePanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File) {
    if (file.type !== "image/png") return;
    const reader = new FileReader();
    reader.onload = () => onChange({ srcDataUrl: reader.result as string, fileName: file.name });
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <span className={groupLabelClass}>Basic options</span>
        <div>
          <label className={labelClass}>Source</label>
          {/* Input file thật ẩn đi — nút bấm bên dưới chỉ trigger `.click()` của nó, cùng khung bấm
              hiện tên file y hệt VideoPanel.tsx's Source (không còn input file thô + nút Remove riêng).
              Reset value sau mỗi lần chọn để chọn lại ĐÚNG file cũ vẫn bắn lại onChange. */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = "";
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            title={props.fileName ?? undefined}
            className="w-full truncate rounded border border-base-700 bg-base-800 px-2 py-1 text-left text-xs text-base-100 hover:border-gold-500"
          >
            {props.fileName ?? (props.srcDataUrl ? "Image selected" : "Choose image…")}
          </button>
        </div>
        <div>
          <label className={labelClass}>Border radius</label>
          <input
            type="number"
            className={fieldClass}
            value={props.borderRadius}
            onChange={(e) => onChange({ borderRadius: Number(e.target.value) })}
          />
        </div>
      </div>

      <div className="h-px bg-base-800" />

      <DrawCycleFields props={props} onChange={onChange} allowedStates={["appear", "disappear", "dim", "blur"]} />
    </div>
  );
}
