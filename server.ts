import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  appendChatMessage,
  assignRoleToRoom,
  clampCourtyardX,
  createCoupleAction,
  createRoomState,
  DEFAULT_NAMES,
  getRoomSummary,
  isCoupleActionActive,
  OUTFIT_IDS,
  releaseCharacterBySession,
  resolveJoinRole,
  sanitizeChatText,
  sanitizeName,
  sanitizeOutfitId,
  sanitizeRoomId,
  SNOW_MODES,
  TREE_LIGHT_MODES,
} from './shared/roomLogic.ts';
import type {
  CharacterRole,
  ClientEvent,
  CoupleActionType,
  OutfitId,
  Role,
  RoomState,
  SceneEffect,
  ServerEvent,
  SnowMode,
  TreeLightMode,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ClientConnection {
  ws: WebSocket;
  roomId: string | null;
  sessionId: string | null;
  role: Role;
  name: string;
  isAlive: boolean;
  lastChatAt: number;
  lastMoveAt: number;
  lastEffectAt: number;
}

const VALID_EFFECTS: ReadonlySet<SceneEffect> = new Set([
  'fireworks',
  'hearts',
  'tree_sparkle',
  'star_wish',
]);

const rooms = new Map<string, RoomState>();
const roomClients = new Map<string, Set<ClientConnection>>();
const socketMeta = new WeakMap<WebSocket, ClientConnection>();

function getOrCreateRoom(rawRoomId: string): RoomState {
  const roomId = sanitizeRoomId(rawRoomId);
  let room = rooms.get(roomId);
  if (!room) {
    room = createRoomState(roomId);
    rooms.set(roomId, room);
  }
  return room;
}

function getRoomSet(roomId: string): Set<ClientConnection> {
  let set = roomClients.get(roomId);
  if (!set) {
    set = new Set();
    roomClients.set(roomId, set);
  }
  return set;
}

function sendEvent(ws: WebSocket, event: ServerEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcast(roomId: string, event: ServerEvent, exclude?: WebSocket): void {
  const clients = roomClients.get(roomId);
  if (!clients) return;
  const serialized = JSON.stringify(event);
  for (const client of clients) {
    if (client.ws !== exclude && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

function recalculateViewerCount(roomId: string): number {
  const room = rooms.get(roomId);
  const clients = roomClients.get(roomId);
  if (!room || !clients) return 0;
  let viewers = 0;
  for (const c of clients) {
    if (c.role === 'viewer') viewers += 1;
  }
  room.viewerCount = viewers;
  return viewers;
}

function detachClientFromRoom(meta: ClientConnection): void {
  const roomId = meta.roomId;
  if (!roomId) return;
  const clients = roomClients.get(roomId);
  if (clients) {
    clients.delete(meta);
  }
  const room = rooms.get(roomId);
  if (room && meta.sessionId && (meta.role === 'boy' || meta.role === 'girl')) {
    // Only release if no other active socket in this room owns the same sessionId + role
    const stillActive =
      clients &&
      Array.from(clients).some(
        (other) => other.sessionId === meta.sessionId && other.role === meta.role
      );
    if (!stillActive) {
      const released = releaseCharacterBySession(room, meta.role, meta.sessionId);
      if (released) {
        broadcast(roomId, { type: 'character:updated', character: released });
      }
    }
  }
  if (room) {
    const count = recalculateViewerCount(roomId);
    broadcast(roomId, { type: 'viewer:count', count });
  }
  meta.roomId = null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseClientEvent(raw: string): ClientEvent | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || typeof parsed.type !== 'string') return null;
    switch (parsed.type) {
      case 'room:join': {
        if (typeof parsed.roomId !== 'string' || typeof parsed.sessionId !== 'string') {
          return null;
        }
        const pref =
          parsed.preferredRole === 'boy' || parsed.preferredRole === 'girl'
            ? parsed.preferredRole
            : undefined;
        return {
          type: 'room:join',
          roomId: parsed.roomId,
          sessionId: parsed.sessionId.slice(0, 80),
          preferredRole: pref,
          name: typeof parsed.name === 'string' ? parsed.name : undefined,
        };
      }
      case 'role:switch': {
        if (parsed.targetRole !== 'boy' && parsed.targetRole !== 'girl') return null;
        return { type: 'role:switch', targetRole: parsed.targetRole };
      }
      case 'name:update': {
        if (typeof parsed.name !== 'string') return null;
        return { type: 'name:update', name: parsed.name };
      }
      case 'outfit:change': {
        if (
          typeof parsed.outfit !== 'string' ||
          !OUTFIT_IDS.includes(parsed.outfit as OutfitId)
        ) {
          return null;
        }
        return { type: 'outfit:change', outfit: parsed.outfit as OutfitId };
      }
      case 'couple:trigger': {
        if (parsed.action !== 'hug' && parsed.action !== 'kiss') return null;
        return { type: 'couple:trigger', action: parsed.action as CoupleActionType };
      }
      case 'chat:send': {
        if (typeof parsed.id !== 'string' || typeof parsed.text !== 'string') return null;
        return {
          type: 'chat:send',
          id: parsed.id.slice(0, 64),
          text: parsed.text,
        };
      }
      case 'chat:typing': {
        return { type: 'chat:typing', typing: Boolean(parsed.typing) };
      }
      case 'character:move': {
        if (
          typeof parsed.x !== 'number' ||
          (parsed.facing !== 'left' && parsed.facing !== 'right')
        ) {
          return null;
        }
        return { type: 'character:move', x: parsed.x, facing: parsed.facing };
      }
      case 'effect:trigger': {
        if (
          typeof parsed.effect !== 'string' ||
          !VALID_EFFECTS.has(parsed.effect as SceneEffect)
        ) {
          return null;
        }
        return {
          type: 'effect:trigger',
          effect: parsed.effect as SceneEffect,
          x: typeof parsed.x === 'number' ? clampCourtyardX(parsed.x) : undefined,
        };
      }
      case 'scene:tree_mode': {
        if (
          typeof parsed.mode !== 'string' ||
          !TREE_LIGHT_MODES.includes(parsed.mode as TreeLightMode)
        ) {
          return null;
        }
        return { type: 'scene:tree_mode', mode: parsed.mode as TreeLightMode };
      }
      case 'scene:snow_mode': {
        if (
          typeof parsed.mode !== 'string' ||
          !SNOW_MODES.includes(parsed.mode as SnowMode)
        ) {
          return null;
        }
        return { type: 'scene:snow_mode', mode: parsed.mode as SnowMode };
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/rooms/:roomId/status', (req, res) => {
    const room = getOrCreateRoom(req.params.roomId);
    res.json(getRoomSummary(room));
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  wss.on('connection', (ws) => {
    const meta: ClientConnection = {
      ws,
      roomId: null,
      sessionId: null,
      role: 'viewer',
      name: DEFAULT_NAMES.viewer,
      isAlive: true,
      lastChatAt: 0,
      lastMoveAt: 0,
      lastEffectAt: 0,
    };
    socketMeta.set(ws, meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (data) => {
      const event = parseClientEvent(data.toString());
      if (!event) {
        sendEvent(ws, { type: 'room:error', message: 'Dữ liệu không hợp lệ.' });
        return;
      }

      const now = Date.now();

      if (event.type === 'room:join') {
        const roomId = sanitizeRoomId(event.roomId);
        const sessionId = event.sessionId.trim() || crypto.randomUUID();
        if (meta.roomId && meta.roomId !== roomId) {
          detachClientFromRoom(meta);
        }
        const room = getOrCreateRoom(roomId);
        const assignment = resolveJoinRole(room, sessionId, event.preferredRole);
        const displayName = sanitizeName(event.name, assignment.role);

        meta.roomId = roomId;
        meta.sessionId = sessionId;
        meta.role = assignment.role;
        meta.name = displayName;
        getRoomSet(roomId).add(meta);

        let updatedChar = null;
        if (assignment.role === 'boy' || assignment.role === 'girl') {
          updatedChar = assignRoleToRoom(
            room,
            assignment.role,
            sessionId,
            event.name,
            now
          );
          if (updatedChar) {
            meta.name = updatedChar.name;
          }
        }

        const count = recalculateViewerCount(roomId);

        let reason: string | undefined;
        if (assignment.autoAssigned && assignment.role === 'girl') {
          reason = 'Đã tự động chọn nhân vật Nữ vì Nam đã vào trước.';
        } else if (assignment.autoAssigned && assignment.role === 'boy') {
          reason = 'Đã tự động chọn nhân vật Nam.';
        } else if (assignment.role === 'viewer') {
          reason = 'Cả hai nhân vật đều đang online, bạn đang xem trực tiếp.';
        }

        if (room.activeCoupleAction && !isCoupleActionActive(room.activeCoupleAction, now)) {
          room.activeCoupleAction = null;
        }

        sendEvent(ws, {
          type: 'room:state',
          state: {
            ...room,
            characters: {
              boy: { ...room.characters.boy },
              girl: { ...room.characters.girl },
            },
            messages: [...room.messages],
          },
          assignedRole: assignment.role,
          autoAssigned: assignment.autoAssigned,
          reason,
        });

        if (updatedChar) {
          broadcast(roomId, { type: 'character:updated', character: updatedChar }, ws);
        }
        broadcast(roomId, { type: 'viewer:count', count }, ws);
        return;
      }

      if (!meta.roomId || !meta.sessionId) {
        return;
      }
      const room = rooms.get(meta.roomId);
      if (!room) return;

      switch (event.type) {
        case 'role:switch': {
          const target: CharacterRole = event.targetRole;
          if (meta.role === target) return;
          if (room.characters[target].connected) {
            sendEvent(ws, {
              type: 'room:error',
              message:
                target === 'boy'
                  ? 'Nhân vật Nam đang có người sử dụng.'
                  : 'Nhân vật Nữ đang có người sử dụng.',
            });
            return;
          }
          const prevRole = meta.role;
          if (prevRole === 'boy' || prevRole === 'girl') {
            const released = releaseCharacterBySession(room, prevRole, meta.sessionId);
            if (released) {
              broadcast(meta.roomId, { type: 'character:updated', character: released });
            }
          }
          meta.role = target;
          const nextName =
            meta.name === DEFAULT_NAMES[prevRole] ? DEFAULT_NAMES[target] : meta.name;
          meta.name = nextName;
          const assigned = assignRoleToRoom(room, target, meta.sessionId, nextName, now);
          const count = recalculateViewerCount(meta.roomId);

          sendEvent(ws, {
            type: 'room:state',
            state: {
              ...room,
              characters: {
                boy: { ...room.characters.boy },
                girl: { ...room.characters.girl },
              },
              messages: [...room.messages],
            },
            assignedRole: target,
            autoAssigned: false,
            reason:
              target === 'boy'
                ? 'Đã chuyển sang nhân vật Nam.'
                : 'Đã chuyển sang nhân vật Nữ.',
          });
          if (assigned) {
            broadcast(
              meta.roomId,
              { type: 'character:updated', character: assigned },
              ws
            );
          }
          broadcast(meta.roomId, { type: 'viewer:count', count }, ws);
          break;
        }

        case 'name:update': {
          const cleaned = sanitizeName(event.name, meta.role);
          meta.name = cleaned;
          if (meta.role === 'boy' || meta.role === 'girl') {
            const char = room.characters[meta.role];
            char.name = cleaned;
            char.lastActiveAt = now;
            broadcast(meta.roomId, {
              type: 'character:updated',
              character: { ...char },
            });
          }
          break;
        }

        case 'outfit:change': {
          if (meta.role !== 'boy' && meta.role !== 'girl') return;
          const char = room.characters[meta.role];
          char.outfit = sanitizeOutfitId(event.outfit);
          char.lastActiveAt = now;
          broadcast(meta.roomId, {
            type: 'character:updated',
            character: { ...char },
          });
          break;
        }

        case 'couple:trigger': {
          if (now - meta.lastEffectAt < 350) return;
          meta.lastEffectAt = now;
          const action = createCoupleAction(
            room,
            event.action,
            meta.role,
            crypto.randomUUID(),
            now
          );
          room.activeCoupleAction = action;
          broadcast(meta.roomId, { type: 'couple:action', action });
          break;
        }

        case 'chat:send': {
          if (now - meta.lastChatAt < 250) return;
          const text = sanitizeChatText(event.text);
          if (!text) return;
          meta.lastChatAt = now;
          const msgId = event.id.trim() || crypto.randomUUID();
          const message = {
            id: msgId,
            role: meta.role,
            senderName: meta.name,
            text,
            createdAt: now,
          };
          const result = appendChatMessage(room, message);
          if (!result.added) return;

          broadcast(meta.roomId, { type: 'chat:message', message });
          if (result.updatedCharacter) {
            broadcast(meta.roomId, {
              type: 'character:updated',
              character: result.updatedCharacter,
            });
          }
          break;
        }

        case 'chat:typing': {
          if (meta.role !== 'boy' && meta.role !== 'girl') return;
          const char = room.characters[meta.role];
          if (char.typing !== event.typing) {
            char.typing = event.typing;
            broadcast(
              meta.roomId,
              { type: 'chat:typing', role: meta.role, typing: event.typing },
              ws
            );
          }
          break;
        }

        case 'character:move': {
          if (meta.role !== 'boy' && meta.role !== 'girl') return;
          if (now - meta.lastMoveAt < 35) return;
          meta.lastMoveAt = now;
          const char = room.characters[meta.role];
          char.x = clampCourtyardX(event.x);
          char.facing = event.facing;
          char.lastActiveAt = now;
          broadcast(
            meta.roomId,
            { type: 'character:updated', character: { ...char } },
            ws
          );
          break;
        }

        case 'effect:trigger': {
          if (now - meta.lastEffectAt < 350) return;
          meta.lastEffectAt = now;
          broadcast(meta.roomId, {
            type: 'effect:triggered',
            payload: {
              id: crypto.randomUUID(),
              effect: event.effect,
              byRole: meta.role,
              x: event.x,
              createdAt: now,
            },
          });
          break;
        }

        case 'scene:tree_mode': {
          room.treeLightMode = event.mode;
          broadcast(meta.roomId, {
            type: 'scene:updated',
            treeLightMode: room.treeLightMode,
            snowMode: room.snowMode,
          });
          break;
        }

        case 'scene:snow_mode': {
          room.snowMode = event.mode;
          broadcast(meta.roomId, {
            type: 'scene:updated',
            treeLightMode: room.treeLightMode,
            snowMode: room.snowMode,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      detachClientFromRoom(meta);
    });

    ws.on('error', () => {
      detachClientFromRoom(meta);
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      const meta = socketMeta.get(client);
      if (!meta) continue;
      if (!meta.isAlive) {
        client.terminate();
        continue;
      }
      meta.isAlive = false;
      client.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Christmas real-time server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
