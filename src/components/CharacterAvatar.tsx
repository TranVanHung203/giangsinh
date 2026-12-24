import React, { useEffect, useRef, useState } from 'react';
import type { CharacterState, CoupleActionType, OutfitId } from '../../shared/types';
import { BUBBLE_DURATION_MS } from '../../shared/roomLogic';

interface CharacterAvatarProps {
  character: CharacterState;
  isMe: boolean;
  overrideX?: number;
  overrideFacing?: 'left' | 'right';
  couplePose?: CoupleActionType | null;
  onSelectIfEmpty?: () => void;
}

interface OutfitColors {
  coat: string;
  coatDark: string;
  sleeveBack: string;
  sleeveFront: string;
  scarf: string;
  scarfDark: string;
  scarfStripe: string;
  pants: string;
  boots: string;
  mitten: string;
  button: string;
  trim: string;
  hat: string;
}

const BOY_OUTFITS: Record<OutfitId, OutfitColors> = {
  classic: {
    coat: '#203b66',
    coatDark: '#152645',
    sleeveBack: '#1c345a',
    sleeveFront: '#274678',
    scarf: '#c92a2a',
    scarfDark: '#a61e22',
    scarfStripe: '#f8f9fa',
    pants: '#1e2d4a',
    boots: '#2c1d14',
    mitten: '#c92a2a',
    button: '#e9c46a',
    trim: '#fff5e6',
    hat: '#c92a2a',
  },
  santa: {
    coat: '#c92a2a',
    coatDark: '#991b1b',
    sleeveBack: '#b02424',
    sleeveFront: '#d63333',
    scarf: '#fff8ec',
    scarfDark: '#e9decb',
    scarfStripe: '#c92a2a',
    pants: '#991b1b',
    boots: '#1f1a18',
    mitten: '#1f1a18',
    button: '#ffd43b',
    trim: '#fffaf0',
    hat: '#c92a2a',
  },
  reindeer: {
    coat: '#8c5332',
    coatDark: '#693c22',
    sleeveBack: '#7a4629',
    sleeveFront: '#9c5f3b',
    scarf: '#d9480f',
    scarfDark: '#b0380a',
    scarfStripe: '#ffe8cc',
    pants: '#4a3525',
    boots: '#3b2416',
    mitten: '#b83b2a',
    button: '#f4d3a1',
    trim: '#f5e6d3',
    hat: '#7a4629',
  },
  royal: {
    coat: '#195c54',
    coatDark: '#0f3d38',
    sleeveBack: '#154d47',
    sleeveFront: '#1f6f66',
    scarf: '#74c0fc',
    scarfDark: '#4dabf7',
    scarfStripe: '#e7f5ff',
    pants: '#162836',
    boots: '#1e1b18',
    mitten: '#243b53',
    button: '#f3c669',
    trim: '#e9c46a',
    hat: '#163f3b',
  },
};

