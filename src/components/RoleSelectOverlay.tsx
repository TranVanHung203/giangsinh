import React, { useState } from 'react';
import type { CharacterRole, RoomStatusSummary } from '../../shared/types';
import { DEFAULT_NAMES } from '../../shared/roomLogic';

interface RoleSelectOverlayProps {
  status: RoomStatusSummary | null;
  onJoin: (preferredRole?: CharacterRole, name?: string) => void;
}

export const RoleSelectOverlay: React.FC<RoleSelectOverlayProps> = ({
  status,
  onJoin,
}) => {
  const [name, setName] = useState('');

  const boyTaken = Boolean(status?.boyConnected);
  const girlTaken = Boolean(status?.girlConnected);
  const bothTaken = boyTaken && girlTaken;

  const handleEnter = (role?: CharacterRole) => {
    const trimmed = name.trim();
    onJoin(role, trimmed || undefined);
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#070f22]/35">
      <div className="glass-panel w-full max-w-md rounded-2xl p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.58)]">
        <p className="text-xs font-medium text-amber-200/90">
          Không gian Giáng Sinh thời gian thực
        </p>
        <h1 className="font-display mt-2 text-3xl sm:text-4xl font-semibold text-[#fff9ec] leading-tight [text-wrap:balance]">
          Đêm Giáng Sinh
        </h1>
        <p className="mt-2.5 text-sm text-slate-200/90 leading-relaxed">
          {bothTaken
            ? 'Cả hai nhân vật Nam và Nữ đã có mặt bên cây thông. Bạn có thể vào xem và trò chuyện cùng.'
            : 'Chọn nhân vật Nam để bắt đầu. Khi người tiếp theo mở link, họ sẽ tự động vào vai Nữ.'}
        </p>

        {/* Quiet unboxed live occupancy line */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-300/90">
          <span>
            Nam: {boyTaken ? `${status?.boyName || DEFAULT_NAMES.boy} (online)` : 'Trống'}
          </span>
          <span aria-hidden="true" className="text-amber-300/60">
            ·
          </span>
          <span>
            Nữ: {girlTaken ? `${status?.girlName || DEFAULT_NAMES.girl} (online)` : 'Trống'}
          </span>
        </div>

        {/* Optional name input */}
        <div className="mt-5 text-left">
          <label
            htmlFor="display-name-input"
            className="block text-xs font-medium text-slate-200/85 mb-1.5"
          >
            Tên hiển thị (tùy chọn)
          </label>
          <input
            id="display-name-input"
            type="text"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (!boyTaken) handleEnter('boy');
                else if (!girlTaken) handleEnter('girl');
                else handleEnter(undefined);
              }
            }}
            placeholder="Ví dụ: Minh, Lan..."
            className="w-full rounded-xl bg-[#0a142b]/80 border border-amber-100/20 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-300/60"
          />
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {!boyTaken && (
            <button
              type="button"
              onClick={() => handleEnter('boy')}
              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] px-5 py-3 text-sm font-semibold text-[#162038] transition-all cursor-pointer shadow-[0_8px_24px_rgba(251,191,36,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 whitespace-nowrap"
            >
              Chọn nhân vật Nam &amp; Vào
            </button>
          )}

          {!girlTaken && (
            <button
              type="button"
              onClick={() => handleEnter('girl')}
              className={`w-full rounded-xl px-5 py-2.5 text-sm font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 whitespace-nowrap ${
                boyTaken
                  ? 'bg-rose-400 hover:bg-rose-300 text-[#1d1122] font-semibold'
                  : 'bg-white/10 hover:bg-white/16 text-amber-50 border border-amber-100/15'
              }`}
            >
              Chọn nhân vật Nữ
            </button>
          )}

          {bothTaken && (
            <button
              type="button"
              onClick={() => handleEnter(undefined)}
              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 px-5 py-3 text-sm font-semibold text-[#162038] transition-all cursor-pointer whitespace-nowrap"
            >
              Vào xem trực tiếp
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
