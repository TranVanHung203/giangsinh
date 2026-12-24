import type {
  CharacterRole,
  CharacterState,
  ChatMessage,
  CoupleAction,
  CoupleActionType,
  OutfitId,
  Role,
  RoomState,
  RoomStatusSummary,
  SnowMode,
  TreeLightMode,
} from './types';

export const DEFAULT_ROOM_ID = 'noel';
export const MAX_CHAT_LENGTH = 140;
export const MAX_NAME_LENGTH = 24;
export const MAX_CHAT_HISTORY = 40;
export const BUBBLE_DURATION_MS = 12000;
export const COURTYARD_MIN_X = 0.14;
export const COURTYARD_MAX_X = 0.86;
export const DEFAULT_BOY_X = 0.36;
export const DEFAULT_GIRL_X = 0.64;

export const TREE_LIGHT_MODES: readonly TreeLightMode[] = [
  'warm_gold',
  'rainbow',
  'aurora',
  'rose_gold',
] as const;

export const SNOW_MODES: readonly SnowMode[] = [
  'gentle',
  'blizzard',
  'crystal',
] as const;

export const OUTFIT_IDS: readonly OutfitId[] = [
  'classic',
  'santa',
  'reindeer',
  'royal',
] as const;

export const COUPLE_ACTION_DURATION_MS: Record<CoupleActionType, number> = {
  hug: 5200,
  kiss: 4600,
};

export interface OutfitOptionMeta {
  id: OutfitId;
  label: Record<CharacterRole, string>;
  swatch: Record<CharacterRole, string>;
  accent: Record<CharacterRole, string>;
}

export const OUTFIT_OPTIONS: readonly OutfitOptionMeta[] = [
  {
    id: 'classic',
    label: { boy: 'Áo dạ xanh', girl: 'Áo kem ấm' },
    swatch: { boy: '#203b66', girl: '#f4e6d8' },
    accent: { boy: '#c92a2a', girl: '#c2255c' },
  },
  {
    id: 'santa',
    label: { boy: 'Ông già Noel', girl: 'Bà già Noel' },
    swatch: { boy: '#c92a2a', girl: '#d62828' },
    accent: { boy: '#fff8ec', girl: '#fff8ec' },
  },
  {
    id: 'reindeer',
    label: { boy: 'Tuần lộc nâu', girl: 'Tuần lộc kem' },
    swatch: { boy: '#8c5332', girl: '#9c6240' },
    accent: { boy: '#f4d3a1', girl: '#e03131' },
  },
  {
    id: 'royal',
    label: { boy: 'Hoàng tử tuyết', girl: 'Công chúa tuyết' },
    swatch: { boy: '#195c54', girl: '#6ec1e4' },
    accent: { boy: '#e9c46a', girl: '#e7f5ff' },
  },
] as const;

export const DEFAULT_NAMES: Record<Role, string> = {
  boy: 'Chàng trai',
  girl: 'Cô gái',
  viewer: 'Khách xem',
};

export function sanitizeOutfitId(raw: string | null | undefined): OutfitId {
  if (raw && OUTFIT_IDS.includes(raw as OutfitId)) {
    return raw as OutfitId;
  }
  return 'classic';
}

export function sanitizeRoomId(raw: string | null | undefined): string {
  const cleaned = (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32);
  return cleaned || DEFAULT_ROOM_ID;
}

