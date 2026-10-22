const { DataTypes } = require('sequelize');
const sequelize = require('./db');

// Sistemos naudotojai (ne taikomosios srities objektas). Rolė nusako teises.
const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  firstName: { type: DataTypes.STRING(50), allowNull: false },
  lastName: { type: DataTypes.STRING(50), allowNull: false },
  email: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  role: { type: DataTypes.ENUM('PATIENT', 'DOCTOR', 'ADMIN'), allowNull: false, defaultValue: 'PATIENT' },
}, { tableName: 'users' });

// 1. Klinika
const Clinic = sequelize.define('Clinic', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  address: { type: DataTypes.STRING(150), allowNull: false },
  city: { type: DataTypes.STRING(50), allowNull: false },
  phone: { type: DataTypes.STRING(20), allowNull: false },
  workingHours: { type: DataTypes.STRING(100), allowNull: false },
}, { tableName: 'clinics' });

// 2. Paslauga (priklauso klinikai)
const Service = sequelize.define('Service', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  specialization: { type: DataTypes.STRING(50), allowNull: false },
  durationMinutes: { type: DataTypes.INTEGER, allowNull: false },
  price: {
    type: DataTypes.DECIMAL(8, 2),
    allowNull: false,
    get() { const v = this.getDataValue('price'); return v === null ? null : Number(v); },
  },
}, { tableName: 'services' });

// 3. Vizitas (priklauso paslaugai)
const Appointment = sequelize.define('Appointment', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  dateTime: { type: DataTypes.DATE, allowNull: false },
  status: { type: DataTypes.ENUM('PENDING', 'COMPLETED', 'CANCELLED'), allowNull: false, defaultValue: 'PENDING' },
  patientNotes: { type: DataTypes.TEXT, allowNull: true },
  doctorConclusion: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'appointments' });

// Hierarchija: Klinika 1:N Paslauga 1:N Vizitas
Clinic.hasMany(Service, { foreignKey: { name: 'clinicId', allowNull: false }, onDelete: 'CASCADE', as: 'services' });
Service.belongsTo(Clinic, { foreignKey: { name: 'clinicId', allowNull: false }, as: 'clinic' });

Service.hasMany(Appointment, { foreignKey: { name: 'serviceId', allowNull: false }, onDelete: 'CASCADE', as: 'appointments' });
Appointment.belongsTo(Service, { foreignKey: { name: 'serviceId', allowNull: false }, as: 'service' });

// Ryšiai su naudotojais
Service.belongsTo(User, { foreignKey: { name: 'doctorId', allowNull: true }, onDelete: 'SET NULL', as: 'doctor' });
Appointment.belongsTo(User, { foreignKey: { name: 'patientId', allowNull: false }, onDelete: 'CASCADE', as: 'patient' });

module.exports = { sequelize, User, Clinic, Service, Appointment };
