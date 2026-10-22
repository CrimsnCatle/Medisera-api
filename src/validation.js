const { z } = require('zod');

const text = (min, max) => z.string().trim().min(min).max(max);

const clinicSchema = z.object({
  name: text(2, 100),
  address: text(3, 150),
  city: text(2, 50),
  phone: z.string().trim().regex(/^\+?[0-9 ]{6,20}$/, 'Phone must contain 6-20 digits, optionally starting with +'),
  workingHours: text(3, 100),
}).strict();

const serviceSchema = z.object({
  name: text(2, 100),
  description: z.string().trim().max(2000).nullable().optional(),
  specialization: text(2, 50),
  durationMinutes: z.number().int().min(5).max(480),
  price: z.number().min(0).max(100000),
  doctorId: z.number().int().positive().nullable().optional(),
}).strict();

const STATUSES = ['PENDING', 'COMPLETED', 'CANCELLED'];

const appointmentCreateSchema = z.object({
  dateTime: z.iso.datetime({ offset: true }),
  patientId: z.number().int().positive(),
  patientNotes: z.string().trim().max(1000).nullable().optional(),
}).strict();

const appointmentUpdateSchema = z.object({
  dateTime: z.iso.datetime({ offset: true }),
  status: z.enum(STATUSES),
  patientNotes: z.string().trim().max(1000).nullable().optional(),
  doctorConclusion: z.string().trim().max(5000).nullable().optional(),
}).strict();

module.exports = { clinicSchema, serviceSchema, appointmentCreateSchema, appointmentUpdateSchema };
