const express = require('express');
const { Op } = require('sequelize');
const { Appointment, User } = require('../models');
const { parseId, validate, notFound, HttpError } = require('../errors');
const { appointmentCreateSchema, appointmentUpdateSchema } = require('../validation');
const { findService } = require('./services');

const router = express.Router({ mergeParams: true });

const patientInclude = { model: User, as: 'patient', attributes: ['id', 'firstName', 'lastName'] };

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

const fail = (field, message) => new HttpError(422, 'Validation failed', [{ field, message }]);

// Tas pats laikas tai pačiai paslaugai negali būti užimtas du kartus
async function checkSlotFree(serviceId, dateTime, exceptId) {
  const where = { serviceId, dateTime: new Date(dateTime), status: { [Op.ne]: 'CANCELLED' } };
  if (exceptId) where.id = { [Op.ne]: exceptId };
  if (await Appointment.count({ where })) {
    throw new HttpError(409, 'This time slot is already booked for the service');
  }
}

// GET /api/clinics/{clinicId}/services/{serviceId}/appointments – hierarchinis metodas (filtras ?status=)
router.get('/', async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  const where = { serviceId: service.id };
  if (req.query.status) where.status = String(req.query.status).toUpperCase();
  const list = await Appointment.findAll({ where, include: [patientInclude], order: [['dateTime', 'ASC']] });
  res.json(list);
});

// GET .../appointments/{appointmentId}
router.get('/:appointmentId', async (req, res) => {
  const { appointment } = await findAppointment(req.params);
  res.json(appointment);
});

// POST .../appointments – registracija vizitui
router.post('/', async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  const data = validate(appointmentCreateSchema, req.body);
  if (new Date(data.dateTime) <= new Date()) throw fail('dateTime', 'Appointment time must be in the future');
  const patient = await User.findByPk(data.patientId);
  if (!patient || patient.role !== 'PATIENT') throw fail('patientId', 'User does not exist or is not a patient');
  await checkSlotFree(service.id, data.dateTime);

  const created = await Appointment.create({ ...data, serviceId: service.id, status: 'PENDING' });
  const { appointment } = await findAppointment({ ...req.params, appointmentId: created.id });
  res.status(201)
    .location(`/api/clinics/${service.clinicId}/services/${service.id}/appointments/${appointment.id}`)
    .json(appointment);
});

// PUT .../appointments/{appointmentId} – laiko, būsenos, pastabų ir išvadų keitimas
router.put('/:appointmentId', async (req, res) => {
  const { service, appointment } = await findAppointment(req.params);
  const data = validate(appointmentUpdateSchema, req.body);
  if (data.status !== 'CANCELLED') await checkSlotFree(service.id, data.dateTime, appointment.id);
  await appointment.update({ patientNotes: null, doctorConclusion: null, ...data });
  const { appointment: updated } = await findAppointment(req.params);
  res.json(updated);
});

// DELETE .../appointments/{appointmentId}
router.delete('/:appointmentId', async (req, res) => {
  const { appointment } = await findAppointment(req.params);
  await appointment.destroy();
  res.status(204).end();
});

module.exports = { router };
