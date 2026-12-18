const express = require('express');
const { Op } = require('sequelize');
const { Clinic } = require('../models');
const { parseId, validate, notFound } = require('../errors');
const { clinicSchema } = require('../validation');
const { parsePagination, collection, clinicLinks, withLinks } = require('../hypermedia');
const { authenticate, authorize } = require('../auth');

const router = express.Router();

async function findClinic(id) {
  const clinic = await Clinic.findByPk(parseId(id, 'Clinic'));
  if (!clinic) throw notFound('Clinic');
  return clinic;
}

// GET /api/clinics – klinikų sąrašas (viešas, prieinamas ir svečiui) su puslapiavimu ir filtrais
//   ?page=1&pageSize=10   puslapiavimas
//   ?city=Kaunas          tikslus miestas
//   ?search=kaun          pavadinime, mieste ar adrese esantis tekstas
router.get('/', async (req, res) => {
  const p = parsePagination(req.query);
  const where = {};
  if (req.query.city) where.city = req.query.city;
  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where[Op.or] = [{ name: { [Op.like]: s } }, { city: { [Op.like]: s } }, { address: { [Op.like]: s } }];
  }
  const { rows, count } = await Clinic.findAndCountAll({ where, order: [['id', 'ASC']], limit: p.limit, offset: p.offset });
  res.json(collection(req, rows.map((c) => withLinks(c, clinicLinks(c))), count, p));
});

// GET /api/clinics/{clinicId}
router.get('/:clinicId', async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  res.json(withLinks(clinic, clinicLinks(clinic)));
});

// POST /api/clinics – tik administratorius
router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  const data = validate(clinicSchema, req.body);
  const clinic = await Clinic.create(data);
  res.status(201).location(`/api/clinics/${clinic.id}`).json(withLinks(clinic, clinicLinks(clinic)));
});

// PUT /api/clinics/{clinicId} – tik administratorius
router.put('/:clinicId', authenticate, authorize('ADMIN'), async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  const data = validate(clinicSchema, req.body);
  await clinic.update(data);
  res.json(withLinks(clinic, clinicLinks(clinic)));
});

// DELETE /api/clinics/{clinicId} – kartu pašalinamos ir klinikos paslaugos bei vizitai
router.delete('/:clinicId', authenticate, authorize('ADMIN'), async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  await clinic.destroy();
  res.status(204).end();
});

module.exports = { router, findClinic };