export function sanitizeName(raw: string | null | undefined, fallbackRole: Role): string {
  const cleaned = (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
  return cleaned || DEFAULT_NAMES[fallbackRole];
}

export function sanitizeChatText(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.slice(0, MAX_CHAT_LENGTH);
}

export function clampCourtyardX(x: number): number {
  if (!Number.isFinite(x)) return 0.5;
  return Math.max(COURTYARD_MIN_X, Math.min(COURTYARD_MAX_X, Number(x.toFixed(4))));
}

export function createCharacter(role: CharacterRole): CharacterState {
  return {
    role,
    sessionId: null,
    name: DEFAULT_NAMES[role],
    outfit: 'classic',
    connected: false,
    x: role === 'boy' ? DEFAULT_BOY_X : DEFAULT_GIRL_X,
    facing: role === 'boy' ? 'right' : 'left',
    typing: false,
    lastActiveAt: 0,
    activeBubble: null,
  };
}

export function createRoomState(roomId: string): RoomState {
  return {
    roomId: sanitizeRoomId(roomId),
    characters: {
      boy: createCharacter('boy'),
      girl: createCharacter('girl'),
    },
    viewerCount: 0,
    messages: [],
    treeLightMode: 'warm_gold',
    snowMode: 'gentle',
    activeCoupleAction: null,
  };
}

export function getRoomSummary(room: RoomState): RoomStatusSummary {
  return {
    roomId: room.roomId,
    boyConnected: room.characters.boy.connected,
    girlConnected: room.characters.girl.connected,
    viewerCount: room.viewerCount,
    boyName: room.characters.boy.name,
    girlName: room.characters.girl.name,
  };
}

export interface RoleAssignmentResult {
  role: Role;
  autoAssigned: boolean;
  reclaimed: boolean;
}

/**
 * Resolves the role for a joining session:
 * - Reclaims an existing slot if the same sessionId reconnects.
 * - Honors preferredRole when that slot is free.
 * - Automatically picks the remaining open character (e.g. girl when boy is taken).
 * - Falls back to viewer when both character slots are occupied.
 */
export function resolveJoinRole(
  room: RoomState,
  sessionId: string,
  preferredRole?: CharacterRole
): RoleAssignmentResult {
  const { boy, girl } = room.characters;

  if (boy.connected && boy.sessionId === sessionId) {
    return { role: 'boy', autoAssigned: false, reclaimed: true };
  }
  if (girl.connected && girl.sessionId === sessionId) {
    return { role: 'girl', autoAssigned: false, reclaimed: true };
  }

  if (preferredRole === 'boy' && !boy.connected) {
    return { role: 'boy', autoAssigned: false, reclaimed: false };
  }
  if (preferredRole === 'girl' && !girl.connected) {
    return { role: 'girl', autoAssigned: false, reclaimed: false };
  }

  if (boy.connected && !girl.connected) {
    return { role: 'girl', autoAssigned: true, reclaimed: false };
  }
  if (!boy.connected && girl.connected) {
    return { role: 'boy', autoAssigned: true, reclaimed: false };
  }
  if (!boy.connected && !girl.connected) {
    return { role: 'boy', autoAssigned: true, reclaimed: false };
  }

  return { role: 'viewer', autoAssigned: true, reclaimed: false };
}

export function assignRoleToRoom(
  room: RoomState,
  role: Role,
  sessionId: string,
  name: string | undefined,
  now: number
): CharacterState | null {
  if (role === 'viewer') return null;
  const char = room.characters[role];
  const sameSession = char.sessionId === sessionId;
  char.sessionId = sessionId;
  char.connected = true;
  char.typing = false;
  char.lastActiveAt = now;
  if (name && name.trim()) {
    char.name = sanitizeName(name, role);
  } else if (!sameSession) {
    char.name = DEFAULT_NAMES[role];
  }
  return { ...char };
}

export function releaseCharacterBySession(
  room: RoomState,
  role: Role,
  sessionId: string
): CharacterState | null {
  if (role === 'viewer') return null;
  const char = room.characters[role];
  if (char.sessionId !== sessionId) return null;
  char.connected = false;
  char.sessionId = null;
  char.typing = false;
  return { ...char };
}

export function appendChatMessage(
  room: RoomState,
  message: ChatMessage
): { added: boolean; updatedCharacter: CharacterState | null } {
  const exists = room.messages.some((m) => m.id === message.id);
  if (exists) {
    return { added: false, updatedCharacter: null };
  }

  room.messages = [...room.messages, message].slice(-MAX_CHAT_HISTORY);

  let updatedCharacter: CharacterState | null = null;
  if (message.role === 'boy' || message.role === 'girl') {
    const char = room.characters[message.role];
    char.activeBubble = message;
    char.typing = false;
    char.lastActiveAt = message.createdAt;
    updatedCharacter = { ...char };
  }

  return { added: true, updatedCharacter };
}

export function cycleTreeLightMode(current: TreeLightMode): TreeLightMode {
  const idx = TREE_LIGHT_MODES.indexOf(current);
  return TREE_LIGHT_MODES[(idx + 1) % TREE_LIGHT_MODES.length];
}

export function cycleSnowMode(current: SnowMode): SnowMode {
  const idx = SNOW_MODES.indexOf(current);
  return SNOW_MODES[(idx + 1) % SNOW_MODES.length];
}

export function getTreeLightLabel(mode: TreeLightMode): string {
  switch (mode) {
    case 'warm_gold':
      return 'Vàng ấm';
    case 'rainbow':
      return 'Đa sắc';
    case 'aurora':
      return 'Cực quang';
    case 'rose_gold':
      return 'Hồng vàng';
  }
}

export function getSnowModeLabel(mode: SnowMode): string {
  switch (mode) {
    case 'gentle':
      return 'Tuyết nhẹ';
    case 'blizzard':
      return 'Tuyết dày';
    case 'crystal':
      return 'Pha lê';
  }
}

export function createCoupleAction(
  room: RoomState,
  type: CoupleActionType,
  byRole: Role,
  id: string,
  now: number
): CoupleAction {
  const avg = (room.characters.boy.x + room.characters.girl.x) / 2;
  // Meet gracefully near center under the glowing tree if near default, otherwise clamp midpoint
  const rawMeet = Math.abs(avg - 0.5) < 0.08 ? 0.5 : avg;
  const meetX = Math.max(0.24, Math.min(0.76, Number(rawMeet.toFixed(4))));
  return {
    id,
    type,
    byRole,
    meetX,
    startedAt: now,
    endsAt: now + COUPLE_ACTION_DURATION_MS[type],
  };
}

export function isCoupleActionActive(
  action: CoupleAction | null,
  now: number
): action is CoupleAction {
  return Boolean(action && now < action.endsAt);
}

export function getCoupleCharacterPosition(
  action: CoupleAction,
  role: CharacterRole
): { x: number; facing: 'left' | 'right' } {
  const halfGap = action.type === 'kiss' ? 0.02 : 0.017;
  if (role === 'boy') {
    return { x: action.meetX - halfGap, facing: 'right' };
  }
  return { x: action.meetX + halfGap, facing: 'left' };
}
