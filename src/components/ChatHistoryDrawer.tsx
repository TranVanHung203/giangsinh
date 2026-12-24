import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ChatMessage, Role } from '../../shared/types';

interface ChatHistoryDrawerProps {
  open: boolean;
  messages: ChatMessage[];
  myRole: Role;
  onClose: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export const ChatHistoryDrawer: React.FC<ChatHistoryDrawerProps> = ({
  open,
  messages,
  myRole,
  onClose,
}) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  if (!open) return null;

  return (
    <aside
      aria-label="Lịch sử trò chuyện"
      className="glass-panel fixed top-16 right-4 bottom-24 z-30 w-[min(340px,calc(100vw-32px))] rounded-2xl flex flex-col shadow-[0_20px_60px_rgba(0,0,0,0.55)]"
    >
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-amber-100/12">
        <h2 className="text-sm font-semibold text-amber-50">Lịch sử trò chuyện</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng lịch sử trò chuyện"
          className="rounded-lg p-1.5 text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 ? (
          <p className="text-xs text-slate-300/80 text-center py-8">
            Chưa có tin nhắn nào. Hãy gửi lời chúc Giáng Sinh đầu tiên!
          </p>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.role === myRole;
            const roleLabel =
              msg.role === 'boy' ? 'Nam' : msg.role === 'girl' ? 'Nữ' : 'Khách';
            return (
              <div
                key={msg.id}
                className="border-b border-white/8 pb-2.5 last:border-b-0"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300/85">
                  <span className="font-medium text-amber-100/95">
                    {msg.senderName} · {roleLabel}
                    {isOwn ? ' (Bạn)' : ''}
                  </span>
                  <span className="tabular-nums text-slate-400">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-100 leading-relaxed break-words">
                  {msg.text}
                </p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
    </aside>
  );
};
