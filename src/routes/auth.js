// /api/auth – registracija, prisijungimas, žetonų atnaujinimas, atsijungimas, mano profilis
const express = require('express');
const bcrypt = require('bcryptjs');
const { User, Session } = require('../models');
const { validate, HttpError } = require('../errors');
const { registerSchema, loginSchema } = require('../validation');
const {
  REFRESH_COOKIE, hashToken, newRefreshToken, refreshExpiry, setRefreshCookie, clearRefreshCookie,
  startSession, tokenResponse, publicUser, bearerToken, verifyAccessToken, authenticate, unauthorized,
} = require('../auth');

const router = express.Router();
const BCRYPT_ROUNDS = 10;
// Naudojama, kai naudotojas nerastas, kad atsakymo laikas neišduotų, ar toks el. paštas egzistuoja
const DUMMY_HASH = bcrypt.hashSync('dummy-password-1', BCRYPT_ROUNDS);

const authLinks = {
  me: { href: '/api/auth/me' },
  refresh: { href: '/api/auth/refresh', method: 'POST' },
  logout: { href: '/api/auth/logout', method: 'POST' },
};

// POST /api/auth/register – naujas naudotojas visada gauna PATIENT rolę
router.post('/register', async (req, res) => {
  const data = validate(registerSchema, req.body);
  if (await User.count({ where: { email: data.email } })) {
    throw new HttpError(409, 'A user with this email already exists');
  }
  const user = await User.create({
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    role: 'PATIENT',
    passwordHash: await bcrypt.hash(data.password, BCRYPT_ROUNDS),
  });
  const body = await startSession(res, user);
  res.status(201).location('/api/auth/me').json({ ...body, _links: authLinks });
});

// POST /api/auth/login – el. paštas + slaptažodis -> access žetonas (atsakyme) + refresh žetonas (slapuke)
router.post('/login', async (req, res) => {
  const data = validate(loginSchema, req.body);
  const user = await User.scope('withPassword').findOne({ where: { email: data.email } });
  const ok = await bcrypt.compare(data.password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Invalid email or password');
  const body = await startSession(res, user);
  res.json({ ...body, _links: authLinks });
});

// POST /api/auth/refresh – pagal refresh slapuką išduoda naują access žetoną.
// Rotacija: kiekvieną kartą išduodamas ir naujas refresh žetonas, senasis nebegalioja.
// Jei pateikiamas jau panaudotas (senas) refresh žetonas – laikoma, kad jis pavogtas, ir sesija atšaukiama.
router.post('/refresh', async (req, res) => {
  const token = req.cookies[REFRESH_COOKIE];
  if (!token) throw unauthorized('Refresh token missing');
  const hash = hashToken(token);

  const session = await Session.findOne({ where: { tokenHash: hash } });
  if (!session) {
    const reused = await Session.findOne({ where: { previousTokenHash: hash } });
    if (reused && !reused.revokedAt) await reused.update({ revokedAt: new Date() });
    clearRefreshCookie(res);
    throw unauthorized(reused ? 'Refresh token reuse detected, session revoked' : 'Invalid refresh token');
  }
  if (session.revokedAt || session.expiresAt <= new Date()) {
    clearRefreshCookie(res);
    throw unauthorized('Session expired or revoked, please log in again');
  }
  const user = await User.findByPk(session.userId);
  if (!user) throw unauthorized('User no longer exists');

  const newToken = newRefreshToken();
  await session.update({ previousTokenHash: hash, tokenHash: hashToken(newToken), expiresAt: refreshExpiry() });
  setRefreshCookie(res, newToken, session.expiresAt);
  res.json({ ...tokenResponse(user, session.id), _links: authLinks });
});

// POST /api/auth/logout – atšaukia sesiją: nebegalioja nei refresh, nei su ja išduoti access žetonai
router.post('/logout', async (req, res) => {
  const cookieToken = req.cookies[REFRESH_COOKIE];
  const access = bearerToken(req);
  if (!cookieToken && !access) throw unauthorized('Authentication required');

  let session = null;
  if (cookieToken) session = await Session.findOne({ where: { tokenHash: hashToken(cookieToken) } });
  if (!session && access) {
    // atsijungti galima ir su pasibaigusiu access žetonu – svarbu tik, kad jis būtų tikras (pasirašytas)
    const user = await verifyAccessToken(access, { ignoreExpiration: true }).catch(() => null);
    if (user) session = await Session.findByPk(user.sessionId);
  }
  if (session && !session.revokedAt) await session.update({ revokedAt: new Date() });
  clearRefreshCookie(res);
  res.status(204).end();
});

// GET /api/auth/me – prisijungusio naudotojo profilis
router.get('/me', authenticate, async (req, res) => {
  const user = await User.findByPk(req.user.id);
  if (!user) throw unauthorized('User no longer exists');
  res.json({ ...publicUser(user), _links: { self: { href: '/api/auth/me' }, ...authLinks } });
});

module.exports = { router };
