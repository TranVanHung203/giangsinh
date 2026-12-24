import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendChatMessage,
  assignRoleToRoom,
  clampCourtyardX,
  COURTYARD_MAX_X,
  COURTYARD_MIN_X,
  createRoomState,
  cycleSnowMode,
  cycleTreeLightMode,
  MAX_CHAT_LENGTH,
  releaseCharacterBySession,
  resolveJoinRole,
  sanitizeChatText,
  sanitizeRoomId,
} from './roomLogic';

test('first user choosing boy gets boy, second user auto-receives girl', () => {
  const room = createRoomState('noel');

  const first = resolveJoinRole(room, 'session-1', 'boy');
  assert.deepEqual(first, { role: 'boy', autoAssigned: false, reclaimed: false });
  assignRoleToRoom(room, first.role, 'session-1', 'Minh', 1000);

  const second = resolveJoinRole(room, 'session-2');
  assert.deepEqual(second, { role: 'girl', autoAssigned: true, reclaimed: false });
  assignRoleToRoom(room, second.role, 'session-2', undefined, 2000);

  assert.equal(room.characters.boy.connected, true);
  assert.equal(room.characters.girl.connected, true);
  assert.equal(room.characters.girl.name, 'Cô gái');
});

test('second user even requesting occupied boy automatically gets girl', () => {
  const room = createRoomState('noel');
  assignRoleToRoom(room, 'boy', 'session-1', 'Anh', 1000);

  const second = resolveJoinRole(room, 'session-2', 'boy');
  assert.deepEqual(second, { role: 'girl', autoAssigned: true, reclaimed: false });
});

test('same session reclaims its existing slot on reconnect', () => {
  const room = createRoomState('noel');
  assignRoleToRoom(room, 'boy', 'session-1', 'Hoàng', 1000);

  const rejoined = resolveJoinRole(room, 'session-1', 'girl');
  assert.deepEqual(rejoined, { role: 'boy', autoAssigned: false, reclaimed: true });
});

test('third user becomes viewer when both boy and girl are occupied', () => {
  const room = createRoomState('noel');
  assignRoleToRoom(room, 'boy', 'session-1', 'A', 1000);
  assignRoleToRoom(room, 'girl', 'session-2', 'B', 1100);

  const third = resolveJoinRole(room, 'session-3');
  assert.deepEqual(third, { role: 'viewer', autoAssigned: true, reclaimed: false });
});

test('releasing boy frees only boy slot while girl stays connected', () => {
  const room = createRoomState('noel');
  assignRoleToRoom(room, 'boy', 's1', 'Nam', 1000);
  assignRoleToRoom(room, 'girl', 's2', 'Nữ', 1000);

  releaseCharacterBySession(room, 'boy', 's1');
  assert.equal(room.characters.boy.connected, false);
  assert.equal(room.characters.girl.connected, true);

  const newcomer = resolveJoinRole(room, 's3');
  assert.deepEqual(newcomer, { role: 'boy', autoAssigned: true, reclaimed: false });
});

test('chat messages are trimmed, length-capped, and idempotent by id', () => {
  const room = createRoomState('noel');
  assignRoleToRoom(room, 'boy', 's1', 'Nam', 1000);

  assert.equal(sanitizeChatText('   '), '');
  assert.equal(sanitizeChatText('Chào   em  nhé!'), 'Chào em nhé!');
  assert.equal(sanitizeChatText('a'.repeat(300)).length, MAX_CHAT_LENGTH);

  const msg = {
    id: 'msg-1',
    role: 'boy' as const,
    senderName: 'Nam',
    text: 'Giáng sinh an lành!',
    createdAt: 1500,
  };

  const firstAdd = appendChatMessage(room, msg);
  assert.equal(firstAdd.added, true);
  assert.equal(room.characters.boy.activeBubble?.text, 'Giáng sinh an lành!');

  const duplicateAdd = appendChatMessage(room, msg);
  assert.equal(duplicateAdd.added, false);
  assert.equal(room.messages.length, 1);
});

test('courtyard x position clamps safely and room id sanitizes', () => {
  assert.equal(clampCourtyardX(-1), COURTYARD_MIN_X);
  assert.equal(clampCourtyardX(2), COURTYARD_MAX_X);
  assert.equal(clampCourtyardX(0.45), 0.45);
  assert.equal(sanitizeRoomId(' Noel 2026!@# '), 'noel2026');
  assert.equal(sanitizeRoomId('   '), 'noel');
});

test('tree light and snow mode cycles wrap around cleanly', () => {
  assert.equal(cycleTreeLightMode('warm_gold'), 'rainbow');
  assert.equal(cycleTreeLightMode('rose_gold'), 'warm_gold');
  assert.equal(cycleSnowMode('gentle'), 'blizzard');
  assert.equal(cycleSnowMode('crystal'), 'gentle');
});
