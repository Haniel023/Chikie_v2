import { Router, Response } from 'express';
import { LessThan } from 'typeorm';
import { messageRepo, memberRepo, roomRepo } from '../lib/dataSource.js';
import { requireAuth, AuthRequest } from '../middleware/auth.js';
import { decryptMessage } from '../lib/crypto.js';

const router = Router();
router.use(requireAuth);

// Get paginated messages for a room (cursor = ISO createdAt of oldest loaded msg)
router.get('/:roomId', async (req: AuthRequest, res: Response) => {
  const { roomId } = req.params;
  const cursor = req.query.cursor as string | undefined;
  const limit = 40;

  const member = await memberRepo().findOne({
    where: { roomId, userId: req.userId!, deletedAt: undefined },
  });
  if (!member) { res.status(403).json({ error: 'Not a member' }); return; }

  const room = await roomRepo().findOne({ where: { id: roomId }, relations: ['dmKey'] });
  if (!room) { res.status(404).json({ error: 'Room not found' }); return; }

  const messages = await messageRepo().find({
    where: {
      roomId,
      ...(cursor ? { createdAt: LessThan(new Date(cursor)) } : {}),
    },
    relations: { user: true },
    order: { createdAt: 'DESC' },
    take: limit,
  });

  const result = messages.map((m) => {
    if (room.isDm && room.dmKey && m.content && m.iv) {
      try {
        return { ...m, content: decryptMessage(m.content, m.iv, room.dmKey.encKey), iv: undefined };
      } catch {
        return { ...m, content: '[decryption error]', iv: undefined };
      }
    }
    return m;
  });

  res.json(result.reverse());
});

// Edit a message
router.patch('/:id', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { content } = req.body as { content: string };
  const msg = await messageRepo().findOne({ where: { id } });
  if (!msg || msg.userId !== req.userId) { res.status(403).json({ error: 'Forbidden' }); return; }
  if (msg.deletedAt) { res.status(400).json({ error: 'Message is deleted' }); return; }
  msg.content = content;
  msg.editedAt = new Date();
  await messageRepo().save(msg);
  res.json(msg);
});

// Soft delete a message
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const msg = await messageRepo().findOne({ where: { id } });
  if (!msg || msg.userId !== req.userId) { res.status(403).json({ error: 'Forbidden' }); return; }
  msg.content = null;
  msg.iv = null;
  msg.deletedAt = new Date();
  await messageRepo().save(msg);
  res.json(msg);
});

export default router;
