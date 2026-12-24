import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CloudSnow,
  Heart,
  HeartHandshake,
  Link2,
  MessageSquare,
  Pencil,
  Send,
  Shirt,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  clampCourtyardX,
  createRoomState,
  cycleSnowMode,
  cycleTreeLightMode,
  DEFAULT_ROOM_ID,
  getCoupleCharacterPosition,
  getSnowModeLabel,
  getTreeLightLabel,
  isCoupleActionActive,
  MAX_CHAT_LENGTH,
  sanitizeRoomId,
} from '../shared/roomLogic';
import type {
  CharacterRole,
  ClientEvent,
  CoupleActionType,
  OutfitId,
  Role,
  RoomState,
  RoomStatusSummary,
  SceneEffect,
  ServerEvent,
} from '../shared/types';
import { ChristmasCanvas, type SceneEffectRequest } from './components/ChristmasCanvas';
import { CharacterAvatar } from './components/CharacterAvatar';
import { RoleSelectOverlay } from './components/RoleSelectOverlay';
import { ChatHistoryDrawer } from './components/ChatHistoryDrawer';
import { OutfitPickerPopover } from './components/OutfitPickerPopover';
import { RenamePopover } from './components/RenamePopover';
import { christmasAudio } from './utils/musicBox';

const BACKDROP_URL =
  '/src/assets/images/christmas_twilight_courtyard_1798075228756.jpg';

