require('dotenv').config({ quiet: true });
const app = require('./app');
const { sequelize } = require('./models');

const PORT = Number(process.env.PORT || 3000);

(async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync(); // sukuria trūkstamas lenteles
    app.listen(PORT, () => {
      console.log(`Medisera API: http://localhost:${PORT}/api/clinics`);
      console.log(`Swagger UI:   http://localhost:${PORT}/api-docs`);
    });
  } catch (err) {
    console.error('Nepavyko prisijungti prie duomenų bazės:', err.message);
    process.exit(1);
  }
})();
