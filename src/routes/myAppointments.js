// GET /api/appointments – prisijungusio naudotojo vizitai iš visų klinikų ir paslaugų.
// Reikalingas naudotojo sąsajai ("Mano vizitai"): kitaip pacientui tektų apeiti kiekvieną kliniką ir paslaugą.
//   PATIENT – tik savo vizitai, DOCTOR – tik savo paslaugų vizitai, ADMIN – visi.
//   ?status=PENDING  ?from=...&to=...  ?page=1&pageSize=10
const express = require('express');
const { Op } = require('sequelize');
const { Appointment, Service, Clinic, User } = require('../models');
const { HttpError } = require('../errors');
const { parsePagination, parseDateParam, collection, appointmentLinks } = require('../hypermedia');
const { authenticate } = require('../auth');

const router = express.Router();
const STATUSES = ['PENDING', 'COMPLETED', 'CANCELLED'];
const person = ['id', 'firstName', 'lastName'];

router.get('/', authenticate, async (req, res) => {
  const p = parsePagination(req.query);
  const where = {};
  if (req.query.status) {
    const status = String(req.query.status).toUpperCase();
    if (!STATUSES.includes(status)) {
      throw new HttpError(400, 'Invalid query parameters', [{ field: 'status', message: `Must be one of ${STATUSES.join(', ')}` }]);
    }
    where.status = status;
  }
  const from = parseDateParam(req.query, 'from');
  const to = parseDateParam(req.query, 'to');
  if (from || to) {
    where.dateTime = {};
    if (from) where.dateTime[Op.gte] = from;
    if (to) where.dateTime[Op.lte] = to;
  }

  // Rolės apimtis: pacientas – savo vizitai, gydytojas – jo paslaugų vizitai
  const serviceWhere = {};
  if (req.user.role === 'PATIENT') where.patientId = req.user.id;
  if (req.user.role === 'DOCTOR') serviceWhere.doctorId = req.user.id;

  const { rows, count } = await Appointment.findAndCountAll({
    where,
    include: [
      { model: User, as: 'patient', attributes: person },
      {
        model: Service, as: 'service', where: serviceWhere, required: true,
        attributes: ['id', 'name', 'specialization', 'price', 'durationMinutes', 'clinicId', 'doctorId'],
        include: [
          { model: Clinic, as: 'clinic', attributes: ['id', 'name', 'city', 'address'] },
          { model: User, as: 'doctor', attributes: person },
        ],
      },
    ],
    order: [['dateTime', 'DESC']],
    limit: p.limit,
    offset: p.offset,
    distinct: true,
  });

  const data = rows.map((a) => ({ ...a.toJSON(), _links: appointmentLinks(a, a.service.clinicId) }));
  res.json(collection(req, data, count, p));
});

module.exports = { router };
