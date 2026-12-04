import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import Modal from "./Modal";
import Button from "./Button";
import { EligibilityOperator, Prize } from "@/types";

interface PrizeFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  sessionId: string;
  editing: Prize | null; // null = thêm mới, có giá trị = đang sửa giải này
}

// Cố định danh sách — trước đây cho gõ tự do (datalist gợi ý), giờ CHỈ CHỌN trong 5 mức này để tên
// category nhất quán giữa các giải (tránh gõ lệch chữ ra nhiều "category" khác nhau cho cùng 1 ý).
const CATEGORY_OPTIONS = ["Grand Prize", "First Prize", "Second Prize", "Third Prize", "Consolation Prize"];

// Bộ operator cơ bản cho Eligibility — KHÔNG có Between/Date như Google Sheets (participant data không
// có kiểu Date riêng, Between cần thêm 1 ô value, đi ngược nguyên tắc "1 điều kiện, tối giản cho end
// user"). gt/gte/lt/lte luôn so số; eq/neq so số nếu cả 2 bên parse được, không thì so chuỗi — xem
// evaluateEligibility ở electron/participantFields.ts (bản sao dùng cho preview tại chỗ bên dưới).
const OPERATOR_OPTIONS: { value: EligibilityOperator; label: string; needsValue: boolean }[] = [
  { value: "gte", label: "Greater than or equal to", needsValue: true },
  { value: "gt", label: "Greater than", needsValue: true },
  { value: "lte", label: "Less than or equal to", needsValue: true },
  { value: "lt", label: "Less than", needsValue: true },
  { value: "eq", label: "Is equal to", needsValue: true },
  { value: "neq", label: "Is not equal to", needsValue: true },
  { value: "not_empty", label: "Is not empty", needsValue: false },
  { value: "empty", label: "Is empty", needsValue: false },
];

function evaluateEligibilityPreview(raw: string, operator: EligibilityOperator, value: string): boolean {
  const trimmedRaw = raw.trim();
  if (operator === "empty") return trimmedRaw === "";
  if (operator === "not_empty") return trimmedRaw !== "";
  if (operator === "gt" || operator === "gte" || operator === "lt" || operator === "lte") {
    const rawNum = Number(trimmedRaw);
    const valueNum = Number(value);
    if (trimmedRaw === "" || Number.isNaN(rawNum) || Number.isNaN(valueNum)) return false;
    if (operator === "gt") return rawNum > valueNum;
    if (operator === "gte") return rawNum >= valueNum;
    if (operator === "lt") return rawNum < valueNum;
    return rawNum <= valueNum;
  }
  const rawNum = Number(trimmedRaw);
  const valueNum = Number(value);
  const isEqual =
    trimmedRaw !== "" && !Number.isNaN(rawNum) && !Number.isNaN(valueNum)
      ? rawNum === valueNum
      : trimmedRaw.toLowerCase() === value.trim().toLowerCase();
  return operator === "eq" ? isEqual : !isEqual;
}

const DEFAULT_FORM = {
  name: "",
  category: "",
  quantity: 1,
  weight: 1,
  allowDuplicateWithOtherPrizes: false,
  allowDuplicateWithSamePrize: false,
  maxWinCount: 1,
  eligibilityEnabled: false, // tắt = không giới hạn, mọi participant active đều đủ điều kiện
  eligibilityColumn: "",
  eligibilityOperator: "gte" as EligibilityOperator,
  eligibilityValue: "",
};

