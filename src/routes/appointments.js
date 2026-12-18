const express = require('express');
const { Op } = require('sequelize');
const { Appointment, User } = require('../models');
const { parseId, validate, notFound, HttpError } = require('../errors');
const { appointmentCreateSchema, appointmentUpdateSchema } = require('../validation');
const { findService } = require('./services');
const {
  parsePagination, parseNumberParam, parseDateParam, collection, appointmentLinks, withLinks, servicePath,
} = require('../hypermedia');
const { authenticate, authorize, forbidden } = require('../auth');

const router = express.Router({ mergeParams: true });

// Visi vizitų metodai – tik prisijungusiems (vizituose yra asmeninių sveikatos duomenų)
router.use(authenticate);

const patientInclude = { model: User, as: 'patient', attributes: ['id', 'firstName', 'lastName'] };
const STATUSES = ['PENDING', 'COMPLETED', 'CANCELLED'];

// Vizitas randamas tik tada, kai priklauso nurodytai paslaugai, o paslauga – klinikai
async function findAppointment(params) {
  const service = await findService(params.clinicId, params.serviceId);
  const appointment = await Appointment.findOne({
    where: { id: parseId(params.appointmentId, 'Appointment'), serviceId: service.id },
    include: [patientInclude],
  });
  if (!appointment) throw notFound('Appointment');
  return { service, appointment };
}

// Ar naudotojas gali matyti šį vizitą: administratorius – visus, pacientas – savo, gydytojas – savo paslaugų
function canAccess(user, appointment, service) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'PATIENT') return appointment.patientId === user.id;
  if (user.role === 'DOCTOR') return service.doctorId === user.id;
  return false;
}

const fail = (field, message) => new HttpError(422, 'Validation failed', [{ field, message }]);
const out = (appointment, service) => withLinks(appointment, appointmentLinks(appointment, service.clinicId));

// Tas pats laikas tai pačiai paslaugai negali būti užimtas du kartus
async function checkSlotFree(serviceId, dateTime, exceptId) {
  const where = { serviceId, dateTime: new Date(dateTime), status: { [Op.ne]: 'CANCELLED' } };
  if (exceptId) where.id = { [Op.ne]: exceptId };
  if (await Appointment.count({ where })) {
    throw new HttpError(409, 'This time slot is already booked for the service');
  }
}

// GET /api/clinics/{clinicId}/services/{serviceId}/appointments – hierarchinis metodas
//   Pacientas mato tik savo vizitus, gydytojas – tik savo paslaugos, administratorius – visus.
//   ?status=PENDING  ?from=...&to=...  ?patientId=6  ?page=1&pageSize=10
router.get('/', async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  if (req.user.role === 'DOCTOR' && service.doctorId !== req.user.id) {
    throw forbidden('You can only view appointments of your own services');
  }
  const p = parsePagination(req.query);
  const where = { serviceId: service.id };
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
  const patientId = parseNumberParam(req.query, 'patientId');
  if (patientId !== undefined) where.patientId = patientId;
  if (req.user.role === 'PATIENT') where.patientId = req.user.id;   // pacientas – tik savo

  const { rows, count } = await Appointment.findAndCountAll({
    where, include: [patientInclude], order: [['dateTime', 'ASC']], limit: p.limit, offset: p.offset, distinct: true,
  });
  res.json(collection(req, rows.map((a) => out(a, service)), count, p,
    { service: { href: servicePath(service.clinicId, service.id) } }));
});

// GET .../appointments/{appointmentId}
router.get('/:appointmentId', async (req, res) => {
  const { service, appointment } = await findAppointment(req.params);
  if (!canAccess(req.user, appointment, service)) throw forbidden('You can only view your own appointments');
  res.json(out(appointment, service));
});

// POST .../appointments – registracija vizitui.
//   Pacientas registruoja tik save (ID imamas iš žetono), administratorius – nurodytą pacientą.
router.post('/', authorize('PATIENT', 'ADMIN'), async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  const data = validate(appointmentCreateSchema, req.body);
  if (req.user.role === 'PATIENT') {
    if (data.patientId !== undefined && data.patientId !== req.user.id) {
      throw forbidden('Patients can only book appointments for themselves');
    }
    data.patientId = req.user.id;
  } else if (data.patientId === undefined) {
    throw fail('patientId', 'Required when an administrator books an appointment');
  }
  if (new Date(data.dateTime) <= new Date()) throw fail('dateTime', 'Appointment time must be in the future');
  const patient = await User.findByPk(data.patientId);
  if (!patient || patient.role !== 'PATIENT') throw fail('patientId', 'User does not exist or is not a patient');
  await checkSlotFree(service.id, data.dateTime);

  const created = await Appointment.create({ ...data, serviceId: service.id, status: 'PENDING' });
  const { appointment } = await findAppointment({ ...req.params, appointmentId: created.id });
  res.status(201)
    .location(`/api/clinics/${service.clinicId}/services/${service.id}/appointments/${appointment.id}`)
    .json(out(appointment, service));
});

// PUT .../appointments/{appointmentId}
//   Pacientas: tik savo laukiantį vizitą; gali keisti laiką, pastabas ir atšaukti, bet ne rašyti išvadų.
//   Gydytojas: tik savo paslaugos vizitus; keičia laiką, būseną ir išvadas, bet ne paciento pastabas.
//   Administratorius: viską.
router.put('/:appointmentId', async (req, res) => {
  const { service, appointment } = await findAppointment(req.params);
  if (!canAccess(req.user, appointment, service)) throw forbidden('You can only change your own appointments');
  const data = validate(appointmentUpdateSchema, req.body);

  if (req.user.role === 'PATIENT') {
    if (appointment.status !== 'PENDING') throw forbidden('Only pending appointments can be changed by a patient');
    if (data.status === 'COMPLETED') throw forbidden('A patient cannot mark an appointment as completed');
    if (data.doctorConclusion !== undefined && data.doctorConclusion !== appointment.doctorConclusion) {
      throw forbidden('Only the doctor can write a conclusion');
    }
    data.doctorConclusion = appointment.doctorConclusion;
  }
  if (req.user.role === 'DOCTOR') {
    if (data.patientNotes !== undefined && data.patientNotes !== appointment.patientNotes) {
      throw forbidden('Only the patient can change patient notes');
    }
    data.patientNotes = appointment.patientNotes;
  }

  if (data.status !== 'CANCELLED') await checkSlotFree(service.id, data.dateTime, appointment.id);
  await appointment.update({ patientNotes: null, doctorConclusion: null, ...data });
  const { appointment: updated } = await findAppointment(req.params);
  res.json(out(updated, service));
});

// DELETE .../appointments/{appointmentId} – pacientas tik savo, administratorius bet kurį
router.delete('/:appointmentId', authorize('PATIENT', 'ADMIN'), async (req, res) => {
  const { service, appointment } = await findAppointment(req.params);
  if (!canAccess(req.user, appointment, service)) throw forbidden('You can only delete your own appointments');
  await appointment.destroy();
  res.status(204).end();
});

module.exports = { router };
