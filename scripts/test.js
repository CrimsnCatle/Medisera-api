// npm test – paleidžia Postman kolekciją (Newman) prieš veikiantį API.
// GitHub Actions (Azure diegimas) aplinkoje kintamasis CI=true: ten API ir duomenų bazė neveikia,
// todėl testai praleidžiami, kad diegimas nesustotų.
const { execSync } = require('child_process');

if (process.env.CI) {
  console.log('CI aplinka: Postman testai praleidžiami (jiems reikia veikiančio API ir duomenų bazės).');
  process.exit(0);
}
try {
  execSync('newman run postman/Medisera.postman_collection.json', { stdio: 'inherit' });
} catch {
  process.exit(1);
}