export default function PrizeFormModal({
  open,
  onClose,
  onSaved,
  sessionId,
  editing,
}: PrizeFormModalProps) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [displayImage, setDisplayImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [participants, setParticipants] = useState<{ extra_data: string | null }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setForm({
        name: editing.name,
        category: editing.category ?? "",
        quantity: editing.quantity,
        weight: editing.weight,
        allowDuplicateWithOtherPrizes: !!editing.allow_duplicate_with_other_prizes,
        allowDuplicateWithSamePrize: !!editing.allow_duplicate_with_same_prize,
        maxWinCount: editing.max_win_count,
        eligibilityEnabled: !!editing.eligibility_column,
        eligibilityColumn: editing.eligibility_column ?? "",
        eligibilityOperator: editing.eligibility_operator ?? "gte",
        eligibilityValue: editing.eligibility_value ?? "",
      });
      setDisplayImage(editing.display_image);
    } else {
      setForm(DEFAULT_FORM);
      setDisplayImage(null);
    }
    setImageError(null);
    setError(null);
  }, [open, editing]);

  // Danh sách cột optional (extra_data) để chọn cho Eligibility — chỉ cần đọc, không cần đồng bộ
  // real-time như Builder (modal mở lại là load lại).
  useEffect(() => {
    if (!open) return;
    window.api.participants.list(sessionId).then(setParticipants).catch(() => setParticipants([]));
  }, [open, sessionId]);

  const extraColumns = useMemo(() => {
    const keys = new Set<string>();
    participants.forEach((p) => {
      if (!p.extra_data) return;
      try {
        const extra = JSON.parse(p.extra_data) as Record<string, string>;
        Object.keys(extra).forEach((k) => keys.add(k));
      } catch {
        // extra_data hỏng ở dòng này — bỏ qua
      }
    });
    return Array.from(keys).sort();
  }, [participants]);

  const eligibilityNeedsValue = OPERATOR_OPTIONS.find((o) => o.value === form.eligibilityOperator)?.needsValue ?? true;

  const eligibleCount = useMemo(() => {
    if (!form.eligibilityEnabled || !form.eligibilityColumn) return null;
    if (eligibilityNeedsValue && form.eligibilityValue.trim() === "") return null;
    return participants.filter((p) => {
      if (!p.extra_data) return false;
      try {
        const extra = JSON.parse(p.extra_data) as Record<string, string>;
        const raw = extra[form.eligibilityColumn] ?? "";
        return evaluateEligibilityPreview(raw, form.eligibilityOperator, form.eligibilityValue);
      } catch {
        return false;
      }
    }).length;
  }, [
    participants,
    form.eligibilityEnabled,
    form.eligibilityColumn,
    form.eligibilityOperator,
    form.eligibilityValue,
    eligibilityNeedsValue,
  ]);

  // Số lượt còn lại SAU khi lưu — cùng công thức với prizes:update trong main.ts (cộng/trừ đúng phần
  // chênh lệch quantity vào remaining, không cho âm). Prize mới thì remaining = quantity vừa nhập.
  const remainingAfterSave = editing
    ? Math.max(0, editing.remaining + (form.quantity - editing.quantity))
    : form.quantity;

  // Chỉ chặn khi rule làm 0 participant đủ điều kiện NGAY LÚC LƯU và prize vẫn còn lượt để quay — hết
  // người đủ điều kiện giữa chừng lúc đang quay ở Present Mode là chuyện khác (drawEngine tự xử lý
  // riêng, không liên quan validation này).
  const eligibilityBlocksDraw =
    form.eligibilityEnabled && eligibleCount === 0 && remainingAfterSave > 0;

  function handleImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "image/png") {
      setImageError("Only PNG files are supported at the moment — choose a different file.");
      e.target.value = "";
      return;
    }
    setImageError(null);
    const reader = new FileReader();
    reader.onload = () => setDisplayImage(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function handleSubmit() {
    setError(null);
    const trimmedName = form.name.trim();

    if (!displayImage) {
      setError("Prize image is required.");
      return;
    }
    if (!trimmedName) {
      setError("Prize name is required.");
      return;
    }
    if (form.quantity < 0) {
      setError("Quantity can't be negative.");
      return;
    }
    if (form.weight <= 0) {
      setError("Weight must be greater than 0.");
      return;
    }
    if (form.allowDuplicateWithSamePrize && form.maxWinCount < 1) {
      setError("Max win count must be at least 1.");
      return;
    }
    if (form.eligibilityEnabled && !form.eligibilityColumn) {
      setError("Select a participant column for eligibility.");
      return;
    }
    if (form.eligibilityEnabled && eligibilityNeedsValue && form.eligibilityValue.trim() === "") {
      setError("Enter a value for the eligibility rule.");
      return;
    }
    if (eligibilityBlocksDraw) {
      setError("No participant currently qualifies for this rule.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        sessionId,
        name: trimmedName,
        category: form.category.trim() || undefined,
        // Không còn field "Status" riêng để tự tay ẩn/hiện nữa — quantity = 0 (nay cho phép nhập, xem
        // field Quantity bên dưới) đã đủ để loại giải khỏi lượt quay (drawEngine lọc theo
        // remaining > 0, remaining luôn khởi tạo = quantity), không cần thêm 1 cờ status độc lập nữa.
        // Luôn gửi "active" — giải nào lỡ có status "inactive" từ trước bản này (khi field còn tồn
        // tại) sẽ tự trở lại "active" ngay lần lưu tiếp theo qua form này.
        status: "active",
        quantity: form.quantity,
        weight: form.weight,
        allowDuplicateWithOtherPrizes: form.allowDuplicateWithOtherPrizes,
        allowDuplicateWithSamePrize: form.allowDuplicateWithSamePrize,
        maxWinCount: form.allowDuplicateWithSamePrize ? form.maxWinCount : 1,
        displayImage,
        eligibilityColumn: form.eligibilityEnabled ? form.eligibilityColumn : null,
        eligibilityOperator: form.eligibilityEnabled ? form.eligibilityOperator : null,
        eligibilityValue: form.eligibilityEnabled && eligibilityNeedsValue ? form.eligibilityValue : null,
      };
      if (editing) {
        await window.api.prizes.update({ ...payload, id: editing.id });
        onSaved("Prize updated successfully.");
      } else {
        await window.api.prizes.create(payload);
        onSaved("Prize added successfully.");
      }
      onClose();
    } catch (e) {
      setError("Save failed — try again.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-base-700 bg-base-800 px-3 py-2 text-sm text-base-100 outline-none focus:border-gold-500";
  const labelClass = "mb-1 block text-xs text-base-400";

  return (
    <Modal open={open} title={editing ? "Edit Prize" : "Add Prize"} onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-4">
        {error && (
          <div className="rounded-lg border border-danger-500/30 bg-danger-500/10 px-3 py-2 text-xs text-danger-500">
            {error}
          </div>
        )}

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png"
            className="hidden"
            onChange={handleImageChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-lg border border-base-700 bg-base-800 hover:border-gold-500"
          >
            {displayImage ? (
              <img src={displayImage} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-xs text-base-500">Choose image</span>
            )}
          </button>
          {imageError && <p className="mt-1 text-xs text-danger-500">{imageError}</p>}
        </div>

        <div>
          <label className={labelClass}>Prize name *</label>
          <input
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>

        <div>
          <label className={labelClass}>Category</label>
          <select
            className={inputClass}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="">— none —</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3 rounded-lg border border-base-800 bg-base-900 p-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Quantity</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Weight (odds)</label>
              <input
                type="number"
                min={0.01}
                step={0.1}
                className={inputClass}
                value={form.weight}
                onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-base-800 bg-base-900 p-3">
          <label className={labelClass}>Eligibility</label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.allowDuplicateWithOtherPrizes}
              onChange={(e) => setForm({ ...form, allowDuplicateWithOtherPrizes: e.target.checked })}
              className="accent-gold-500"
            />
            <span className="text-base-200">Still eligible after winning another prize</span>
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.allowDuplicateWithSamePrize}
              onChange={(e) => setForm({ ...form, allowDuplicateWithSamePrize: e.target.checked })}
              className="accent-gold-500"
            />
            <span className="text-base-200">Still eligible after winning once</span>
          </label>

          {form.allowDuplicateWithSamePrize && (
            <div>
              <label className={labelClass}>Max wins per person</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.maxWinCount}
                onChange={(e) => setForm({ ...form, maxWinCount: Number(e.target.value) })}
              />
            </div>
          )}

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.eligibilityEnabled}
              onChange={(e) => setForm({ ...form, eligibilityEnabled: e.target.checked })}
              className="accent-gold-500"
            />
            <span className="text-base-200">Restrict by a participant column</span>
          </label>

          {form.eligibilityEnabled && (
            <>
              <select
                className={inputClass}
                value={form.eligibilityColumn}
                onChange={(e) => setForm({ ...form, eligibilityColumn: e.target.value })}
              >
                <option value="" disabled>
                  Select a column…
                </option>
                {extraColumns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                className={inputClass}
                value={form.eligibilityOperator}
                onChange={(e) => setForm({ ...form, eligibilityOperator: e.target.value as EligibilityOperator })}
              >
                {OPERATOR_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {eligibilityNeedsValue && (
                <input
                  className={inputClass}
                  placeholder="Value"
                  value={form.eligibilityValue}
                  onChange={(e) => setForm({ ...form, eligibilityValue: e.target.value })}
                />
              )}
              {eligibleCount !== null && (
                <p className={`text-xs ${eligibilityBlocksDraw ? "text-danger-500" : "text-base-500"}`}>
                  {eligibleCount} of {participants.length} participants currently qualify.
                </p>
              )}
            </>
          )}
        </div>

        <Button className="w-full" onClick={handleSubmit} disabled={saving || eligibilityBlocksDraw}>
          {saving ? "Saving..." : editing ? "Update prize" : "Add prize"}
        </Button>
      </div>
    </Modal>
  );
}
