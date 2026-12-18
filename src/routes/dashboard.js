// GET /api/clinics/{clinicId}/dashboard – klinikos panelė.
// Resursas sukonstruojamas iš kelių esybių: Klinika + Paslaugos + Vizitai + Naudotojai (gydytojai, pacientai).
const express = require('express');
const { Op } = require('sequelize');
const { Service, Appointment, User } = require('../models');
const { findClinic } = require('./clinics');
const { clinicLinks, serviceLinks, appointmentLinks, withLinks, clinicPath } = require('../hypermedia');
const { authenticate, authorize, forbidden } = require('../auth');

const router = express.Router({ mergeParams: true });
const person = ['id', 'firstName', 'lastName'];

// Panelė rodo pacientų duomenis, todėl prieinama tik administratoriui ir šioje klinikoje dirbančiam gydytojui
router.get('/', authenticate, authorize('ADMIN', 'DOCTOR'), async (req, res) => {
  const clinic = await findClinic(req.params.clinicId);

  // 1) klinikos paslaugos su atsakingais gydytojais
  const services = await Service.findAll({
    where: { clinicId: clinic.id },
    include: [{ model: User, as: 'doctor', attributes: person }],
    order: [['id', 'ASC']],
  });
  if (req.user.role === 'DOCTOR' && !services.some((s) => s.doctorId === req.user.id)) {
    throw forbidden('You can only view dashboards of clinics where you work');
  }
  const serviceIds = services.map((s) => s.id);

  // 2) visų šių paslaugų vizitai su pacientais
  const appointments = serviceIds.length ? await Appointment.findAll({
    where: { serviceId: { [Op.in]: serviceIds } },
    include: [{ model: User, as: 'patient', attributes: person }],
    order: [['dateTime', 'ASC']],
  }) : [];

  // 3) statistika
  const byStatus = { PENDING: 0, COMPLETED: 0, CANCELLED: 0 };
  for (const a of appointments) byStatus[a.status] += 1;
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const completedRevenue = appointments
    .filter((a) => a.status === 'COMPLETED')
    .reduce((sum, a) => sum + serviceById.get(a.serviceId).price, 0);
  const uniquePatients = new Set(appointments.map((a) => a.patientId)).size;

  // 4) artimiausi laukiami vizitai (iki 5)
  const now = new Date();
  const upcoming = appointments
    .filter((a) => a.status === 'PENDING' && a.dateTime >= now)
    .slice(0, 5)
    .map((a) => {
      const s = serviceById.get(a.serviceId);
      return {
        id: a.id,
        dateTime: a.dateTime,
        status: a.status,
        patientNotes: a.patientNotes,
        patient: a.patient,
        service: { id: s.id, name: s.name, specialization: s.specialization },
        doctor: s.doctor,
        _links: appointmentLinks(a, clinic.id),
      };
    });

  res.json({
    clinic: withLinks(clinic, clinicLinks(clinic)),
    stats: {
      servicesCount: services.length,
      appointmentsCount: appointments.length,
      appointmentsByStatus: byStatus,
      uniquePatients,
      completedRevenue,
    },
    services: services.map((s) => {
      const own = appointments.filter((a) => a.serviceId === s.id);
      return {
        id: s.id,
        name: s.name,
        specialization: s.specialization,
        price: s.price,
        doctor: s.doctor,
        appointmentsCount: own.length,
        pendingCount: own.filter((a) => a.status === 'PENDING').length,
        _links: serviceLinks(s),
      };
    }),
    upcomingAppointments: upcoming,
    _links: {
      self: { href: `${clinicPath(clinic.id)}/dashboard` },
      clinic: { href: clinicPath(clinic.id) },
      services: { href: `${clinicPath(clinic.id)}/services` },
    },
  });
});

module.exports = { router };
