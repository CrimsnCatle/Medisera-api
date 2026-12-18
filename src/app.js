const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const { errorHandler, HttpError } = require('./errors');
const clinics = require('./routes/clinics');
const services = require('./routes/services');
const appointments = require('./routes/appointments');
const dashboard = require('./routes/dashboard');
const auth = require('./routes/auth');
const users = require('./routes/users');
const myAppointments = require('./routes/myAppointments');

const app = express();
app.disable('x-powered-by');                 // neatskleidžiama, kokia technologija naudojama

// CORS: naudotojo sąsaja veikia kitu adresu (pvz. http://localhost:5173), todėl naršyklei reikia
// leisti jai kreiptis į API. credentials: true – kad kartu būtų siunčiamas refresh slapukas.
// Leidžiami adresai nurodomi .env faile FRONTEND_URL (kelis galima atskirti kableliais).
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',').map((o) => o.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));

app.use(express.json({ limit: '100kb' }));   // per didelis kūnas atmetamas (413)
app.use(cookieParser());                     // refresh žetonas ateina httpOnly slapuke

// OpenAPI specifikacija ir Swagger UI
const specPath = path.join(__dirname, '..', 'openapi.yaml');
const spec = YAML.parse(fs.readFileSync(specPath, 'utf8'));
app.get('/openapi.yaml', (req, res) => res.type('text/yaml').sendFile(specPath));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Medisera API' }));
app.get('/', (req, res) => res.redirect('/api-docs'));

// Autentifikacija ir naudotojų valdymas
app.use('/api/auth', auth.router);
app.use('/api/users', users.router);
app.use('/api/appointments', myAppointments.router);   // prisijungusio naudotojo vizitai (visos klinikos)

// Hierarchiniai resursai: Klinika -> Paslauga -> Vizitas
app.use('/api/clinics', clinics.router);
app.use('/api/clinics/:clinicId/services', services.router);
app.use('/api/clinics/:clinicId/services/:serviceId/appointments', appointments.router);

// Panelė: resursas, sukonstruotas iš kelių esybių
app.use('/api/clinics/:clinicId/dashboard', dashboard.router);

app.use((req, res, next) => next(new HttpError(404, `Route ${req.method} ${req.path} not found`)));
app.use(errorHandler);

module.exports = app;
