// /api/users – naudotojų valdymas (tik administratoriui)
const express = require('express');
const { User } = require('../models');
const { parseId, validate, notFound, HttpError } = require('../errors');
const { roleSchema } = require('../validation');
const { parsePagination, collection } = require('../hypermedia');
const {
  authenticate, authorize, publicUser, revokeAllSessions, ROLES,
} = require('../auth');

const router = express.Router();
router.use(authenticate, authorize('ADMIN'));

const userLinks = (u) => ({
  self: { href: `/api/users/${u.id}` },
  role: { href: `/api/users/${u.id}/role`, method: 'PUT' },
});
const out = (u) => ({ ...publicUser(u), _links: userLinks(u) });

// GET /api/users?role=DOCTOR – naudotojų sąrašas
router.get('/', async (req, res) => {
  const p = parsePagination(req.query);
  const where = {};
  if (req.query.role) {
    const role = String(req.query.role).toUpperCase();
    if (!ROLES.includes(role)) {
      throw new HttpError(400, 'Invalid query parameters', [{ field: 'role', message: `Must be one of ${ROLES.join(', ')}` }]);
    }
    where.role = role;
  }
  const { rows, count } = await User.findAndCountAll({ where, order: [['id', 'ASC']], limit: p.limit, offset: p.offset });
  res.json(collection(req, rows.map(out), count, p));
});

// GET /api/users/{userId}
router.get('/:userId', async (req, res) => {
  const user = await User.findByPk(parseId(req.params.userId, 'User'));
  if (!user) throw notFound('User');
  res.json(out(user));
});

// PUT /api/users/{userId}/role – rolės keitimas (pvz. suteikti gydytojo rolę).
// Pakeitus rolę atšaukiamos visos naudotojo sesijos, nes senuose žetonuose įrašyta sena rolė.
router.put('/:userId/role', async (req, res) => {
  const user = await User.findByPk(parseId(req.params.userId, 'User'));
  if (!user) throw notFound('User');
  const { role } = validate(roleSchema, req.body);
  if (user.id === req.user.id) throw new HttpError(403, 'You cannot change your own role');
  if (user.role !== role) {
    await user.update({ role });
    await revokeAllSessions(user.id);
  }
  res.json(out(user));
});

module.exports = { router };