const GIRL_OUTFITS: Record<OutfitId, OutfitColors> = {
  classic: {
    coat: '#f4e6d8',
    coatDark: '#e8d6c4',
    sleeveBack: '#e8d6c4',
    sleeveFront: '#f4e6d8',
    scarf: '#c2255c',
    scarfDark: '#a61e4d',
    scarfStripe: '#fff0f6',
    pants: '#2c2430',
    boots: '#5c3322',
    mitten: '#d6336c',
    button: '#a61e4d',
    trim: '#ffffff',
    hat: '#b01f49',
  },
  santa: {
    coat: '#d62828',
    coatDark: '#a61e1e',
    sleeveBack: '#ba2222',
    sleeveFront: '#e03131',
    scarf: '#fff8ec',
    scarfDark: '#eae0cf',
    scarfStripe: '#d62828',
    pants: '#3a2328',
    boots: '#1f1a18',
    mitten: '#fff8ec',
    button: '#ffd43b',
    trim: '#fffdf7',
    hat: '#d62828',
  },
  reindeer: {
    coat: '#9c6240',
    coatDark: '#7a492e',
    sleeveBack: '#8a5435',
    sleeveFront: '#a86b47',
    scarf: '#e03131',
    scarfDark: '#b02222',
    scarfStripe: '#fff5e6',
    pants: '#4a3225',
    boots: '#4a2b1a',
    mitten: '#e03131',
    button: '#ffe8cc',
    trim: '#f7ebd9',
    hat: '#8c5332',
  },
  royal: {
    coat: '#6ec1e4',
    coatDark: '#4da3c7',
    sleeveBack: '#5ab3d9',
    sleeveFront: '#7ed0f0',
    scarf: '#e7f5ff',
    scarfDark: '#c5e6fc',
    scarfStripe: '#ffd43b',
    pants: '#243b53',
    boots: '#d0ebff',
    mitten: '#e7f5ff',
    button: '#f3f0ff',
    trim: '#ffffff',
    hat: '#3b82a6',
  },
};

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  character,
  isMe,
  overrideX,
  overrideFacing,
  couplePose = null,
  onSelectIfEmpty,
}) => {
  const effectiveTargetX = overrideX ?? character.x;
  const effectiveFacing = overrideFacing ?? character.facing;
  const outfit: OutfitId = character.outfit || 'classic';

  const [displayX, setDisplayX] = useState(effectiveTargetX);
  const [isWalking, setIsWalking] = useState(false);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const targetXRef = useRef(effectiveTargetX);
  const currentXRef = useRef(effectiveTargetX);

  useEffect(() => {
    targetXRef.current = effectiveTargetX;
  }, [effectiveTargetX]);

  // Smooth horizontal walk interpolation
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const diff = targetXRef.current - currentXRef.current;
      if (Math.abs(diff) > 0.0012) {
        currentXRef.current += diff * (couplePose ? 0.16 : 0.14);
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
  }, [couplePose]);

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
  const showSpeech = bubbleVisible && Boolean(character.activeBubble) && !couplePose;
  const showTyping = character.typing && character.connected && !couplePose;
  const facingScale = effectiveFacing === 'left' ? -1 : 1;
  const colors = isBoy ? BOY_OUTFITS[outfit] : GIRL_OUTFITS[outfit];

  const isHugging = couplePose === 'hug';
  const isKissing = couplePose === 'kiss';
  const isAffectionate = isHugging || isKissing;
  const poseClass = isHugging
    ? isBoy
      ? 'anim-hug-boy'
      : 'anim-hug-girl'
    : isKissing
      ? isBoy
        ? 'anim-kiss-boy'
        : 'anim-kiss-girl'
      : '';

  const armFrontPath = isHugging
    ? 'M62 67 L84 72'
    : isKissing
      ? 'M64 68 L78 82'
      : showSpeech
        ? 'M64 68 L79 51'
        : 'M64 68 L74 91';

  const mittenFrontPos = isHugging
    ? { x: 85, y: 73 }
    : isKissing
      ? { x: 79, y: 84 }
      : showSpeech
        ? { x: 80, y: 49 }
        : { x: 75, y: 94 };

  const visibleNow = character.connected || isAffectionate;
  const renderedX = isAffectionate ? effectiveTargetX : displayX;

  return (
    <div
      data-testid={`character-${character.role}`}
      data-connected={character.connected ? 'true' : 'false'}
      data-outfit={outfit}
      data-pose={couplePose || 'idle'}
      data-x={character.x.toFixed(3)}
      style={{
        left: `${(renderedX * 100).toFixed(2)}%`,
        top: isAffectionate ? '81.5%' : '79.5%',
        transition: isAffectionate
          ? 'left 550ms cubic-bezier(0.22, 1, 0.36, 1), top 300ms ease'
          : undefined,
      }}
      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-[88%] flex flex-col items-center select-none will-change-transform ${
        isAffectionate ? (isBoy ? 'z-25' : 'z-[26]') : 'z-20'
      }`}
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
          visibleNow ? 'opacity-100' : 'opacity-45'
        } ${!character.connected && onSelectIfEmpty && !isAffectionate ? 'pointer-events-auto cursor-pointer' : ''}`}
        onClick={
          !character.connected && onSelectIfEmpty && !isAffectionate
            ? onSelectIfEmpty
            : undefined
        }
        title={
          !character.connected && onSelectIfEmpty
            ? isBoy
              ? 'Nhấn để chọn nhân vật Nam'
              : 'Nhấn để chọn nhân vật Nữ'
            : character.name
        }
      >
        <div className={poseClass}>
          <div
            style={{
              transform: `scaleX(${facingScale})`,
            }}
            className={`relative transition-transform duration-150 ${
              isWalking && !isAffectionate ? 'animate-bounce' : ''
            }`}
          >
            {/* Soft warm floor shadow */}
            <div
              aria-hidden="true"
              className="absolute bottom-[3px] left-1/2 -translate-x-1/2 h-3.5 w-16 rounded-full bg-[#09122a]/55 blur-[2px]"
            />

            {isBoy ? (
              <svg
                width="96"
                height="140"
                viewBox="0 0 96 140"
                className="h-[104px] w-[72px] sm:h-[136px] sm:w-[92px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
                role="img"
                aria-label={character.name}
              >
                {/* Boots */}
                <ellipse cx="38" cy="129" rx="9" ry="5.5" fill={colors.boots} />
                <ellipse cx="57" cy="129" rx="9" ry="5.5" fill={colors.boots} />
                {/* Legs */}
                <rect x="33" y="101" width="10" height="27" rx="5" fill={colors.pants} />
                <rect x="52" y="101" width="10" height="27" rx="5" fill={colors.pants} />

                {/* Winter coat body */}
                <path
                  d="M27 70 C27 58, 69 58, 69 70 L72 106 C72 111, 24 111, 24 106 Z"
                  fill={colors.coat}
                />
                {/* Fur hem for Santa / Reindeer / Royal */}
                {(outfit === 'santa' || outfit === 'reindeer') && (
                  <path
                    d="M24 104 Q48 111 72 104 L72 110 Q48 116 24 110 Z"
                    fill={colors.trim}
                  />
                )}
                {outfit === 'santa' && (
                  <>
                    <rect x="44" y="64" width="8" height="42" fill={colors.trim} opacity="0.92" />
                    <rect x="25" y="88" width="46" height="7" rx="2" fill="#1f1a18" />
                    <rect x="42" y="86.5" width="12" height="10" rx="2" fill="none" stroke="#ffd43b" strokeWidth="2.5" />
                  </>
                )}
                {outfit === 'reindeer' && (
                  <>
                    <path d="M27 83 L69 83" stroke={colors.trim} strokeWidth="4" strokeDasharray="5 4" />
                    <circle cx="48" cy="76" r="4" fill="#c92a2a" />
                  </>
                )}
                {outfit === 'royal' && (
                  <>
                    <path d="M48 64 L48 109" stroke={colors.trim} strokeWidth="2.5" />
                    <rect x="26" y="66" width="9" height="4" rx="2" fill={colors.trim} />
                    <rect x="61" y="66" width="9" height="4" rx="2" fill={colors.trim} />
                  </>
                )}
                {outfit === 'classic' && (
                  <>
                    <path d="M48 64 L48 109" stroke={colors.coatDark} strokeWidth="2" />
                    <circle cx="44" cy="78" r="2.1" fill={colors.button} />
                    <circle cx="44" cy="89" r="2.1" fill={colors.button} />
                    <circle cx="44" cy="100" r="2.1" fill={colors.button} />
                  </>
                )}

                {/* Back arm */}
                <path
                  d={isHugging ? 'M29 69 L24 89' : 'M28 70 L19 94'}
                  stroke={colors.sleeveBack}
                  strokeWidth="11"
                  strokeLinecap="round"
                />
                <circle
                  cx={isHugging ? 24 : 18}
                  cy={isHugging ? 91 : 97}
                  r="6"
                  fill={colors.mitten}
                />

                {/* Front arm (reaches forward to hug!) */}
                <g>
                  <path
                    d={armFrontPath}
                    stroke={colors.sleeveFront}
                    strokeWidth="11"
                    strokeLinecap="round"
                  />
                  <circle cx={mittenFrontPos.x} cy={mittenFrontPos.y} r="6.2" fill={colors.mitten} />
                </g>

                {/* Cozy scarf */}
                <path
                  d="M28 59 Q48 70 68 59 Q66 70 48 72 Q30 70 28 59 Z"
                  fill={colors.scarf}
                />
                <path d="M54 65 L62 90 L52 92 L48 67 Z" fill={colors.scarfDark} />
                <path d="M53 89 L61 88" stroke={colors.scarfStripe} strokeWidth="2" strokeDasharray="2 2" />

                {/* Head */}
                <circle cx="48" cy="42" r="19" fill="#ffe1c6" />
                {/* Hair bangs */}
                <path
                  d="M29 38 C30 23, 66 23, 67 38 C63 32, 58 33, 54 30 C50 35, 43 34, 39 31 C34 34, 31 35, 29 38 Z"
                  fill="#3d281c"
                />
                {/* Rosy cheeks (brighter when hugging/kissing!) */}
                <ellipse
                  cx="38"
                  cy="47"
                  rx={isAffectionate ? 5.2 : 4}
                  ry={isAffectionate ? 3 : 2.2}
                  fill="#ff7597"
                  opacity={isAffectionate ? 0.85 : 0.55}
                />
                <ellipse
                  cx="58"
                  cy="47"
                  rx={isAffectionate ? 5.2 : 4}
                  ry={isAffectionate ? 3 : 2.2}
                  fill="#ff7597"
                  opacity={isAffectionate ? 0.85 : 0.55}
                />

                {/* Eyes */}
                {isAffectionate ? (
                  <>
                    <path d="M38 42 Q41 39 44 42" stroke="#1e1b18" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M52 42 Q55 39 58 42" stroke="#1e1b18" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    <circle cx="41" cy="42" r="2.3" fill="#1e1b18" />
                    <circle cx="55" cy="42" r="2.3" fill="#1e1b18" />
                    <circle cx="41.8" cy="41.1" r="0.8" fill="#ffffff" />
                    <circle cx="55.8" cy="41.1" r="0.8" fill="#ffffff" />
                  </>
                )}

                {/* Mouth */}
                {isKissing ? (
                  <ellipse cx="52" cy="51" rx="2.6" ry="2.2" fill="#e64980" />
                ) : isHugging ? (
                  <path
                    d="M42.5 49.5 Q48 55 53.5 49.5"
                    stroke="#9c4242"
                    strokeWidth="2.2"
                    fill="none"
                    strokeLinecap="round"
                  />
                ) : showSpeech ? (
                  <ellipse cx="48" cy="51" rx="3.4" ry="2.8" fill="#b84a56" />
                ) : (
                  <path
                    d="M43.5 49.5 Q48 54 52.5 49.5"
                    stroke="#9c4242"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                  />
                )}

                {/* Headgear per outfit */}
                {outfit === 'santa' ? (
                  <>
                    <path d="M27 33 C28 11, 66 8, 72 28 L68 33 Z" fill="#c92a2a" />
                    <path d="M62 18 Q76 18 76 31" stroke="#c92a2a" strokeWidth="9" fill="none" strokeLinecap="round" />
                    <rect x="25" y="29" width="46" height="8" rx="4" fill="#fffaf0" />
                    <circle cx="77" cy="34" r="5.5" fill="#fffaf0" />
                  </>
                ) : outfit === 'reindeer' ? (
                  <>
                    {/* Cute reindeer antlers headband */}
                    <path d="M31 27 Q48 16 65 27" stroke="#5c3317" strokeWidth="3.2" fill="none" />
                    <path d="M34 24 L27 8 M30 16 L22 14 M32 19 L36 11" stroke="#6f4222" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M62 24 L69 8 M66 16 L74 14 M64 19 L60 11" stroke="#6f4222" strokeWidth="3.2" strokeLinecap="round" />
                    <ellipse cx="29" cy="26" rx="5.5" ry="3.5" transform="rotate(-25 29 26)" fill="#8c5332" />
                    <ellipse cx="67" cy="26" rx="5.5" ry="3.5" transform="rotate(25 67 26)" fill="#8c5332" />
                  </>
                ) : outfit === 'royal' ? (
                  <>
                    <path d="M27 33 C27 16, 69 16, 69 33 Z" fill={colors.hat} />
                    <rect x="25" y="29" width="46" height="7" rx="3.5" fill={colors.trim} />
                    <polygon points="48,14 44,23 52,23" fill="#ffd43b" />
                  </>
                ) : (
                  <>
                    <path d="M27 34 C27 16, 69 16, 69 34 Z" fill={colors.hat} />
                    <rect x="25" y="29" width="46" height="8" rx="4" fill={colors.trim} />
                    <circle cx="48" cy="14" r="6.5" fill={colors.trim} />
                  </>
                )}
              </svg>
            ) : (
              <svg
                width="96"
                height="140"
                viewBox="0 0 96 140"
                className="h-[104px] w-[72px] sm:h-[136px] sm:w-[92px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
                role="img"
                aria-label={character.name}
              >
                {/* Flowing chestnut hair behind shoulders */}
                <path
                  d="M29 38 C23 54, 22 70, 27 82 C33 76, 63 76, 69 82 C74 70, 73 54, 67 38 Z"
                  fill="#4a2c1d"
                />

                {/* Winter boots with fur trim */}
                <ellipse cx="39" cy="129" rx="8.5" ry="5" fill={colors.boots} />
                <ellipse cx="57" cy="129" rx="8.5" ry="5" fill={colors.boots} />
                <rect x="35" y="104" width="8.5" height="24" rx="4" fill={colors.pants} />
                <rect x="52.5" y="104" width="8.5" height="24" rx="4" fill={colors.pants} />
                <rect x="32.5" y="120" width="13.5" height="5" rx="2.5" fill={colors.trim} />
                <rect x="50" y="120" width="13.5" height="5" rx="2.5" fill={colors.trim} />

                {/* Flared winter coat / dress */}
                <path
                  d="M32 64 C32 58, 64 58, 64 64 L75 108 C75 111, 21 111, 21 108 Z"
                  fill={colors.coat}
                />
                {/* Soft fur trim at bottom hem */}
                <path
                  d="M21 105 Q48 113 75 105 L75 111 Q48 119 21 111 Z"
                  fill={colors.trim}
                />

                {outfit === 'santa' && (
                  <>
                    <rect x="44" y="64" width="8" height="44" fill={colors.trim} />
                    <rect x="27" y="87" width="42" height="6.5" rx="2" fill="#1f1a18" />
                    <rect x="42.5" y="85.5" width="11" height="9.5" rx="2" fill="none" stroke="#ffd43b" strokeWidth="2.4" />
                  </>
                )}
                {outfit === 'reindeer' && (
                  <>
                    <path d="M27 83 L69 83" stroke={colors.trim} strokeWidth="4" strokeDasharray="5 4" />
                    <circle cx="48" cy="76" r="3.6" fill="#e03131" />
                  </>
                )}
                {outfit === 'royal' && (
                  <>
                    {/* Sparkling snowflake clasp & silver ribbon */}
                    <path d="M48 64 L48 106" stroke="#ffffff" strokeWidth="2.2" opacity="0.85" />
                    <circle cx="48" cy="74" r="4.5" fill="#ffd43b" opacity="0.9" />
                    <circle cx="48" cy="74" r="2.2" fill="#e7f5ff" />
                  </>
                )}
                {outfit === 'classic' && (
                  <>
                    <circle cx="48" cy="78" r="2.2" fill={colors.button} />
                    <circle cx="48" cy="89" r="2.2" fill={colors.button} />
                    <circle cx="48" cy="99" r="2.2" fill={colors.button} />
                  </>
                )}

                {/* Back arm */}
                <path
                  d={isHugging ? 'M31 68 L25 88' : 'M31 69 L21 92'}
                  stroke={colors.sleeveBack}
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <circle
                  cx={isHugging ? 25 : 20}
                  cy={isHugging ? 90 : 95}
                  r="5.6"
                  fill={colors.mitten}
                />

                {/* Front arm (reaches forward to hug!) */}
                <g>
                  <path
                    d={armFrontPath}
                    stroke={colors.sleeveFront}
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  <circle cx={mittenFrontPos.x} cy={mittenFrontPos.y} r="5.8" fill={colors.mitten} />
                </g>

                {/* Knitted scarf */}
                <path
                  d="M29 59 Q48 70 67 59 Q65 69 48 71 Q31 69 29 59 Z"
                  fill={colors.scarf}
                />
                <path d="M37 65 L31 90 L41 91 L44 66 Z" fill={colors.scarfDark} />
                <path d="M32 88 L40 89" stroke={colors.scarfStripe} strokeWidth="2" strokeDasharray="2 2" />

                {/* Head */}
                <circle cx="48" cy="42" r="18.5" fill="#ffe6d2" />
                {/* Soft hair framing face */}
                <path
                  d="M29 40 C30 21, 66 21, 67 40 C62 31, 53 30, 48 33 C42 29, 34 32, 29 40 Z"
                  fill="#5a3524"
                />
                {/* Rosy cheeks (brighter when hugging/kissing!) */}
                <ellipse
                  cx="38"
                  cy="47"
                  rx={isAffectionate ? 5.2 : 4.2}
                  ry={isAffectionate ? 3 : 2.2}
                  fill="#ff7597"
                  opacity={isAffectionate ? 0.88 : 0.65}
                />
                <ellipse
                  cx="58"
                  cy="47"
                  rx={isAffectionate ? 5.2 : 4.2}
                  ry={isAffectionate ? 3 : 2.2}
                  fill="#ff7597"
                  opacity={isAffectionate ? 0.88 : 0.65}
                />

                {/* Eyes */}
                {isAffectionate ? (
                  <>
                    <path d="M38 42 Q41 39 44 42" stroke="#231a16" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M52 42 Q55 39 58 42" stroke="#231a16" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    <circle cx="41" cy="42" r="2.3" fill="#231a16" />
                    <circle cx="55" cy="42" r="2.3" fill="#231a16" />
                    <circle cx="41.8" cy="41" r="0.85" fill="#ffffff" />
                    <circle cx="55.8" cy="41" r="0.85" fill="#ffffff" />
                    <path d="M38 40 L39.5 41" stroke="#231a16" strokeWidth="1.2" strokeLinecap="round" />
                    <path d="M58 40 L56.5 41" stroke="#231a16" strokeWidth="1.2" strokeLinecap="round" />
                  </>
                )}

                {/* Mouth */}
                {isKissing ? (
                  <ellipse cx="52" cy="51" rx="2.5" ry="2.1" fill="#e64980" />
                ) : isHugging ? (
                  <path
                    d="M42.8 49.5 Q48 54.8 53.2 49.5"
                    stroke="#a63f55"
                    strokeWidth="2.2"
                    fill="none"
                    strokeLinecap="round"
                  />
                ) : showSpeech ? (
                  <ellipse cx="48" cy="51" rx="3.2" ry="2.7" fill="#c94b63" />
                ) : (
                  <path
                    d="M43.8 49.5 Q48 53.8 52.2 49.5"
                    stroke="#a63f55"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                  />
                )}

                {/* Headgear per outfit */}
                {outfit === 'santa' ? (
                  <>
                    <path d="M27 33 C28 11, 66 8, 72 28 L68 33 Z" fill="#d62828" />
                    <path d="M62 18 Q76 18 76 31" stroke="#d62828" strokeWidth="9" fill="none" strokeLinecap="round" />
                    <rect x="25" y="29" width="46" height="8" rx="4" fill="#fffdf7" />
                    <circle cx="77" cy="34" r="5.5" fill="#fffdf7" />
                  </>
                ) : outfit === 'reindeer' ? (
                  <>
                    <path d="M31 27 Q48 16 65 27" stroke="#5c3317" strokeWidth="3.2" fill="none" />
                    <path d="M34 24 L27 8 M30 16 L22 14 M32 19 L36 11" stroke="#6f4222" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M62 24 L69 8 M66 16 L74 14 M64 19 L60 11" stroke="#6f4222" strokeWidth="3.2" strokeLinecap="round" />
                    <circle cx="62" cy="24" r="3" fill="#e03131" />
                    <ellipse cx="59" cy="22" rx="4.2" ry="2.2" transform="rotate(-25 59 22)" fill="#2b8a3e" />
                  </>
                ) : outfit === 'royal' ? (
                  <>
                    {/* Sparkling ice tiara + fluffy earmuffs */}
                    <path d="M32 25 L38 14 L44 21 L48 10 L52 21 L58 14 L64 25 Z" fill="#e7f5ff" stroke="#ffd43b" strokeWidth="1.2" />
                    <circle cx="48" cy="12" r="2.2" fill="#74c0fc" />
                    <circle cx="29" cy="40" r="6" fill="#ffffff" />
                    <circle cx="67" cy="40" r="6" fill="#ffffff" />
                  </>
                ) : (
                  <>
                    <ellipse cx="48" cy="26" rx="22" ry="9" transform="rotate(-8 48 26)" fill={colors.hat} />
                    <circle cx="50" cy="16" r="3" fill={colors.hat} />
                    <ellipse cx="61" cy="24" rx="4.5" ry="2.2" transform="rotate(-25 61 24)" fill="#2b8a3e" />
                    <circle cx="59" cy="26" r="2" fill="#ff6b6b" />
                  </>
                )}
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Quiet unboxed character caption beneath boots */}
      {!isAffectionate && (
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
      )}
    </div>
  );
};
