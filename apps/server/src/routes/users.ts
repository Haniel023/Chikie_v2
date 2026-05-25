import { Router, Response } from 'express';
import { ILike } from 'typeorm';
import { userRepo } from '../lib/dataSource.js';
import { requireAuth, AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/me', async (req: AuthRequest, res: Response) => {
  const user = await userRepo().findOne({
    where: { id: req.userId },
    select: { id: true, username: true, email: true, avatarUrl: true, createdAt: true },
  });
  if (!user) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(user);
});

router.get('/search', async (req: AuthRequest, res: Response) => {
  const q = (req.query.q as string) ?? '';
  if (q.length < 2) { res.json([]); return; }
  const users = await userRepo().find({
    where: [
      { username: ILike(`%${q}%`) },
      { email: ILike(`%${q}%`) },
    ],
    select: { id: true, username: true, avatarUrl: true },
    take: 10,
  });
  // Exclude the requesting user
  res.json(users.filter((u) => u.id !== req.userId));
});

export default router;
