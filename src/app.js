const fs = require('fs');
const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const { errorHandler, HttpError } = require('./errors');
const clinics = require('./routes/clinics');
const services = require('./routes/services');
const appointments = require('./routes/appointments');

const app = express();
app.use(express.json());

// OpenAPI specifikacija ir Swagger UI
const specPath = path.join(__dirname, '..', 'openapi.yaml');
const spec = YAML.parse(fs.readFileSync(specPath, 'utf8'));
app.get('/openapi.yaml', (req, res) => res.type('text/yaml').sendFile(specPath));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Medisera API' }));
app.get('/', (req, res) => res.redirect('/api-docs'));

// Hierarchiniai resursai: Klinika -> Paslauga -> Vizitas
app.use('/api/clinics', clinics.router);
app.use('/api/clinics/:clinicId/services', services.router);
app.use('/api/clinics/:clinicId/services/:serviceId/appointments', appointments.router);

app.use((req, res, next) => next(new HttpError(404, `Route ${req.method} ${req.path} not found`)));
app.use(errorHandler);

module.exports = app;
