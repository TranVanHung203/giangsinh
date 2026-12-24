import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { MAX_NAME_LENGTH } from '../../shared/roomLogic';
import type { CharacterRole } from '../../shared/types';

interface RenamePopoverProps {
  open: boolean;
  role: CharacterRole;
  currentName: string;
  onSave: (nextName: string) => void;
  onClose: () => void;
}

export const RenamePopover: React.FC<RenamePopoverProps> = ({
  open,
  role,
  currentName,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState(currentName);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(currentName);
      window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
    }
  }, [open, currentName]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSave(cleaned);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Đổi tên nhân vật"
      className="glass-panel pointer-events-auto fixed top-16 right-4 z-40 w-[min(300px,calc(100vw-32px))] rounded-2xl p-4 shadow-[0_20px_55px_rgba(0,0,0,0.58)]"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-amber-50">
          Đổi tên ({role === 'boy' ? 'Nam' : 'Nữ'})
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng đổi tên"
          className="rounded-lg p-1 text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label htmlFor="rename-character-input" className="sr-only">
            Tên nhân vật mới
          </label>
          <input
            ref={inputRef}
            id="rename-character-input"
            type="text"
            maxLength={MAX_NAME_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={role === 'boy' ? 'Ví dụ: Minh, Hùng...' : 'Ví dụ: Lan, Trang...'}
            className="w-full rounded-xl bg-[#0a142b]/85 border border-amber-100/20 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-300/60"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={!draft.trim()}
            className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-400 px-4 py-2 text-xs font-semibold text-[#162038] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            Lưu tên
          </button>
        </div>
      </form>
    </div>
  );
};
