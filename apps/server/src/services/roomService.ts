import { AppDataSource } from '../lib/dataSource.js';
import { Room } from '../entities/Room.js';
import { decryptMessage } from '../lib/crypto.js';

// Shared relation options for room queries — equivalent to the old Prisma roomInclude
export const ROOM_RELATIONS = {
  members: { user: true },
  dmKey: true,
};

export function sanitizeRoom(room: Room & { messages?: any[] }, dmKey?: string | null): any {
  const msgs = (room as any).messages ?? [];
  if (room.isDm && dmKey && msgs.length) {
    const msg = msgs[0];
    if (msg?.content && msg?.iv) {
      try {
        msg.content = decryptMessage(msg.content, msg.iv, dmKey);
        msg.iv = undefined;
      } catch {
        msg.content = '🔒 Encrypted message';
      }
    }
  }
  const { dmKey: _dk, ...rest } = room as any;
  return { ...rest, messages: msgs };
}

export async function getRoomForClient(roomId: string): Promise<any | null> {
  const roomWithMembers = await AppDataSource.getRepository(Room).findOne({
    where: { id: roomId },
    relations: { members: { user: true }, dmKey: true },
  });
  if (!roomWithMembers) return null;

  // Load the last message separately to attach as preview
  const lastMsg = await AppDataSource.query(
    `SELECT m."id", m."room_id", m."user_id", m."content", m."iv", m."media_url",
            m."edited_at", m."deleted_at", m."created_at",
            u."username", u."avatar_url"
     FROM "messages" m
     LEFT JOIN "users" u ON u."id" = m."user_id"
     WHERE m."room_id" = :roomId
     ORDER BY m."created_at" DESC
     FETCH FIRST 1 ROWS ONLY`,
    [roomId]
  );

  (roomWithMembers as any).messages = lastMsg ?? [];
  const dmKey = (roomWithMembers as any).dmKey?.encKey ?? null;
  return sanitizeRoom(roomWithMembers as any, dmKey);
}
