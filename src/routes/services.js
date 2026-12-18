const express = require('express');
const { Op } = require('sequelize');
const { Service, User } = require('../models');
const { parseId, validate, notFound, HttpError } = require('../errors');
const { serviceSchema } = require('../validation');
const { findClinic } = require('./clinics');
const {
  parsePagination, parseNumberParam, collection, serviceLinks, withLinks, clinicPath,
} = require('../hypermedia');
const { authenticate, authorize, forbidden } = require('../auth');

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

// GET /api/clinics/{clinicId}/services – klinikos paslaugos (viešas) su puslapiavimu ir filtrais
//   ?specialization=Kardiologija   tiksli specializacija
//   ?search=konsult                pavadinime ar aprašyme esantis tekstas
//   ?minPrice=20&maxPrice=50       kainos intervalas
//   ?doctorId=2                    atsakingas gydytojas
router.get('/', async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  const p = parsePagination(req.query);
  const where = { clinicId: clinic.id };
  if (req.query.specialization) where.specialization = req.query.specialization;
  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where[Op.or] = [{ name: { [Op.like]: s } }, { description: { [Op.like]: s } }];
  }
  const minPrice = parseNumberParam(req.query, 'minPrice');
  const maxPrice = parseNumberParam(req.query, 'maxPrice');
  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};
    if (minPrice !== undefined) where.price[Op.gte] = minPrice;
    if (maxPrice !== undefined) where.price[Op.lte] = maxPrice;
  }
  const doctorId = parseNumberParam(req.query, 'doctorId');
  if (doctorId !== undefined) where.doctorId = doctorId;

  const { rows, count } = await Service.findAndCountAll({
    where, include: [doctorInclude], order: [['id', 'ASC']], limit: p.limit, offset: p.offset, distinct: true,
  });
  res.json(collection(req, rows.map((s) => withLinks(s, serviceLinks(s))), count, p,
    { clinic: { href: clinicPath(clinic.id) } }));
});

// GET /api/clinics/{clinicId}/services/{serviceId}
router.get('/:serviceId', async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  res.json(withLinks(service, serviceLinks(service)));
});

// POST /api/clinics/{clinicId}/services – tik administratorius
router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  const data = validate(serviceSchema, req.body);
  await checkDoctor(data.doctorId);
  const created = await Service.create({ ...data, clinicId: clinic.id });
  const service = await findService(clinic.id, created.id);
  res.status(201).location(`/api/clinics/${clinic.id}/services/${service.id}`).json(withLinks(service, serviceLinks(service)));
});

// PUT /api/clinics/{clinicId}/services/{serviceId}
// Administratorius – bet kurią paslaugą; gydytojas – tik savo ir negali jos perduoti kitam gydytojui
router.put('/:serviceId', authenticate, authorize('ADMIN', 'DOCTOR'), async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  if (req.user.role === 'DOCTOR' && service.doctorId !== req.user.id) {
    throw forbidden('You can only edit your own services');
  }
  const data = validate(serviceSchema, req.body);
  if (req.user.role === 'DOCTOR') {
    if (data.doctorId !== undefined && data.doctorId !== req.user.id) {
      throw forbidden('Doctors cannot assign a service to another doctor');
    }
    data.doctorId = req.user.id;
  }
  await checkDoctor(data.doctorId);
  await service.update({ description: null, doctorId: null, ...data });
  const updated = await findService(service.clinicId, service.id);
  res.json(withLinks(updated, serviceLinks(updated)));
});

// DELETE /api/clinics/{clinicId}/services/{serviceId} – tik administratorius
router.delete('/:serviceId', authenticate, authorize('ADMIN'), async (req, res) => {
  const service = await findService(req.params.clinicId, req.params.serviceId);
  await service.destroy();
  res.status(204).end();
});

module.exports = { router, findService };
