// Autentifikacija ir autorizacija: JWT access žetonai, refresh žetonai, middleware
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { Session } = require('./models');
const { HttpError } = require('./errors');

// ------------------------------- Nustatymai -------------------------------
// Slaptas raktas HS256 parašui. Laikomas .env faile, į Git nepatenka.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET .env faile turi būti nustatytas ir ne trumpesnis nei 32 simboliai');
}
const ACCESS_TOKEN_TTL = process.env.ACCESS_TOKEN_TTL || '15m';            // access – trumpai
const REFRESH_TOKEN_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 7); // refresh – ilgiau
const JWT_ISSUER = 'medisera-api';
const JWT_AUDIENCE = 'medisera-client';
const REFRESH_COOKIE = 'refreshToken';
const ROLES = ['PATIENT', 'DOCTOR', 'ADMIN'];
// SameSite: 'strict' (numatyta) – kai sąsaja ir API tame pačiame domene.
// Jei jie skirtinguose domenuose (pvz. du atskiri Azure adresai), reikia 'none' – tada būtinas ir Secure.
const COOKIE_SAMESITE = (process.env.COOKIE_SAMESITE || 'strict').toLowerCase();
const cookieSecure = () => COOKIE_SAMESITE === 'none'
  || process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true';

// ------------------------------- Žetonai -------------------------------
// Access žetonas (JWT). Claims: sub – naudotojo ID, role – rolė, sid – sesijos ID,
// iat/exp – išdavimo ir galiojimo laikas, iss/aud – kas išdavė ir kam skirtas.
function signAccessToken(user, sessionId) {
  return jwt.sign({ role: user.role, sid: sessionId }, JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(user.id),
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

const accessTokenSeconds = () => {
  const { exp, iat } = jwt.decode(jwt.sign({}, 'x', { expiresIn: ACCESS_TOKEN_TTL }));
  return exp - iat;
};

// Refresh žetonas – atsitiktinė 48 baitų eilutė (ne JWT). DB saugoma tik jo SHA-256 maiša.
const newRefreshToken = () => crypto.randomBytes(48).toString('base64url');
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const refreshExpiry = () => new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

// Refresh žetonas siunčiamas tik httpOnly slapuke: JavaScript jo neperskaito (apsauga nuo XSS),
// SameSite=Strict – nesiunčiamas iš kitų svetainių (apsauga nuo CSRF),
// Secure – tik per HTTPS (įjungiama produkcijoje), path – tik /api/auth keliams.
function setRefreshCookie(res, token, expiresAt) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: COOKIE_SAMESITE,
    path: '/api/auth',
    expires: expiresAt,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: COOKIE_SAMESITE,
    path: '/api/auth',
  });
}

// Nauja sesija (login, register): sukuria refresh žetoną ir access žetoną
async function startSession(res, user) {
  const refreshToken = newRefreshToken();
  const session = await Session.create({
    userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: refreshExpiry(),
  });
  setRefreshCookie(res, refreshToken, session.expiresAt);
  return tokenResponse(user, session.id);
}

function tokenResponse(user, sessionId) {
  return {
    accessToken: signAccessToken(user, sessionId),
    tokenType: 'Bearer',
    expiresIn: accessTokenSeconds(),
    user: publicUser(user),
  };
}

const publicUser = (u) => ({
  id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email, role: u.role,
});

// Atšaukia visas naudotojo sesijas (pvz. pakeitus rolę) – jo žetonai nebegalioja
const revokeAllSessions = (userId) => Session.update(
  { revokedAt: new Date() }, { where: { userId, revokedAt: { [Op.is]: null } } },
);

// ------------------------------- Middleware -------------------------------
const unauthorized = (message) => new HttpError(401, message);
const forbidden = (message = 'You do not have permission to perform this action') => new HttpError(403, message);

// Ištraukia access žetoną iš antraštės "Authorization: Bearer <žetonas>"
function bearerToken(req) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// Patikrina parašą, galiojimą, iss/aud ir ar sesija neatšaukta. Grąžina { id, role, sessionId }.
async function verifyAccessToken(token, { ignoreExpiration = false } = {}) {
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],          // tik HS256 – atmetami žetonai su "alg: none" ar kitu algoritmu
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      ignoreExpiration,
    });
  } catch (err) {
    if (err.name === 'TokenExpiredError') throw unauthorized('Access token expired');
    throw unauthorized('Invalid access token');
  }
  const session = await Session.findByPk(payload.sid);
  if (!session || session.revokedAt || String(session.userId) !== payload.sub) {
    throw unauthorized('Session has been revoked, please log in again');
  }
  return { id: Number(payload.sub), role: payload.role, sessionId: payload.sid };
}

// Reikalauja prisijungimo: be galiojančio žetono – 401
async function authenticate(req, res, next) {
  const token = bearerToken(req);
  if (!token) throw unauthorized('Authentication required');
  req.user = await verifyAccessToken(token);
  next();
}

// Leidžia tik nurodytoms rolėms: kitoms – 403
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden();
  next();
};

module.exports = {
  ROLES, REFRESH_COOKIE,
  hashToken, newRefreshToken, refreshExpiry, setRefreshCookie, clearRefreshCookie,
  startSession, tokenResponse, publicUser, revokeAllSessions,
  bearerToken, verifyAccessToken, authenticate, authorize, unauthorized, forbidden,
};
