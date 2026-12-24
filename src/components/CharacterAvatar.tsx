import React, { useEffect, useRef, useState } from 'react';
import type { CharacterState } from '../../shared/types';
import { BUBBLE_DURATION_MS } from '../../shared/roomLogic';

interface CharacterAvatarProps {
  character: CharacterState;
  isMe: boolean;
  onSelectIfEmpty?: () => void;
}

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  character,
  isMe,
  onSelectIfEmpty,
}) => {
  const [displayX, setDisplayX] = useState(character.x);
  const [isWalking, setIsWalking] = useState(false);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const targetXRef = useRef(character.x);
  const currentXRef = useRef(character.x);

  useEffect(() => {
    targetXRef.current = character.x;
  }, [character.x]);

  // Smooth horizontal walk interpolation
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const diff = targetXRef.current - currentXRef.current;
      if (Math.abs(diff) > 0.0012) {
        currentXRef.current += diff * 0.14;
        setDisplayX(currentXRef.current);
        setIsWalking(true);
      } else if (currentXRef.current !== targetXRef.current) {
        currentXRef.current = targetXRef.current;
        setDisplayX(currentXRef.current);
        setIsWalking(false);
      } else {
        setIsWalking(false);
      }
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Show speech bubble when activeBubble updates, auto-fade after BUBBLE_DURATION_MS
  useEffect(() => {
    const bubble = character.activeBubble;
    if (!bubble) {
      setBubbleVisible(false);
      return;
    }
    const elapsed = Date.now() - bubble.createdAt;
    if (elapsed >= BUBBLE_DURATION_MS) {
      setBubbleVisible(false);
      return;
    }
    setBubbleVisible(true);
    const remaining = Math.max(400, BUBBLE_DURATION_MS - elapsed);
    const timer = window.setTimeout(() => {
      setBubbleVisible(false);
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [character.activeBubble]);

  const isBoy = character.role === 'boy';
  const showSpeech = bubbleVisible && Boolean(character.activeBubble);
  const showTyping = character.typing && character.connected;
  const facingScale = character.facing === 'left' ? -1 : 1;

  return (
    <div
      data-testid={`character-${character.role}`}
      data-connected={character.connected ? 'true' : 'false'}
      data-x={character.x.toFixed(3)}
      style={{
        left: `${(displayX * 100).toFixed(2)}%`,
        top: '79.5%',
      }}
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-[88%] z-20 flex flex-col items-center select-none will-change-transform"
    >
      {/* Speech Bubble / Typing Indicator positioned cleanly above the head */}
      <div className="relative h-0 w-0">
        {showSpeech && character.activeBubble && (
          <div
            key={character.activeBubble.id}
            data-testid={`bubble-${character.role}`}
            className="speech-bubble-enter pointer-events-auto absolute bottom-5 left-1/2 -translate-x-1/2 w-max max-w-[215px] sm:max-w-[260px] rounded-2xl px-3.5 py-2.5 text-center text-[13.5px] sm:text-sm font-medium leading-snug text-[#162038] shadow-[0_12px_32px_rgba(0,0,0,0.45)] bg-[#fffdf8]/95 border border-amber-200/85"
          >
            <p className="break-words">{character.activeBubble.text}</p>
            <span
              aria-hidden="true"
              className="absolute -bottom-[7px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-[#fffdf8]/95 border-r border-b border-amber-200/85"
            />
          </div>
        )}

        {!showSpeech && showTyping && (
          <div
            data-testid={`typing-${character.role}`}
            className="speech-bubble-enter absolute bottom-5 left-1/2 -translate-x-1/2 rounded-2xl px-3.5 py-2 bg-[#fffdf8]/92 border border-amber-200/75 shadow-lg flex items-center gap-1.5"
          >
            <span className="typing-dot-1 h-1.5 w-1.5 rounded-full bg-slate-600" />
            <span className="typing-dot-2 h-1.5 w-1.5 rounded-full bg-slate-600" />
            <span className="typing-dot-3 h-1.5 w-1.5 rounded-full bg-slate-600" />
            <span
              aria-hidden="true"
              className="absolute -bottom-[5px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-[#fffdf8]/92 border-r border-b border-amber-200/75"
            />
          </div>
        )}
      </div>

      {/* Illustrated SVG Character */}
      <div
        className={`transition-opacity duration-300 ${
          character.connected ? 'opacity-100' : 'opacity-45'
        } ${!character.connected && onSelectIfEmpty ? 'pointer-events-auto cursor-pointer' : ''}`}
        onClick={!character.connected && onSelectIfEmpty ? onSelectIfEmpty : undefined}
        title={
          !character.connected && onSelectIfEmpty
            ? isBoy
              ? 'Nhấn để chọn nhân vật Nam'
              : 'Nhấn để chọn nhân vật Nữ'
            : character.name
        }
      >
        <div
          style={{
            transform: `scaleX(${facingScale})`,
          }}
          className={`relative transition-transform duration-150 ${
            isWalking ? 'animate-bounce' : ''
          }`}
        >
          {/* Soft warm floor shadow */}
          <div
            aria-hidden="true"
            className="absolute bottom-[3px] left-1/2 -translate-x-1/2 h-3.5 w-16 rounded-full bg-[#09122a]/55 blur-[2px]"
          />

          {isBoy ? (
            <svg
              width="92"
              height="138"
              viewBox="0 0 92 138"
              className="h-[104px] w-[70px] sm:h-[136px] sm:w-[90px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
              role="img"
              aria-label={character.name}
            >
              {/* Boots */}
              <ellipse cx="36" cy="127" rx="9" ry="5.5" fill="#2c1d14" />
              <ellipse cx="55" cy="127" rx="9" ry="5.5" fill="#2c1d14" />
              {/* Legs */}
              <rect x="31" y="99" width="10" height="27" rx="5" fill="#1e2d4a" />
              <rect x="50" y="99" width="10" height="27" rx="5" fill="#1e2d4a" />

              {/* Winter navy wool coat */}
              <path
                d="M25 68 C25 56, 67 56, 67 68 L70 104 C70 109, 22 109, 22 104 Z"
                fill="#203b66"
              />
              {/* Coat highlight & buttons */}
              <path d="M46 62 L46 107" stroke="#152645" strokeWidth="2" />
              <circle cx="42" cy="76" r="2.1" fill="#e9c46a" />
              <circle cx="42" cy="87" r="2.1" fill="#e9c46a" />
              <circle cx="42" cy="98" r="2.1" fill="#e9c46a" />

              {/* Back arm & mitten */}
              <path
                d="M26 68 L17 92"
                stroke="#1c345a"
                strokeWidth="11"
                strokeLinecap="round"
              />
              <circle cx="16" cy="95" r="6" fill="#c92a2a" />

              {/* Front arm (waves gently when chatting!) */}
              <g>
                <path
                  d={showSpeech ? 'M65 69 L79 52' : 'M65 69 L74 92'}
                  stroke="#274678"
                  strokeWidth="11"
                  strokeLinecap="round"
                />
                <circle cx={showSpeech ? 80 : 75} cy={showSpeech ? 49 : 95} r="6.2" fill="#c92a2a" />
              </g>

              {/* Cozy red scarf fluttering */}
              <path
                d="M26 57 Q46 68 66 57 Q64 68 46 70 Q28 68 26 57 Z"
                fill="#c92a2a"
              />
              <path
                d="M52 63 L60 88 L50 90 L46 65 Z"
                fill="#a61e22"
              />
              <path d="M51 87 L59 86" stroke="#f8f9fa" strokeWidth="2" strokeDasharray="2 2" />

              {/* Head */}
              <circle cx="46" cy="40" r="19" fill="#ffe1c6" />
              {/* Hair bangs */}
              <path
                d="M27 36 C28 21, 64 21, 65 36 C61 30, 56 31, 52 28 C48 33, 41 32, 37 29 C32 32, 29 33, 27 36 Z"
                fill="#3d281c"
              />
              {/* Rosy cheeks */}
              <ellipse cx="36" cy="45" rx="4" ry="2.2" fill="#ff8fab" opacity="0.55" />
              <ellipse cx="56" cy="45" rx="4" ry="2.2" fill="#ff8fab" opacity="0.55" />
              {/* Eyes */}
              <circle cx="39" cy="40" r="2.3" fill="#1e1b18" />
              <circle cx="53" cy="40" r="2.3" fill="#1e1b18" />
              <circle cx="39.8" cy="39.1" r="0.8" fill="#ffffff" />
              <circle cx="53.8" cy="39.1" r="0.8" fill="#ffffff" />
              {/* Mouth */}
              {showSpeech ? (
                <ellipse cx="46" cy="49" rx="3.4" ry="2.8" fill="#b84a56" />
              ) : (
                <path
                  d="M41.5 47.5 Q46 52 50.5 47.5"
                  stroke="#9c4242"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
              )}

              {/* Knit winter beanie with cream pom-pom */}
              <path
                d="M25 32 C25 14, 67 14, 67 32 Z"
                fill="#c92a2a"
              />
              <rect x="23" y="27" width="46" height="8" rx="4" fill="#fff5e6" />
              <circle cx="46" cy="12" r="6.5" fill="#fff5e6" />
            </svg>
          ) : (
            <svg
              width="92"
              height="138"
              viewBox="0 0 92 138"
              className="h-[104px] w-[70px] sm:h-[136px] sm:w-[90px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
              role="img"
              aria-label={character.name}
            >
              {/* Long flowing chestnut hair behind shoulders */}
              <path
                d="M27 36 C21 52, 20 68, 25 80 C31 74, 61 74, 67 80 C72 68, 71 52, 65 36 Z"
                fill="#4a2c1d"
              />

              {/* Winter boots with fur trim */}
              <ellipse cx="37" cy="127" rx="8.5" ry="5" fill="#5c3322" />
              <ellipse cx="55" cy="127" rx="8.5" ry="5" fill="#5c3322" />
              <rect x="33" y="102" width="8.5" height="24" rx="4" fill="#2c2430" />
              <rect x="50.5" y="102" width="8.5" height="24" rx="4" fill="#2c2430" />
              <rect x="30.5" y="118" width="13.5" height="5" rx="2.5" fill="#fff5eb" />
              <rect x="48" y="118" width="13.5" height="5" rx="2.5" fill="#fff5eb" />

              {/* Flared cream/berry winter coat */}
              <path
                d="M30 62 C30 56, 62 56, 62 62 L73 106 C73 109, 19 109, 19 106 Z"
                fill="#f4e6d8"
              />
              {/* Soft fur trim at bottom hem */}
              <path
                d="M19 104 Q46 112 73 104 L73 109 Q46 117 19 109 Z"
                fill="#ffffff"
              />
              {/* Berry accent buttons */}
              <circle cx="46" cy="76" r="2.2" fill="#a61e4d" />
              <circle cx="46" cy="87" r="2.2" fill="#a61e4d" />
              <circle cx="46" cy="97" r="2.2" fill="#a61e4d" />

              {/* Back arm & mitten */}
              <path
                d="M29 67 L19 90"
                stroke="#e8d6c4"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <circle cx="18" cy="93" r="5.6" fill="#d6336c" />

              {/* Front arm (waves gently when chatting!) */}
              <g>
                <path
                  d={showSpeech ? 'M63 67 L78 51' : 'M63 67 L73 90'}
                  stroke="#f4e6d8"
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <circle cx={showSpeech ? 79 : 74} cy={showSpeech ? 48 : 93} r="5.8" fill="#d6336c" />
              </g>

              {/* Warm berry knitted scarf */}
              <path
                d="M27 57 Q46 68 65 57 Q63 67 46 69 Q29 67 27 57 Z"
                fill="#c2255c"
              />
              <path d="M35 63 L29 88 L39 89 L42 64 Z" fill="#a61e4d" />
              <path d="M30 86 L38 87" stroke="#fff0f6" strokeWidth="2" strokeDasharray="2 2" />

              {/* Head */}
              <circle cx="46" cy="40" r="18.5" fill="#ffe6d2" />
              {/* Soft hair framing face */}
              <path
                d="M27 38 C28 19, 64 19, 65 38 C60 29, 51 28, 46 31 C40 27, 32 30, 27 38 Z"
                fill="#5a3524"
              />
              {/* Rosy cheeks */}
              <ellipse cx="36" cy="45" rx="4.2" ry="2.2" fill="#ff8fab" opacity="0.65" />
              <ellipse cx="56" cy="45" rx="4.2" ry="2.2" fill="#ff8fab" opacity="0.65" />
              {/* Eyes with tiny lashes */}
              <circle cx="39" cy="40" r="2.3" fill="#231a16" />
              <circle cx="53" cy="40" r="2.3" fill="#231a16" />
              <circle cx="39.8" cy="39" r="0.85" fill="#ffffff" />
              <circle cx="53.8" cy="39" r="0.85" fill="#ffffff" />
              <path d="M36 38 L37.5 39" stroke="#231a16" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M56 38 L54.5 39" stroke="#231a16" strokeWidth="1.2" strokeLinecap="round" />

              {/* Mouth */}
              {showSpeech ? (
                <ellipse cx="46" cy="49" rx="3.2" ry="2.7" fill="#c94b63" />
              ) : (
                <path
                  d="M41.8 47.5 Q46 51.8 50.2 47.5"
                  stroke="#a63f55"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
              )}

              {/* Cute berry-red beret with holly leaf */}
              <ellipse cx="46" cy="24" rx="22" ry="9" transform="rotate(-8 46 24)" fill="#b01f49" />
              <circle cx="48" cy="14" r="3" fill="#b01f49" />
              <ellipse cx="59" cy="22" rx="4.5" ry="2.2" transform="rotate(-25 59 22)" fill="#2b8a3e" />
              <circle cx="57" cy="24" r="2" fill="#ff6b6b" />
            </svg>
          )}
        </div>
      </div>

      {/* Quiet unboxed character caption beneath boots (no pill box!) */}
      <div className="mt-1 flex items-center gap-1.5 text-[12px] font-medium text-amber-50/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] whitespace-nowrap">
        <span>{character.name}</span>
        {isMe && (
          <>
            <span aria-hidden="true" className="text-amber-300/80">
              ·
            </span>
            <span className="text-amber-200">Bạn</span>
          </>
        )}
        {!character.connected && (
          <>
            <span aria-hidden="true" className="text-slate-300/70">
              ·
            </span>
            <span className="text-slate-300/85">Chờ vào</span>
          </>
        )}
      </div>
    </div>
  );
};
