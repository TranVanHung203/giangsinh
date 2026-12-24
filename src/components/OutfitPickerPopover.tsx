import React from 'react';
import { Check, X } from 'lucide-react';
import { OUTFIT_OPTIONS } from '../../shared/roomLogic';
import type { CharacterRole, OutfitId } from '../../shared/types';

interface OutfitPickerPopoverProps {
  open: boolean;
  role: CharacterRole;
  currentOutfit: OutfitId;
  onSelect: (outfit: OutfitId) => void;
  onClose: () => void;
}

export const OutfitPickerPopover: React.FC<OutfitPickerPopoverProps> = ({
  open,
  role,
  currentOutfit,
  onSelect,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Chọn trang phục"
      className="glass-panel pointer-events-auto mb-1 w-[min(420px,calc(100vw-24px))] rounded-2xl p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.58)]"
    >
      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-amber-100/12">
        <span className="text-xs font-semibold text-amber-50">
          Chọn trang phục ({role === 'boy' ? 'Nam' : 'Nữ'})
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng trang phục"
          className="rounded-lg p-1 text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {OUTFIT_OPTIONS.map((opt) => {
          const active = opt.id === currentOutfit;
          const label = opt.label[role];
          const primary = opt.swatch[role];
          const accent = opt.accent[role];
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              aria-pressed={active}
              className={`relative flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-center transition-all cursor-pointer border ${
                active
                  ? 'bg-amber-400/18 border-amber-300/75 text-amber-50'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/12 hover:border-amber-200/35'
              }`}
            >
              <span
                aria-hidden="true"
                className="relative flex h-9 w-9 items-center justify-center rounded-full shadow-inner border border-white/25"
                style={{ backgroundColor: primary }}
              >
                <span
                  className="h-3.5 w-6 rounded-full"
                  style={{ backgroundColor: accent }}
                />
                {active && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#162038]">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium leading-tight">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
