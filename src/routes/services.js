const express = require('express');
const { Service, User } = require('../models');
const { parseId, validate, notFound, HttpError } = require('../errors');
const { serviceSchema } = require('../validation');
const { findClinic } = require('./clinics');

const router = express.Router({ mergeParams: true });

const doctorInclude = { model: User, as: 'doctor', attributes: ['id', 'firstName', 'lastName'] };

// Paslauga randama tik tada, kai ji priklauso nurodytai klinikai
async function findService(clinicId, serviceId) {
  const clinic = await findClinic(clinicId);
  const service = await Service.findOne({
    where: { id: parseId(serviceId, 'Service'), clinicId: clinic.id },
    include: [doctorInclude],
  });
  if (!service) throw notFound('Service');
  return service;
}

async function checkDoctor(doctorId) {
  if (doctorId === undefined || doctorId === null) return;
  const doctor = await User.findByPk(doctorId);
  if (!doctor || doctor.role !== 'DOCTOR') {
    throw new HttpError(422, 'Validation failed', [{ field: 'doctorId', message: 'User does not exist or is not a doctor' }]);
  }
}

// GET /api/clinics/{clinicId}/services – konkrečios klinikos paslaugos
router.get('/', async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  const services = await Service.findAll({ where: { clinicId: clinic.id }, include: [doctorInclude], order: [['id', 'ASC']] });
  res.json(services);
});

// GET /api/clinics/{clinicId}/services/{serviceId}
router.get('/:serviceId', async (req, res) => {
  res.json(await findService(req.params.clinicId, req.params.serviceId));
});

// POST /api/clinics/{clinicId}/services
router.post('/', async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  const data = validate(serviceSchema, req.body);
  await checkDoctor(data.doctorId);
  const created = await Service.create({ ...data, clinicId: clinic.id });
  const service = await findService(clinic.id, created.id);
  res.status(201).location(`/api/clinics/${clinic.id}/services/${service.id}`).json(service);
});

// PUT /api/clinics/{clinicId}/services/{serviceId}
router.put('/:serviceId', async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  const data = validate(serviceSchema, req.body);
  await checkDoctor(data.doctorId);
  await service.update({ description: null, doctorId: null, ...data });
  res.json(await findService(service.clinicId, service.id));
});

// DELETE /api/clinics/{clinicId}/services/{serviceId}
router.delete('/:serviceId', async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  await service.destroy();
  res.status(204).end();
});

module.exports = { router, findService };
