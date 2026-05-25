import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import { userRepo, oauthRepo } from '../lib/dataSource.js';
import { User } from '../entities/User.js';
import { OAuthAccount } from '../entities/OAuthAccount.js';
import { signToken } from '../middleware/auth.js';

const router = Router();

// ── Passport strategies ──────────────────────────────────────────────────────

passport.use(
  new LocalStrategy({ usernameField: 'email' }, async (email, password, done) => {
    try {
      const user = await userRepo().findOne({ where: { email } });
      if (!user || !user.password) return done(null, false);
      const valid = await bcrypt.compare(password, user.password);
      if (!valid) return done(null, false);
      return done(null, user);
    } catch (e) { return done(e); }
  })
);

async function findOrCreateOAuth(
  provider: string, providerId: string,
  email: string, username: string, avatarUrl?: string
) {
  const existing = await oauthRepo().findOne({
    where: { provider, providerId },
    relations: ['user'],
  });
  if (existing) return existing.user;

  let user = await userRepo().findOne({ where: { email } });
  if (!user) {
    user = userRepo().create({ email, username, avatarUrl: avatarUrl ?? null });
    await userRepo().save(user);
  }
  const account = oauthRepo().create({ userId: user.id, provider, providerId });
  await oauthRepo().save(account);
  return user;
}

if (process.env.GOOGLE_CLIENT_ID) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        callbackURL: process.env.GOOGLE_CALLBACK_URL!,
      },
      async (_at, _rt, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value ?? '';
          const user = await findOrCreateOAuth('google', profile.id, email, profile.displayName, profile.photos?.[0]?.value);
          return done(null, user);
        } catch (e) { return done(e as Error); }
      }
    )
  );
}

if (process.env.GITHUB_CLIENT_ID) {
  passport.use(
    new GitHubStrategy(
      {
        clientID: process.env.GITHUB_CLIENT_ID!,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
        callbackURL: process.env.GITHUB_CALLBACK_URL!,
      },
      async (_at: string, _rt: string, profile: any, done: any) => {
        try {
          const email = profile.emails?.[0]?.value ?? `${profile.username}@github.local`;
          const user = await findOrCreateOAuth('github', profile.id, email, profile.username ?? profile.displayName, profile.photos?.[0]?.value);
          return done(null, user);
        } catch (e) { return done(e); }
      }
    )
  );
}

// ── Routes ────────────────────────────────────────────────────────────────────

router.post('/register', async (req: Request, res: Response) => {
  const { username, email, password } = req.body as { username: string; email: string; password: string };
  if (!username || !email || !password) {
    res.status(400).json({ error: 'username, email, and password are required' });
    return;
  }
  try {
    const existing = await userRepo().findOne({ where: [{ email }, { username }] });
    if (existing) { res.status(409).json({ error: 'Email or username already taken' }); return; }
    const hash = await bcrypt.hash(password, 12);
    const user = userRepo().create({ username, email, password: hash });
    await userRepo().save(user);
    res.json({ token: signToken(user.id), user: { id: user.id, username: user.username, email: user.email, avatarUrl: user.avatarUrl } });
  } catch {
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', (req: Request, res: Response, next) => {
  passport.authenticate('local', { session: false }, (err: Error, user: User | false) => {
    if (err || !user) { res.status(401).json({ error: 'Invalid credentials' }); return; }
    res.json({ token: signToken(user.id), user: { id: user.id, username: user.username, email: user.email, avatarUrl: user.avatarUrl } });
  })(req, res, next);
});

router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));
router.get('/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  (req: Request, res: Response) => {
    const user = req.user as User;
    res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${signToken(user.id)}`);
  }
);

router.get('/github', passport.authenticate('github', { scope: ['user:email'], session: false }));
router.get('/github/callback',
  passport.authenticate('github', { session: false, failureRedirect: '/login' }),
  (req: Request, res: Response) => {
    const user = req.user as User;
    res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${signToken(user.id)}`);
  }
);

export default router;
