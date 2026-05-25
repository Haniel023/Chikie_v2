import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { IsNull, Not } from 'typeorm';
import { AppDataSource, memberRepo, messageRepo, roomRepo, receiptRepo } from '../lib/dataSource.js';
import { Message } from '../entities/Message.js';
import { ReadReceipt } from '../entities/ReadReceipt.js';
import { redis } from '../lib/redis.js';
import { encryptMessage } from '../lib/crypto.js';
import { getRoomForClient } from '../services/roomService.js';
import { sendPushToUser } from '../routes/push.js';

interface AuthSocket extends Socket {
  userId?: string;
}

export function registerSocketHandlers(io: Server) {
  // Auth middleware
  io.use((socket: AuthSocket, next) => {
    const token = socket.handshake.auth.token as string;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as { sub: string };
      socket.userId = payload.sub;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket: AuthSocket) => {
    const userId = socket.userId!;

    // Auto-join all rooms this user belongs to (deletedAt IS NULL)
    const memberships = await memberRepo().find({
      where: { userId, deletedAt: IsNull() },
    });
    for (const m of memberships) socket.join(m.roomId);

    redis.setex(`presence:${userId}`, 35, '1').catch(() => {});
    io.emit('presence', { userId, online: true });

    socket.on('heartbeat', () => redis.setex(`presence:${userId}`, 35, '1').catch(() => {}));

    socket.on('join_room', async (roomId: string) => {
      const member = await memberRepo().findOne({ where: { roomId, userId } });
      if (!member) return;
      socket.join(roomId);
    });

    // ── Send message ─────────────────────────────────────────────────────────
    socket.on('send_message', async ({ roomId, content }: { roomId: string; content: string }) => {
      const member = await memberRepo().findOne({ where: { roomId, userId } });
      if (!member || !content?.trim()) return;

      const room = await roomRepo().findOne({ where: { id: roomId }, relations: { dmKey: true } });
      if (!room) return;

      let storedContent = content.trim();
      let iv: string | undefined;

      if (room.isDm && (room as any).dmKey) {
        const encrypted = encryptMessage(storedContent, (room as any).dmKey.encKey);
        storedContent = encrypted.content;
        iv = encrypted.iv;
      }

      const msg = messageRepo().create({ roomId, userId, content: storedContent, iv: iv ?? null });
      await messageRepo().save(msg);

      const saved = await messageRepo().findOne({
        where: { id: msg.id },
        relations: { user: true },
      });

      // Un-hide room for any members who had deleted it
      const hiddenMembers = await memberRepo().find({
        where: { roomId, deletedAt: Not(IsNull()) },
      });
      if (hiddenMembers.length > 0) {
        for (const hm of hiddenMembers) {
          hm.deletedAt = null;
          await memberRepo().save(hm);
        }
        const roomData = await getRoomForClient(roomId);
        if (roomData) {
          const allSockets = await io.fetchSockets();
          for (const hm of hiddenMembers) {
            const target = allSockets.find((s: any) => s.userId === hm.userId);
            if (target) {
              target.join(roomId);
              target.emit('room_created', roomData);
            }
          }
        }
      }

      // Emit plaintext to all room clients
      const outgoing = { ...saved, content: content.trim(), iv: undefined };
      io.to(roomId).emit('receive_message', outgoing);

      // Push notification to offline members (not the sender)
      const allMembers = await memberRepo().find({ where: { roomId, deletedAt: IsNull() } });
      const onlineSockets = await io.fetchSockets();
      const onlineUserIds = new Set(onlineSockets.map((s: any) => s.userId as string));
      const senderName = saved?.user?.username ?? 'Someone';
      const previewText = content.trim().length > 60
        ? content.trim().slice(0, 60) + '…'
        : content.trim();

      await Promise.allSettled(
        allMembers
          .filter((m) => m.userId !== userId && !onlineUserIds.has(m.userId))
          .map((m) =>
            sendPushToUser(m.userId, {
              title: senderName,
              body: previewText,
              roomId,
            })
          )
      );
    });

    // ── Typing ───────────────────────────────────────────────────────────────
    socket.on('typing_start', ({ roomId }: { roomId: string }) =>
      socket.to(roomId).emit('typing', { userId, roomId, typing: true })
    );
    socket.on('typing_stop', ({ roomId }: { roomId: string }) =>
      socket.to(roomId).emit('typing', { userId, roomId, typing: false })
    );

    // ── Edit message ─────────────────────────────────────────────────────────
    socket.on('edit_message', async ({ messageId, content }: { messageId: string; content: string }) => {
      const msg = await messageRepo().findOne({ where: { id: messageId }, relations: { user: true } });
      if (!msg || msg.userId !== userId || msg.deletedAt) return;
      msg.content = content;
      msg.editedAt = new Date();
      await messageRepo().save(msg);
      io.to(msg.roomId).emit('message_edited', msg);
    });

    // ── Delete message ────────────────────────────────────────────────────────
    socket.on('delete_message', async ({ messageId }: { messageId: string }) => {
      const msg = await messageRepo().findOne({ where: { id: messageId } });
      if (!msg || msg.userId !== userId) return;
      msg.content = null;
      msg.iv = null;
      msg.deletedAt = new Date();
      await messageRepo().save(msg);
      io.to(msg.roomId).emit('message_deleted', { id: msg.id, roomId: msg.roomId });
    });

    // ── Read receipt ──────────────────────────────────────────────────────────
    socket.on('mark_read', async ({ roomId }: { roomId: string }) => {
      let receipt = await receiptRepo().findOne({ where: { roomId, userId } });
      if (receipt) {
        receipt.lastRead = new Date();
        await receiptRepo().save(receipt);
      } else {
        receipt = receiptRepo().create({ roomId, userId, lastRead: new Date() });
        await receiptRepo().save(receipt);
      }
      io.to(roomId).emit('read_receipt', { roomId, userId, lastRead: receipt.lastRead });
    });

    socket.on('disconnect', async () => {
      redis.del(`presence:${userId}`).catch(() => {});
      io.emit('presence', { userId, online: false });
    });
  });
}
