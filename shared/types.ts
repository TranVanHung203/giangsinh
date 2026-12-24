export type CharacterRole = 'boy' | 'girl';
export type Role = CharacterRole | 'viewer';

export type OutfitId = 'classic' | 'santa' | 'reindeer' | 'royal';
export type CoupleActionType = 'hug' | 'kiss';

export type TreeLightMode = 'warm_gold' | 'rainbow' | 'aurora' | 'rose_gold';
export type SnowMode = 'gentle' | 'blizzard' | 'crystal';
export type SceneEffect = 'fireworks' | 'hearts' | 'tree_sparkle' | 'star_wish';

export interface CoupleAction {
  id: string;
  type: CoupleActionType;
  byRole: Role;
  meetX: number;
  startedAt: number;
  endsAt: number;
}

export interface ChatMessage {
  id: string;
  role: Role;
  senderName: string;
  text: string;
  createdAt: number;
}

export interface CharacterState {
  role: CharacterRole;
  sessionId: string | null;
  name: string;
  outfit: OutfitId;
  connected: boolean;
  x: number;
  facing: 'left' | 'right';
  typing: boolean;
  lastActiveAt: number;
  activeBubble: ChatMessage | null;
}

export interface RoomState {
  roomId: string;
  characters: {
    boy: CharacterState;
    girl: CharacterState;
  };
  viewerCount: number;
  messages: ChatMessage[];
  treeLightMode: TreeLightMode;
  snowMode: SnowMode;
  activeCoupleAction: CoupleAction | null;
}

export interface RoomStatusSummary {
  roomId: string;
  boyConnected: boolean;
  girlConnected: boolean;
  viewerCount: number;
  boyName: string;
  girlName: string;
}

export interface EffectBroadcast {
  id: string;
  effect: SceneEffect;
  byRole: Role;
  x?: number;
  createdAt: number;
}

export type ClientEvent =
  | {
      type: 'room:join';
      roomId: string;
      sessionId: string;
      preferredRole?: CharacterRole;
      name?: string;
    }
  | {
      type: 'role:switch';
      targetRole: CharacterRole;
    }
  | {
      type: 'name:update';
      name: string;
    }
  | {
      type: 'outfit:change';
      outfit: OutfitId;
    }
  | {
      type: 'couple:trigger';
      action: CoupleActionType;
    }
  | {
      type: 'chat:send';
      id: string;
      text: string;
    }
  | {
      type: 'chat:typing';
      typing: boolean;
    }
  | {
      type: 'character:move';
      x: number;
      facing: 'left' | 'right';
    }
  | {
      type: 'effect:trigger';
      effect: SceneEffect;
      x?: number;
    }
  | {
      type: 'scene:tree_mode';
      mode: TreeLightMode;
    }
  | {
      type: 'scene:snow_mode';
      mode: SnowMode;
    };

export type ServerEvent =
  | {
      type: 'room:state';
      state: RoomState;
      assignedRole: Role;
      autoAssigned: boolean;
      reason?: string;
    }
  | {
      type: 'character:updated';
      character: CharacterState;
    }
  | {
      type: 'couple:action';
      action: CoupleAction | null;
    }
  | {
      type: 'viewer:count';
      count: number;
    }
  | {
      type: 'chat:message';
      message: ChatMessage;
    }
  | {
      type: 'chat:typing';
      role: CharacterRole;
      typing: boolean;
    }
  | {
      type: 'effect:triggered';
      payload: EffectBroadcast;
    }
  | {
      type: 'scene:updated';
      treeLightMode: TreeLightMode;
      snowMode: SnowMode;
    }
  | {
      type: 'room:error';
      message: string;
    };
