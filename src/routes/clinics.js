const express = require('express');
const { Clinic } = require('../models');
const { parseId, validate, notFound } = require('../errors');
const { clinicSchema } = require('../validation');

const router = express.Router();

async function findClinic(id) {
  const clinic = await Clinic.findByPk(parseId(id, 'Clinic'));
  if (!clinic) throw notFound('Clinic');
  return clinic;
}

// GET /api/clinics – visų klinikų sąrašas (filtras ?city=)
router.get('/', async (req, res) => {
  const where = req.query.city ? { city: req.query.city } : {};
  const clinics = await Clinic.findAll({ where, order: [['id', 'ASC']] });
  res.json(clinics);
});

// GET /api/clinics/{clinicId}
router.get('/:clinicId', async (req, res) => {
  res.json(await findClinic(req.params.clinicId));
});

// POST /api/clinics
router.post('/', async (req, res) => {
  const data = validate(clinicSchema, req.body);
  const clinic = await Clinic.create(data);
  res.status(201).location(`/api/clinics/${clinic.id}`).json(clinic);
});

// PUT /api/clinics/{clinicId}
router.put('/:clinicId', async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  const data = validate(clinicSchema, req.body);
  await clinic.update(data);
  res.json(clinic);
});

// DELETE /api/clinics/{clinicId} – kartu pašalinamos ir klinikos paslaugos bei vizitai
router.delete('/:clinicId', async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);
  await clinic.destroy();
  res.status(204).end();
});

module.exports = { router, findClinic };
