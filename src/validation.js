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
  // pacientui nebūtinas (imamas iš žetono), administratoriui – privalomas
  patientId: z.number().int().positive().optional(),
  patientNotes: z.string().trim().max(1000).nullable().optional(),
}).strict();

const appointmentUpdateSchema = z.object({
  dateTime: z.iso.datetime({ offset: true }),
  status: z.enum(STATUSES),
  patientNotes: z.string().trim().max(1000).nullable().optional(),
  doctorConclusion: z.string().trim().max(5000).nullable().optional(),
}).strict();

// Slaptažodis: 8–72 simboliai (bcrypt riba), bent viena raidė ir vienas skaitmuo
const password = z.string().min(8).max(72)
  .regex(/[A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one digit');

const email = z.string().trim().toLowerCase().pipe(z.email().max(100));

// Registracija: rolės pasirinkti negalima (.strict() atmeta papildomus laukus, pvz. "role")
const registerSchema = z.object({
  firstName: text(2, 50),
  lastName: text(2, 50),
  email,
  password,
}).strict();

const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
}).strict();

const roleSchema = z.object({
  role: z.enum(['PATIENT', 'DOCTOR', 'ADMIN']),
}).strict();

module.exports = {
  clinicSchema, serviceSchema, appointmentCreateSchema, appointmentUpdateSchema,
  registerSchema, loginSchema, roleSchema,
};
