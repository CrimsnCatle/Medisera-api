// Sukuria duomenų bazę (jei jos nėra), perkuria lenteles ir užpildo jas demonstraciniais duomenimis.
require('dotenv').config({ quiet: true });
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

// Visų demonstracinių naudotojų slaptažodis (tik testavimui!)
const DEMO_PASSWORD = 'Medisera2026!';

async function ensureDatabase() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'medisera'}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();
}

// Data, nutolusi nuo šiandienos per `days` dienų, nurodytą valandą (UTC)
function day(days, hour, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  await ensureDatabase();
  const { sequelize, User, Clinic, Service, Appointment } = require('./models');
  await sequelize.sync({ force: true });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const [admin, drPetraitis, drKazlauskiene, drJankus, drVaitkute,
    pJonaitis, pMazeikiene, pRimkus, pStankute, pBalciunas] = await User.bulkCreate([
    { firstName: 'Admin', lastName: 'Medisera', email: 'admin@medisera.lt', role: 'ADMIN' },
    { firstName: 'Tomas', lastName: 'Petraitis', email: 'tomas.petraitis@medisera.lt', role: 'DOCTOR' },
    { firstName: 'Rūta', lastName: 'Kazlauskienė', email: 'ruta.kazlauskiene@medisera.lt', role: 'DOCTOR' },
    { firstName: 'Mindaugas', lastName: 'Jankus', email: 'mindaugas.jankus@medisera.lt', role: 'DOCTOR' },
    { firstName: 'Eglė', lastName: 'Vaitkutė', email: 'egle.vaitkute@medisera.lt', role: 'DOCTOR' },
    { firstName: 'Jonas', lastName: 'Jonaitis', email: 'jonas.jonaitis@example.com', role: 'PATIENT' },
    { firstName: 'Aistė', lastName: 'Mažeikienė', email: 'aiste.mazeikiene@example.com', role: 'PATIENT' },
    { firstName: 'Lukas', lastName: 'Rimkus', email: 'lukas.rimkus@example.com', role: 'PATIENT' },
    { firstName: 'Gabija', lastName: 'Stankutė', email: 'gabija.stankute@example.com', role: 'PATIENT' },
    { firstName: 'Paulius', lastName: 'Balčiūnas', email: 'paulius.balciunas@example.com', role: 'PATIENT' },
  ].map((u) => ({ ...u, passwordHash })));
  void admin;

  const [kaunas, vilnius, klaipeda] = await Clinic.bulkCreate([
    { name: 'Medisera Kauno klinika', address: 'Savanorių pr. 120', city: 'Kaunas', phone: '+370 37 400 100', workingHours: 'I–V 8:00–20:00, VI 9:00–14:00' },
    { name: 'Medisera Vilniaus klinika', address: 'Gedimino pr. 45', city: 'Vilnius', phone: '+370 5 210 2200', workingHours: 'I–V 7:30–20:00' },
    { name: 'Medisera Klaipėdos klinika', address: 'Taikos pr. 61', city: 'Klaipėda', phone: '+370 46 300 300', workingHours: 'I–V 8:00–18:00' },
  ]);

  const [kardio, seimos, derma, kraujas, oftal, seimosV, ortop] = await Service.bulkCreate([
    { clinicId: kaunas.id, doctorId: drPetraitis.id, name: 'Kardiologo konsultacija', specialization: 'Kardiologija', durationMinutes: 30, price: 45, description: 'Širdies ir kraujagyslių ligų diagnostika, EKG rezultatų įvertinimas, gydymo plano sudarymas.' },
    { clinicId: kaunas.id, doctorId: drKazlauskiene.id, name: 'Šeimos gydytojo konsultacija', specialization: 'Šeimos medicina', durationMinutes: 20, price: 30, description: 'Pirminė sveikatos priežiūra, siuntimai pas specialistus, receptų išrašymas.' },
    { clinicId: kaunas.id, doctorId: drVaitkute.id, name: 'Dermatologo konsultacija', specialization: 'Dermatologija', durationMinutes: 30, price: 50, description: 'Odos ligų diagnostika ir apgamų dermatoskopija.' },
    { clinicId: kaunas.id, doctorId: null, name: 'Bendras kraujo tyrimas', specialization: 'Laboratorija', durationMinutes: 10, price: 12, description: 'Kraujo paėmimas tyrimui. Rezultatai pateikiami per 1 darbo dieną.' },
    { clinicId: vilnius.id, doctorId: drJankus.id, name: 'Oftalmologo konsultacija', specialization: 'Oftalmologija', durationMinutes: 30, price: 55, description: 'Regėjimo patikra, akispūdžio matavimas, akinių parinkimas.' },
    { clinicId: vilnius.id, doctorId: drKazlauskiene.id, name: 'Šeimos gydytojo konsultacija', specialization: 'Šeimos medicina', durationMinutes: 20, price: 35, description: 'Pirminė sveikatos priežiūra Vilniaus klinikoje.' },
    { clinicId: klaipeda.id, doctorId: drPetraitis.id, name: 'Ortopedo traumatologo konsultacija', specialization: 'Ortopedija', durationMinutes: 30, price: 50, description: 'Sąnarių, kaulų ir raumenų traumų bei ligų gydymas.' },
  ]);
  void seimosV; void ortop;

  await Appointment.bulkCreate([
    { serviceId: kardio.id, patientId: pJonaitis.id, dateTime: day(-21, 8), status: 'COMPLETED', patientNotes: 'Spaudimas krūtinėje fizinio krūvio metu.', doctorConclusion: 'EKG be ryškių pakitimų. Rekomenduotas 24 val. Holterio tyrimas ir pakartotinė konsultacija po mėnesio.' },
    { serviceId: kardio.id, patientId: pMazeikiene.id, dateTime: day(-7, 9, 30), status: 'COMPLETED', patientNotes: 'Padidėjęs kraujospūdis.', doctorConclusion: 'Diagnozuota I laipsnio arterinė hipertenzija. Paskirtas gydymas, kraujospūdį matuoti kasdien.' },
    { serviceId: kardio.id, patientId: pRimkus.id, dateTime: day(-3, 10), status: 'CANCELLED', patientNotes: 'Profilaktinis patikrinimas.' },
    { serviceId: kardio.id, patientId: pJonaitis.id, dateTime: day(7, 8), status: 'PENDING', patientNotes: 'Pakartotinė konsultacija dėl Holterio tyrimo rezultatų.' },
    { serviceId: kardio.id, patientId: pBalciunas.id, dateTime: day(9, 11), status: 'PENDING', patientNotes: 'Dažnas pulsas ramybės būsenoje.' },
    { serviceId: seimos.id, patientId: pStankute.id, dateTime: day(-10, 12), status: 'COMPLETED', patientNotes: 'Peršalimo simptomai, temperatūra 38 °C.', doctorConclusion: 'Ūminė viršutinių kvėpavimo takų infekcija. Rekomenduotas poilsis, gausus skysčių vartojimas.' },
    { serviceId: seimos.id, patientId: pRimkus.id, dateTime: day(5, 13), status: 'PENDING', patientNotes: 'Reikalingas siuntimas pas ortopedą.' },
    { serviceId: derma.id, patientId: pMazeikiene.id, dateTime: day(-14, 14), status: 'COMPLETED', patientNotes: 'Pakitęs apgamas ant nugaros.', doctorConclusion: 'Dermatoskopija: gerybinis nevusas. Kontrolė po 12 mėnesių.' },
    { serviceId: derma.id, patientId: pStankute.id, dateTime: day(12, 9), status: 'PENDING', patientNotes: null },
    { serviceId: kraujas.id, patientId: pBalciunas.id, dateTime: day(2, 7, 30), status: 'PENDING', patientNotes: 'Atvyksiu nevalgęs.' },
    { serviceId: oftal.id, patientId: pJonaitis.id, dateTime: day(-30, 15), status: 'COMPLETED', patientNotes: 'Pablogėjo regėjimas skaitant.', doctorConclusion: 'Presbiopija. Paskirti +1,5 D akiniai skaitymui.' },
    { serviceId: oftal.id, patientId: pRimkus.id, dateTime: day(4, 10, 30), status: 'PENDING', patientNotes: 'Akių sausumas dirbant prie kompiuterio.' },
  ]);

  const counts = await Promise.all([User.count(), Clinic.count(), Service.count(), Appointment.count()]);
  console.log(`Duomenys įkelti: naudotojai ${counts[0]}, klinikos ${counts[1]}, paslaugos ${counts[2]}, vizitai ${counts[3]}`);
  console.log(`Visų demonstracinių naudotojų slaptažodis: ${DEMO_PASSWORD}`);
  await sequelize.close();
}

main().catch((err) => {
  console.error('Seed klaida:', err.message);
  process.exit(1);
});