function getOrCreateSessionId(): string {
  const key = 'noel_rt_session_id';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const fresh =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, fresh);
    return fresh;
  } catch {
    return `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getRoomIdFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return sanitizeRoomId(params.get('room') || DEFAULT_ROOM_ID);
}

export default function App() {
  const [roomId] = useState<string>(() => getRoomIdFromUrl());
  const [sessionId] = useState<string>(() => getOrCreateSessionId());

  const [roomState, setRoomState] = useState<RoomState>(() => createRoomState(roomId));
  const [roomStatus, setRoomStatus] = useState<RoomStatusSummary | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(false);

  const [hasJoined, setHasJoined] = useState(false);
  const [myRole, setMyRole] = useState<Role>('viewer');
  const [wsConnected, setWsConnected] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [outfitOpen, setOutfitOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const [toastText, setToastText] = useState<string | null>(null);
  const [effectRequest, setEffectRequest] = useState<SceneEffectRequest | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const effectSeqRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const coupleTimerRef = useRef<number | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastMoveEmitRef = useRef(0);
  const joinedPrefsRef = useRef<{ preferredRole?: CharacterRole; name?: string }>({});
  const hasJoinedRef = useRef(false);
  const myRoleRef = useRef<Role>('viewer');
  const roomStateRef = useRef(roomState);
  const reconnectTimerRef = useRef<number | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    hasJoinedRef.current = hasJoined;
  }, [hasJoined]);

  useEffect(() => {
    myRoleRef.current = myRole;
  }, [myRole]);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
    }, 4200);
  }, []);

  const sendWs = useCallback((event: ClientEvent) => {
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(event));
    }
  }, []);

  const connectAndJoin = useCallback(
    (preferredRole?: CharacterRole, name?: string) => {
      let savedName = name;
      if (!savedName) {
        try {
          const stored = window.sessionStorage.getItem('noel_rt_display_name');
          if (stored && stored.trim()) savedName = stored.trim();
        } catch {
          // ignore storage errors
        }
      } else {
        try {
          window.sessionStorage.setItem('noel_rt_display_name', savedName);
        } catch {
          // ignore storage errors
        }
      }
      joinedPrefsRef.current = { preferredRole, name: savedName };
      hasJoinedRef.current = true;
      setHasJoined(true);

      const openSocket = () => {
        if (wsRef.current) {
          wsRef.current.onclose = null;
          wsRef.current.close();
          wsRef.current = null;
        }
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const url = `${proto}//${window.location.host}/ws`;
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomId,
              sessionId,
              preferredRole: joinedPrefsRef.current.preferredRole,
              name: joinedPrefsRef.current.name,
            } satisfies ClientEvent)
          );
        };

        ws.onmessage = (evt) => {
          let parsed: ServerEvent;
          try {
            parsed = JSON.parse(evt.data as string) as ServerEvent;
          } catch {
            return;
          }

          switch (parsed.type) {
            case 'room:state': {
              setRoomState(parsed.state);
              setMyRole(parsed.assignedRole);
              if (parsed.assignedRole === 'boy' || parsed.assignedRole === 'girl') {
                joinedPrefsRef.current.preferredRole = parsed.assignedRole;
              }
              if (parsed.reason) {
                showToast(parsed.reason);
              }
              break;
            }
            case 'character:updated': {
              const incoming = parsed.character;
              setRoomState((prev) => ({
                ...prev,
                characters: {
                  ...prev.characters,
                  [incoming.role]: incoming,
                },
              }));
              break;
            }
            case 'couple:action': {
              const action = parsed.action;
              if (coupleTimerRef.current !== null) {
                window.clearTimeout(coupleTimerRef.current);
                coupleTimerRef.current = null;
              }
              setRoomState((prev) => ({ ...prev, activeCoupleAction: action }));
              if (action && isCoupleActionActive(action, Date.now())) {
                effectSeqRef.current += 1;
                setEffectRequest({
                  seq: effectSeqRef.current,
                  payload: {
                    id: `couple-${action.id}`,
                    effect: 'hearts',
                    byRole: action.byRole,
                    createdAt: Date.now(),
                  },
                });
                christmasAudio.playSparkle();
                showToast(
                  action.type === 'hug'
                    ? 'Hai bạn đang ôm nhau thật ấm áp!'
                    : 'Một nụ hôn ngọt ngào dưới cây thông Noel!'
                );
                const remaining = Math.max(400, action.endsAt - Date.now());
                coupleTimerRef.current = window.setTimeout(() => {
                  setRoomState((prev) =>
                    prev.activeCoupleAction?.id === action.id
                      ? { ...prev, activeCoupleAction: null }
                      : prev
                  );
                }, remaining);
              }
              break;
            }
            case 'viewer:count': {
              setRoomState((prev) => ({ ...prev, viewerCount: parsed.count }));
              break;
            }
            case 'chat:message': {
              const msg = parsed.message;
              setRoomState((prev) => {
                if (prev.messages.some((m) => m.id === msg.id)) {
                  return prev;
                }
                const nextMessages = [...prev.messages, msg].slice(-40);
                if (msg.role === 'boy' || msg.role === 'girl') {
                  return {
                    ...prev,
                    messages: nextMessages,
                    characters: {
                      ...prev.characters,
                      [msg.role]: {
                        ...prev.characters[msg.role],
                        activeBubble: msg,
                        typing: false,
                      },
                    },
                  };
                }
                return { ...prev, messages: nextMessages };
              });
              christmasAudio.playChatChime(msg.role === myRoleRef.current);
              break;
            }
            case 'chat:typing': {
              setRoomState((prev) => ({
                ...prev,
                characters: {
                  ...prev.characters,
                  [parsed.role]: {
                    ...prev.characters[parsed.role],
                    typing: parsed.typing,
                  },
                },
              }));
              break;
            }
            case 'effect:triggered': {
              effectSeqRef.current += 1;
              setEffectRequest({
                seq: effectSeqRef.current,
                payload: parsed.payload,
              });
              if (parsed.payload.effect === 'fireworks') {
                christmasAudio.playFireworkPop();
              } else if (
                parsed.payload.effect === 'tree_sparkle' ||
                parsed.payload.effect === 'hearts'
              ) {
                christmasAudio.playSparkle();
              }
              break;
            }
            case 'scene:updated': {
              setRoomState((prev) => ({
                ...prev,
                treeLightMode: parsed.treeLightMode,
                snowMode: parsed.snowMode,
              }));
              break;
            }
            case 'room:error': {
              showToast(parsed.message);
              break;
            }
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          if (hasJoinedRef.current) {
            if (reconnectTimerRef.current !== null) {
              window.clearTimeout(reconnectTimerRef.current);
            }
            reconnectTimerRef.current = window.setTimeout(() => {
              openSocket();
            }, 1800);
          }
        };

        ws.onerror = () => {
          setWsConnected(false);
        };
      };

      openSocket();
    },
    [roomId, sessionId, showToast]
  );

  // Check live room occupancy on mount:
  // If boy is already occupied & girl is free -> AUTO-JOIN as girl right away!
  // If ?autostart=1 -> join immediately (boy if free, else auto-assign girl).
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    fetch(`/api/rooms/${encodeURIComponent(roomId)}/status`)
      .then((res) => (res.ok ? (res.json() as Promise<RoomStatusSummary>) : null))
      .then((summary) => {
        if (cancelled) return;
        setRoomStatus(summary);
        setStatusLoaded(true);
        if (summary && summary.boyConnected && !summary.girlConnected) {
          connectAndJoin('girl');
        } else if (autostart) {
          connectAndJoin(summary?.boyConnected ? 'girl' : 'boy');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setStatusLoaded(true);
        if (autostart) connectAndJoin('boy');
      });

    return () => {
      cancelled = true;
    };
  }, [roomId, connectAndJoin]);

  // Clean up timers & sockets on unmount
  useEffect(() => {
    return () => {
      hasJoinedRef.current = false;
      christmasAudio.stopMusic();
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (coupleTimerRef.current !== null) window.clearTimeout(coupleTimerRef.current);
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      wsRef.current?.close();
    };
  }, []);

  // Keyboard walking (ArrowLeft / ArrowRight / A / D) when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysPressedRef.current.add('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysPressedRef.current.add('right');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysPressedRef.current.delete('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysPressedRef.current.delete('right');
      }
    };

    let raf = 0;
    let last = performance.now();
    const walkLoop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const role = myRoleRef.current;
      if (hasJoinedRef.current && (role === 'boy' || role === 'girl')) {
        const moveLeft = keysPressedRef.current.has('left');
        const moveRight = keysPressedRef.current.has('right');
        if (moveLeft !== moveRight) {
          const dir = moveRight ? 1 : -1;
          const char = roomStateRef.current.characters[role];
          const nextX = clampCourtyardX(char.x + dir * dt * 0.24);
          const facing = dir > 0 ? 'right' : 'left';
          if (nextX !== char.x || facing !== char.facing) {
            setRoomState((prev) => ({
              ...prev,
              characters: {
                ...prev.characters,
                [role]: {
                  ...prev.characters[role],
                  x: nextX,
                  facing,
                },
              },
            }));
            if (now - lastMoveEmitRef.current > 55) {
              lastMoveEmitRef.current = now;
              sendWs({ type: 'character:move', x: nextX, facing });
            }
          }
        }
      }
      raf = window.requestAnimationFrame(walkLoop);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    raf = window.requestAnimationFrame(walkLoop);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.cancelAnimationFrame(raf);
    };
  }, [sendWs]);

  const emitEffect = useCallback(
    (effect: SceneEffect) => {
      if (hasJoined) {
        sendWs({ type: 'effect:trigger', effect });
      } else {
        effectSeqRef.current += 1;
        setEffectRequest({
          seq: effectSeqRef.current,
          payload: {
            id: `local-${Date.now()}`,
            effect,
            byRole: 'viewer',
            createdAt: Date.now(),
          },
        });
      }
    },
    [hasJoined, sendWs]
  );

  const handleSnowWalkClick = useCallback(
    (normalizedX: number) => {
      if (!hasJoined || (myRole !== 'boy' && myRole !== 'girl')) return;
      const targetX = clampCourtyardX(normalizedX);
      const currentX = roomState.characters[myRole].x;
      const facing: 'left' | 'right' = targetX >= currentX ? 'right' : 'left';
      setRoomState((prev) => ({
        ...prev,
        characters: {
          ...prev.characters,
          [myRole]: {
            ...prev.characters[myRole],
            x: targetX,
            facing,
          },
        },
      }));
      sendWs({ type: 'character:move', x: targetX, facing });
    },
    [hasJoined, myRole, roomState.characters, sendWs]
  );

  const handleChatChange = (value: string) => {
    setChatInput(value);
    if (!hasJoined || (myRole !== 'boy' && myRole !== 'girl')) return;
    if (value.trim().length > 0) {
      sendWs({ type: 'chat:typing', typing: true });
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => {
        sendWs({ type: 'chat:typing', typing: false });
      }, 2200);
    } else {
      sendWs({ type: 'chat:typing', typing: false });
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !hasJoined) return;
    const msgId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sendWs({ type: 'chat:send', id: msgId, text });
    sendWs({ type: 'chat:typing', typing: false });
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    setChatInput('');
  };

  const handleToggleMusic = () => {
    if (musicOn) {
      christmasAudio.stopMusic();
      setMusicOn(false);
    } else {
      christmasAudio.startMusic();
      setMusicOn(true);
    }
  };

  const handleCopyInviteLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}${
      roomId !== DEFAULT_ROOM_ID ? `?room=${encodeURIComponent(roomId)}` : ''
    }`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      showToast('Đã sao chép link phòng để gửi cho người kia!');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('Không thể tự động sao chép, hãy copy URL trên thanh trình duyệt.');
    }
  };

  const handleSwitchRole = () => {
    const target: CharacterRole = myRole === 'boy' ? 'girl' : 'boy';
    sendWs({ type: 'role:switch', targetRole: target });
  };

  const handleCycleTreeMode = () => {
    const next = cycleTreeLightMode(roomState.treeLightMode);
    setRoomState((prev) => ({ ...prev, treeLightMode: next }));
    if (hasJoined) {
      sendWs({ type: 'scene:tree_mode', mode: next });
    }
  };

  const handleCycleSnowMode = () => {
    const next = cycleSnowMode(roomState.snowMode);
    setRoomState((prev) => ({ ...prev, snowMode: next }));
    if (hasJoined) {
      sendWs({ type: 'scene:snow_mode', mode: next });
    }
  };

  const handleCoupleTrigger = (action: CoupleActionType) => {
    if (!hasJoined) return;
    setOutfitOpen(false);
    sendWs({ type: 'couple:trigger', action });
  };

  const handleSelectOutfit = (outfit: OutfitId) => {
    if (myRole !== 'boy' && myRole !== 'girl') return;
    setRoomState((prev) => ({
      ...prev,
      characters: {
        ...prev.characters,
        [myRole]: {
          ...prev.characters[myRole],
          outfit,
        },
      },
    }));
    sendWs({ type: 'outfit:change', outfit });
  };

  const handleSaveName = (nextName: string) => {
    if (myRole !== 'boy' && myRole !== 'girl') return;
    const cleaned = nextName.trim();
    if (!cleaned) return;
    try {
      window.sessionStorage.setItem('noel_rt_display_name', cleaned);
    } catch {
      // ignore storage errors
    }
    joinedPrefsRef.current.name = cleaned;
    setRoomState((prev) => ({
      ...prev,
      characters: {
        ...prev.characters,
        [myRole]: {
          ...prev.characters[myRole],
          name: cleaned,
        },
      },
    }));
    sendWs({ type: 'name:update', name: cleaned });
    showToast(`Đã đổi tên thành ${cleaned}!`);
  };

  const otherRoleFree =
    hasJoined &&
    ((myRole === 'boy' && !roomState.characters.girl.connected) ||
      (myRole === 'girl' && !roomState.characters.boy.connected) ||
      (myRole === 'viewer' &&
        (!roomState.characters.boy.connected || !roomState.characters.girl.connected)));

  const activeCount =
    (roomState.characters.boy.connected ? 1 : 0) +
    (roomState.characters.girl.connected ? 1 : 0);

  const activeCouple = roomState.activeCoupleAction;
  const boyPosePos = activeCouple ? getCoupleCharacterPosition(activeCouple, 'boy') : null;
  const girlPosePos = activeCouple ? getCoupleCharacterPosition(activeCouple, 'girl') : null;

  return (
    <main
      data-testid="christmas-app"
      data-role={myRole}
      data-connected={wsConnected ? 'true' : 'false'}
      data-boy-online={roomState.characters.boy.connected ? 'true' : 'false'}
      data-girl-online={roomState.characters.girl.connected ? 'true' : 'false'}
      data-boy-outfit={roomState.characters.boy.outfit}
      data-girl-outfit={roomState.characters.girl.outfit}
      data-couple-action={activeCouple?.type || 'none'}
      data-tree-mode={roomState.treeLightMode}
      data-snow-mode={roomState.snowMode}
      className="relative h-screen w-screen overflow-hidden bg-[#091124]"
    >
      {/* Painterly snowy twilight backdrop with graceful gradient fallback */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#081228] via-[#13294b] to-[#1a3354]">
        {!backdropFailed && (
          <img
            src={BACKDROP_URL}
            alt="Khung cảnh đêm Giáng Sinh phủ tuyết dưới cực quang"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="h-full w-full object-cover object-center select-none pointer-events-none"
          />
        )}
        {/* Subtle edge vignette so white UI text stays effortlessly readable */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#060d1f]/55 via-transparent to-[#071026]/65 pointer-events-none"
        />
      </div>

      {/* Live interactive Canvas 2D: tree, lights, ornaments, gifts, lamps, snow, smoke, fireworks */}
      <ChristmasCanvas
        treeLightMode={roomState.treeLightMode}
        snowMode={roomState.snowMode}
        effectRequest={effectRequest}
        boyX={boyPosePos ? boyPosePos.x : roomState.characters.boy.x}
        girlX={girlPosePos ? girlPosePos.x : roomState.characters.girl.x}
        boyConnected={roomState.characters.boy.connected}
        girlConnected={roomState.characters.girl.connected}
        onTreeClick={() => emitEffect('tree_sparkle')}
        onSnowWalkClick={handleSnowWalkClick}
      />

      {/* Romantic warm aura & floating heart above the couple when hugging or kissing */}
      {activeCouple && (
        <div
          aria-hidden="true"
          data-testid={`couple-overlay-${activeCouple.type}`}
          style={{
            left: `${(activeCouple.meetX * 100).toFixed(2)}%`,
            top: '68%',
          }}
          className="pointer-events-none absolute z-28 -translate-x-1/2 -translate-y-1/2"
        >
          <div
            className="anim-couple-glow absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-44 w-44 rounded-full blur-2xl"
            style={{
              background:
                activeCouple.type === 'kiss'
                  ? 'radial-gradient(circle, rgba(255,117,151,0.65) 0%, rgba(255,214,102,0.22) 55%, rgba(255,117,151,0) 75%)'
                  : 'radial-gradient(circle, rgba(255,214,102,0.58) 0%, rgba(255,143,171,0.22) 55%, rgba(255,214,102,0) 75%)',
            }}
          />
          <div className="anim-kiss-heart absolute left-1/2 -top-14 -translate-x-1/2">
            <Heart
              className={`drop-shadow-[0_0_16px_rgba(255,107,139,0.9)] ${
                activeCouple.type === 'kiss'
                  ? 'h-9 w-9 fill-rose-500 text-rose-200'
                  : 'h-8 w-8 fill-amber-300 text-amber-100'
              }`}
            />
          </div>
        </div>
      )}

      {/* Two live real-time characters standing beside the Christmas tree */}
      <CharacterAvatar
        character={roomState.characters.boy}
        isMe={hasJoined && myRole === 'boy'}
        overrideX={boyPosePos?.x}
        overrideFacing={boyPosePos?.facing}
        couplePose={activeCouple?.type ?? null}
        onSelectIfEmpty={
          hasJoined && !roomState.characters.boy.connected
            ? () => sendWs({ type: 'role:switch', targetRole: 'boy' })
            : undefined
        }
      />
      <CharacterAvatar
        character={roomState.characters.girl}
        isMe={hasJoined && myRole === 'girl'}
        overrideX={girlPosePos?.x}
        overrideFacing={girlPosePos?.facing}
        couplePose={activeCouple?.type ?? null}
        onSelectIfEmpty={
          hasJoined && !roomState.characters.girl.connected
            ? () => sendWs({ type: 'role:switch', targetRole: 'girl' })
            : undefined
        }
      />

      {/* Minimal Top Bar */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
        <div className="pointer-events-auto flex flex-col">
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#fff8ea] leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] whitespace-nowrap">
            Đêm Giáng Sinh
          </h1>
          <div className="mt-1.5 flex items-center gap-2 text-[12px] text-amber-50/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] whitespace-nowrap">
            <span className="tabular-nums">{activeCount}/2 nhân vật</span>
            <span aria-hidden="true" className="text-amber-300/60">
              ·
            </span>
            <span>
              {!hasJoined
                ? 'Sẵn sàng vào'
                : wsConnected
                  ? myRole === 'boy'
                    ? 'Bạn là Nam'
                    : myRole === 'girl'
                      ? 'Bạn là Nữ'
                      : 'Khách xem'
                  : 'Đang kết nối lại...'}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {hasJoined && (myRole === 'boy' || myRole === 'girl') && (
            <button
              type="button"
              onClick={() => {
                setHistoryOpen(false);
                setOutfitOpen(false);
                setRenameOpen((v) => !v);
              }}
              aria-label="Đổi tên nhân vật"
              aria-expanded={renameOpen}
              className={`glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                renameOpen
                  ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                  : 'text-amber-50 hover:bg-white/15'
              }`}
            >
              <Pencil className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Đổi tên</span>
            </button>
          )}

          {otherRoleFree && myRole !== 'viewer' && (
            <button
              type="button"
              onClick={handleSwitchRole}
              aria-label={`Đổi sang nhân vật ${myRole === 'boy' ? 'Nữ' : 'Nam'}`}
              className="glass-control hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-amber-50 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-amber-300" />
              <span>Đổi sang {myRole === 'boy' ? 'Nữ' : 'Nam'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyInviteLink}
            aria-label="Sao chép link mời"
            className="glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-amber-50 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedLink ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Link2 className="h-3.5 w-3.5 text-amber-300" />
            )}
            <span className="hidden sm:inline">{copiedLink ? 'Đã copy' : 'Mời bạn'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMusic}
            aria-label={musicOn ? 'Tắt nhạc Giáng Sinh' : 'Bật nhạc Giáng Sinh'}
            aria-pressed={musicOn}
            className="glass-control inline-flex items-center justify-center rounded-xl p-2 text-amber-50 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            {musicOn ? (
              <Volume2 className="h-4 w-4 text-amber-300" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-300" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            aria-label="Mở lịch sử trò chuyện"
            aria-expanded={historyOpen}
            className="glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-amber-50 hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5 text-amber-300" />
            <span className="tabular-nums hidden sm:inline">
              {roomState.messages.length}
            </span>
          </button>
        </div>
      </header>

      {/* Transient center-top toast for auto-role assignment & notifications */}
      {toastText && (
        <div
          role="status"
          className="toast-enter glass-panel fixed top-20 left-1/2 -translate-x-1/2 z-40 max-w-[90vw] rounded-xl px-4 py-2 text-xs sm:text-sm font-medium text-amber-50 shadow-xl text-center"
        >
          {toastText}
        </div>
      )}

      {/* Rename character popover */}
      {hasJoined && (myRole === 'boy' || myRole === 'girl') && (
        <RenamePopover
          open={renameOpen}
          role={myRole}
          currentName={roomState.characters[myRole].name}
          onSave={handleSaveName}
          onClose={() => setRenameOpen(false)}
        />
      )}

      {/* Slide-over chat history drawer */}
      <ChatHistoryDrawer
        open={historyOpen}
        messages={roomState.messages}
        myRole={myRole}
        onClose={() => setHistoryOpen(false)}
      />

      {/* Minimal Bottom Composer & Synced Effect Bar */}
      {hasJoined && (
        <footer className="pointer-events-none absolute bottom-0 left-0 right-0 z-30 flex flex-col items-center gap-2 px-3 sm:px-6 pb-3.5 sm:pb-5">
          {/* Outfit picker popover anchored cleanly above effect toolbar */}
          {(myRole === 'boy' || myRole === 'girl') && (
            <OutfitPickerPopover
              open={outfitOpen}
              role={myRole}
              currentOutfit={roomState.characters[myRole].outfit}
              onSelect={handleSelectOutfit}
              onClose={() => setOutfitOpen(false)}
            />
          )}

          {/* Synced interactive couple actions & scene effects row */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => handleCoupleTrigger('hug')}
              className="glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-amber-50 hover:bg-amber-400/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <HeartHandshake className="h-3.5 w-3.5 text-amber-300" />
              <span>Ôm nhau</span>
            </button>
            <button
              type="button"
              onClick={() => handleCoupleTrigger('kiss')}
              className="glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-rose-50 hover:bg-rose-400/25 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <Heart className="h-3.5 w-3.5 text-rose-300 fill-rose-300/60" />
              <span>Hôn nhau</span>
            </button>
            {(myRole === 'boy' || myRole === 'girl') && (
              <button
                type="button"
                onClick={() => setOutfitOpen((v) => !v)}
                aria-expanded={outfitOpen}
                className={`glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  outfitOpen
                    ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                    : 'text-amber-50 hover:bg-white/15'
                }`}
              >
                <Shirt className="h-3.5 w-3.5 text-sky-200" />
                <span>Trang phục</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => emitEffect('fireworks')}
              className="glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-amber-50 hover:bg-white/15 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Pháo hoa</span>
            </button>
            <button
              type="button"
              onClick={handleCycleTreeMode}
              className="glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-amber-50 hover:bg-white/15 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <Star className="h-3.5 w-3.5 text-yellow-300" />
              <span>Đèn: {getTreeLightLabel(roomState.treeLightMode)}</span>
            </button>
            <button
              type="button"
              onClick={handleCycleSnowMode}
              className="glass-control inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-amber-50 hover:bg-white/15 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <CloudSnow className="h-3.5 w-3.5 text-sky-200" />
              <span>{getSnowModeLabel(roomState.snowMode)}</span>
            </button>
          </div>

          {/* Chat Input Bar */}
          <form
            onSubmit={handleSendChat}
            className="pointer-events-auto glass-panel flex w-full max-w-xl items-center gap-2 rounded-2xl p-1.5 pl-4 shadow-[0_14px_40px_rgba(0,0,0,0.48)]"
          >
            <label htmlFor="chat-message-input" className="sr-only">
              Nội dung tin nhắn
            </label>
            <input
              id="chat-message-input"
              type="text"
              maxLength={MAX_CHAT_LENGTH}
              value={chatInput}
              onChange={(e) => handleChatChange(e.target.value)}
              placeholder={
                myRole === 'viewer'
                  ? 'Nhắn tin vào lịch sử phòng...'
                  : 'Nhắn gì đó để hiện bong bóng chat...'
              }
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white placeholder:text-slate-300/75 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              aria-label="Gửi tin nhắn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-400 px-4 py-2 text-xs sm:text-sm font-semibold text-[#162038] transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Gửi</span>
            </button>
          </form>
        </footer>
      )}

      {/* Entry overlay for the first visitor (second visitor auto-enters as girl!) */}
      {statusLoaded && !hasJoined && (
        <RoleSelectOverlay status={roomStatus} onJoin={connectAndJoin} />
      )}
    </main>
  );
}
