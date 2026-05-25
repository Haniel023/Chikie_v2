import { Router, Response } from 'express';
import webpush from 'web-push';
import { pushSubRepo } from '../lib/dataSource.js';
import { PushSubscription } from '../entities/PushSubscription.js';
import { requireAuth, AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// GET /push/vapid-public-key — client needs this to subscribe
router.get('/vapid-public-key', (_req, res: Response) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY ?? '' });
});

// POST /push/subscribe — save or update a push subscription
router.post('/subscribe', async (req: AuthRequest, res: Response) => {
  const { endpoint, keys } = req.body as {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  };

  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    res.status(400).json({ error: 'Invalid subscription' });
    return;
  }

  // Upsert: same endpoint → update auth keys (can rotate), else create
  let sub = await pushSubRepo().findOne({ where: { endpoint } });
  if (sub) {
    sub.p256dh = keys.p256dh;
    sub.auth = keys.auth;
  } else {
    sub = pushSubRepo().create({
      userId: req.userId!,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
    });
  }
  await pushSubRepo().save(sub);
  res.json({ ok: true });
});

// DELETE /push/unsubscribe — remove subscription
router.delete('/unsubscribe', async (req: AuthRequest, res: Response) => {
  const { endpoint } = req.body as { endpoint: string };
  if (endpoint) {
    await pushSubRepo().delete({ endpoint, userId: req.userId! });
  }
  res.json({ ok: true });
});

// ── Helper: send a push notification to a user ───────────────────────────────
export async function sendPushToUser(
  userId: string,
  payload: { title: string; body: string; roomId?: string }
) {
  const subs = await pushSubRepo().find({ where: { userId } });
  const dead: string[] = [];

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload)
        );
      } catch (err: any) {
        // 404/410 = subscription expired — mark for cleanup
        if (err.statusCode === 404 || err.statusCode === 410) dead.push(sub.endpoint);
      }
    })
  );

  if (dead.length > 0) {
    await Promise.allSettled(dead.map((ep) => pushSubRepo().delete({ endpoint: ep })));
  }
}

export default router;
