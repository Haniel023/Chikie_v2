import { Router, Response } from 'express';
import { Server } from 'socket.io';
import { IsNull } from 'typeorm';
import { AppDataSource, roomRepo, memberRepo, receiptRepo, dmKeyRepo } from '../lib/dataSource.js';
import { Room } from '../entities/Room.js';
import { RoomMember } from '../entities/RoomMember.js';
import { DmKey } from '../entities/DmKey.js';
import { requireAuth, AuthRequest } from '../middleware/auth.js';
import { generateRoomKey } from '../lib/crypto.js';
import { getRoomForClient, sanitizeRoom } from '../services/roomService.js';

let _io: Server | null = null;
export function setIo(io: Server) { _io = io; }

const router = Router();
router.use(requireAuth);

// ── Helper: load a room with members + last msg + receipts for client ─────────
async function loadRoomForResponse(roomId: string, myUserId?: string) {
  const room = await roomRepo().findOne({
    where: { id: roomId },
    relations: { members: { user: true }, dmKey: true },
  });
  if (!room) return null;

  const lastMsgs = await AppDataSource.query(
    `SELECT m."id", m."room_id", m."user_id", m."content", m."iv", m."media_url",
            m."edited_at", m."deleted_at", m."created_at",
            u."id" AS "u_id", u."username" AS "u_username", u."avatar_url" AS "u_avatar_url"
     FROM "messages" m
     LEFT JOIN "users" u ON u."id" = m."user_id"
     WHERE m."room_id" = :roomId
     ORDER BY m."created_at" DESC
     FETCH FIRST 1 ROWS ONLY`,
    [roomId]
  );

  const messages = (lastMsgs ?? []).map((r: any) => ({
    id: r.ID ?? r.id,
    roomId: r.ROOM_ID ?? r.room_id,
    userId: r.USER_ID ?? r.user_id,
    content: r.CONTENT ?? r.content,
    iv: r.IV ?? r.iv,
    mediaUrl: r.MEDIA_URL ?? r.media_url,
    editedAt: r.EDITED_AT ?? r.edited_at,
    deletedAt: r.DELETED_AT ?? r.deleted_at,
    createdAt: r.CREATED_AT ?? r.created_at,
    user: r['u_id'] || r['U_ID'] ? {
      id: r['U_ID'] ?? r['u_id'],
      username: r['U_USERNAME'] ?? r['u_username'],
      avatarUrl: r['U_AVATAR_URL'] ?? r['u_avatar_url'],
    } : null,
  }));

  // Read receipts for all members of this room
  const receipts = await receiptRepo().find({ where: { roomId } });
  const readReceiptsMap = receipts.reduce((acc, r) => {
    acc[r.userId] = r.lastRead instanceof Date ? r.lastRead.toISOString() : String(r.lastRead);
    return acc;
  }, {} as Record<string, string>);

  // isPinned for the requesting user
  const myMember = myUserId
    ? (room.members as any[]).find((m: any) => m.userId === myUserId)
    : null;

  (room as any).messages = messages;
  const encKey = (room as any).dmKey?.encKey ?? null;
  const sanitized = sanitizeRoom(room as any, encKey);

  return {
    ...sanitized,
    isPinned: myMember?.isPinned ?? false,
    readReceipts: readReceiptsMap,
  };
}

// ── GET / — rooms the user has not hidden ─────────────────────────────────────
router.get('/', async (req: AuthRequest, res: Response) => {
  const memberships = await memberRepo().find({
    where: { userId: req.userId!, deletedAt: IsNull() },
    relations: { room: { members: { user: true }, dmKey: true } },
    order: { joinedAt: 'DESC' },
  });

  const rooms = await Promise.all(
    memberships.map((m) => loadRoomForResponse(m.roomId, req.userId!))
  );
  res.json(rooms.filter(Boolean));
});

// ── POST / — create a channel ─────────────────────────────────────────────────
router.post('/', async (req: AuthRequest, res: Response) => {
  const { name } = req.body as { name: string };
  if (!name) { res.status(400).json({ error: 'name is required' }); return; }

  const room = await AppDataSource.transaction(async (manager) => {
    const r = manager.create(Room, { name, isDm: false });
    await manager.save(r);
    const member = manager.create(RoomMember, { roomId: r.id, userId: req.userId! });
    await manager.save(member);
    return r;
  });

  res.json(await loadRoomForResponse(room.id, req.userId!));
});

// ── POST /dm — start or get a DM ─────────────────────────────────────────────
router.post('/dm', async (req: AuthRequest, res: Response) => {
  const { targetUserId } = req.body as { targetUserId: string };
  if (!targetUserId) { res.status(400).json({ error: 'targetUserId is required' }); return; }

  const existing = await AppDataSource.query(
    `SELECT r."id" FROM "rooms" r
     JOIN "room_members" m1 ON m1."room_id" = r."id" AND m1."user_id" = :myId
     JOIN "room_members" m2 ON m2."room_id" = r."id" AND m2."user_id" = :targetId
     WHERE r."is_dm" = 1
     FETCH FIRST 1 ROWS ONLY`,
    [req.userId, targetUserId]
  );

  if (existing?.length) {
    const roomId = existing[0].ID ?? existing[0].id;
    await memberRepo().update({ roomId, userId: req.userId! }, { deletedAt: null as any });
    res.json(await loadRoomForResponse(roomId, req.userId!));
    return;
  }

  const { encKey } = generateRoomKey();
  const room = await AppDataSource.transaction(async (manager) => {
    const r = manager.create(Room, { isDm: true });
    await manager.save(r);
    await manager.save(manager.create(RoomMember, { roomId: r.id, userId: req.userId! }));
    await manager.save(manager.create(RoomMember, { roomId: r.id, userId: targetUserId }));
    await manager.save(manager.create(DmKey, { roomId: r.id, encKey }));
    return r;
  });

  const sanitized = await loadRoomForResponse(room.id, req.userId!);

  if (_io && sanitized) {
    const sockets = await _io.fetchSockets();
    const target = sockets.find((s: any) => s.userId === targetUserId);
    if (target) {
      target.join(room.id);
      target.emit('room_created', sanitized);
    }
  }

  res.json(sanitized);
});

// ── POST /:id/join ────────────────────────────────────────────────────────────
router.post('/:id/join', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const existing = await memberRepo().findOne({ where: { roomId: id, userId: req.userId! } });
  if (existing) {
    existing.deletedAt = null;
    await memberRepo().save(existing);
  } else {
    await memberRepo().save(memberRepo().create({ roomId: id, userId: req.userId! }));
  }
  res.json({ ok: true });
});

// ── POST /:id/pin — toggle pin for requesting user ────────────────────────────
router.post('/:id/pin', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const member = await memberRepo().findOne({ where: { roomId: id, userId: req.userId! } });
  if (!member) { res.status(403).json({ error: 'Not a member' }); return; }
  member.isPinned = !member.isPinned;
  await memberRepo().save(member);
  res.json({ isPinned: member.isPinned });
});

// ── DELETE /:id — hide for requesting user only ───────────────────────────────
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const member = await memberRepo().findOne({ where: { roomId: id, userId: req.userId! } });
  if (!member) { res.status(403).json({ error: 'Not a member' }); return; }

  member.deletedAt = new Date();
  await memberRepo().save(member);

  if (_io) {
    const sockets = await _io.fetchSockets();
    sockets
      .filter((s: any) => s.userId === req.userId)
      .forEach((s) => s.emit('room_deleted', { roomId: id }));
  }

  res.json({ ok: true });
});

export default router;
