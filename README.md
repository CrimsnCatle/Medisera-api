# Medisera

**Modulis:** T120B165 Saityno taikomųjų programų projektavimas
**Studentas:** Pijus Buknys, IF-4
**Dėstytojai:** Armalis Patrikas, doc. prakt. Mažutienė Rasa

---

## 1. Sprendžiamo uždavinio aprašymas

### 1.1. Sistemos paskirtis

Projekto tikslas – palengvinti pacientų registraciją pas gydytojus ir suteikti galimybę internetu rasti reikiamą kliniką bei paslaugą, užsiregistruoti vizitui ir peržiūrėti jo rezultatus.

Veikimo principas – kuriamą platformą sudaro dvi dalys: internetinė aplikacija, kuria naudosis svečiai, pacientai, gydytojai ir administratorius, bei aplikacijų programavimo sąsaja (angl. trump. API).

Svečias galės naršyti klinikų ir jose teikiamų paslaugų sąrašą. Norėdamas užsiregistruoti vizitui, jis turės susikurti paskyrą ir tapti pacientu. Pacientas pasirinks kliniką, paslaugą bei laisvą laiką ir užsiregistruos vizitui, o vėliau galės peržiūrėti savo vizitų istoriją ir gydytojo įrašytas išvadas. Gydytojas matys vizitus į savo teikiamas paslaugas, keis jų būseną ir įrašys išvadas. Administratorius valdys klinikas, paslaugas bei naudotojų paskyras.

### 1.2. Taikomosios srities objektai

Taikomosios srities objektai tarpusavyje susieti prasminiu ir hierarchiniu ryšiu: **Klinika → Paslauga → Vizitas**. Naudotojai (pacientai, gydytojai, administratoriai) saugomi atskiroje lentelėje ir nėra srities objektai.

| Objektas | Aprašymas | Pagrindiniai laukai |
|---|---|---|
| **Klinika** (Clinic) | Gydymo įstaiga | pavadinimas, adresas, miestas, telefonas, darbo laikas |
| **Paslauga** (Service) | Klinikoje teikiama medicininė paslauga. Priklauso klinikai | pavadinimas, aprašymas, specializacija, trukmė (min.), kaina, atsakingas gydytojas |
| **Vizitas** (Appointment) | Paciento registracija paslaugai. Priklauso paslaugai | data ir laikas, būsena, paciento pastabos, gydytojo išvados, pacientas |

Ryšiai duomenų bazėje: `Klinika 1:N Paslauga 1:N Vizitas`.

### 1.3. Funkciniai reikalavimai

**Svečias galės:** peržiūrėti reprezentacinį puslapį; peržiūrėti klinikų ir jų paslaugų sąrašus bei informaciją; užsiregistruoti ir prisijungti.

**Pacientas galės:** atsijungti; užsiregistruoti vizitui; peržiūrėti savo vizitų sąrašą, vizito informaciją ir gydytojo išvadas; pakeisti vizito laiką ar pastabas; atšaukti vizitą.

**Gydytojas galės:** atsijungti; peržiūrėti vizitus į savo paslaugas; keisti vizito būseną; įrašyti ir redaguoti išvadas; redaguoti savo paslaugų aprašymą.

**Administratorius galės:** kurti, redaguoti ir šalinti klinikas bei paslaugas; priskirti paslaugoms gydytojus; peržiūrėti ir šalinti vizitus; suteikti gydytojo rolę; šalinti naudotojus.

---

## 2. Sistemos architektūra

Sistemos sudedamosios dalys:

- **Kliento pusė** (angl. Front-End) – naudojant React.js;
- **Serverio pusė** (angl. Back-End) – naudojant Node.js (Express). Duomenų bazė – MySQL.

2.1 pav. pavaizduota kuriamos sistemos diegimo diagrama. Sistemos talpinimui naudojamas Azure serveris, kuriame diegiamos visos serverio pusės dalys. Naudotojo naršyklė per HTTPS protokolą iš interneto serverio (Web Server) parsisiunčia internetinę aplikaciją (Web App). Aplikacija veikia naršyklėje ir duomenų gavimui bei keitimui per HTTPS protokolą tiesiogiai kreipiasi į „Medisera“ API, veikiantį Node.js aplinkoje. API su MySQL duomenų bazės serveriu bendrauja TCP/IP protokolu, o užklausoms vykdyti naudoja ORM sąsają (Sequelize).

![Diegimo diagrama](docs/diegimo_diagrama.png)

**2.1 pav.** Sistemos „Medisera“ diegimo diagrama

---

## 3. API (1 laboratorinis darbas)

### 3.1. Technologijos

| Paskirtis | Technologija |
|---|---|
| Serveris | Node.js 20+, Express 5 |
| ORM ir duomenų bazė | Sequelize, MySQL 8 |
| Užklausų validacija | Zod |
| Dokumentacija | OpenAPI 3 (`openapi.yaml`), Swagger UI |
| Testai | Postman kolekcija, Newman |

### 3.2. Paleidimas

Reikia: [Node.js](https://nodejs.org) 20+ ir MySQL 8 (arba [Docker](https://www.docker.com/products/docker-desktop/)).

```bash
npm install
cp .env.example .env          # Windows: copy .env.example .env
docker compose up -d          # MySQL konteineris (praleisti, jei MySQL įdiegtas)
npm run seed                  # sukuria DB, lenteles ir demonstracinius duomenis
npm start                     # API: http://localhost:3000
```

- Swagger UI (OpenAPI dokumentacija): http://localhost:3000/api-docs
- OpenAPI specifikacija: [`openapi.yaml`](openapi.yaml)

Jei naudojate vietinį MySQL, `.env` faile nurodykite savo naudotoją ir slaptažodį. `npm run seed` duomenų bazę sukuria pats ir kiekvieną kartą ją perkuria iš naujo.

### 3.3. API metodai

| Objektas | Metodas | Kelias | Sėkmės kodas |
|---|---|---|---|
| Klinika | GET | `/api/clinics` | 200 |
| | GET | `/api/clinics/{clinicId}` | 200 |
| | POST | `/api/clinics` | 201 |
| | PUT | `/api/clinics/{clinicId}` | 200 |
| | DELETE | `/api/clinics/{clinicId}` | 204 |
| Paslauga | GET | `/api/clinics/{clinicId}/services` | 200 |
| | GET | `/api/clinics/{clinicId}/services/{serviceId}` | 200 |
| | POST | `/api/clinics/{clinicId}/services` | 201 |
| | PUT | `/api/clinics/{clinicId}/services/{serviceId}` | 200 |
| | DELETE | `/api/clinics/{clinicId}/services/{serviceId}` | 204 |
| Vizitas | GET | `/api/clinics/{clinicId}/services/{serviceId}/appointments` | 200 |
| | GET | `/api/clinics/{clinicId}/services/{serviceId}/appointments/{appointmentId}` | 200 |
| | POST | `/api/clinics/{clinicId}/services/{serviceId}/appointments` | 201 |
| | PUT | `/api/clinics/{clinicId}/services/{serviceId}/appointments/{appointmentId}` | 200 |
| | DELETE | `/api/clinics/{clinicId}/services/{serviceId}/appointments/{appointmentId}` | 204 |

Hierarchinis metodas: `GET /api/clinics/{clinicId}/services/{serviceId}/appointments` grąžina visus konkrečios klinikos konkrečios paslaugos vizitus. Paslauga ar vizitas, nepriklausantys nurodytam tėviniam resursui, grąžina 404.

Visi atsakymai pateikiami `application/json` formatu. Klaidų kodai:

| Kodas | Kada |
|---|---|
| 400 Bad Request | Sugadintas JSON arba užklausos kūnas nėra JSON objektas |
| 404 Not Found | Resursas nerastas arba nepriklauso tėviniam resursui |
| 409 Conflict | Vizito laikas šiai paslaugai jau užimtas |
| 422 Unprocessable Entity | JSON teisingas, bet laukai neatitinka taisyklių (trūksta lauko, neigiama kaina, vizitas praeityje ir pan.) |

### 3.4. Panaudojimo pavyzdžiai

Užregistruoti vizitą:

```http
POST /api/clinics/1/services/1/appointments
Content-Type: application/json

{ "dateTime": "2027-01-15T09:00:00Z", "patientId": 6, "patientNotes": "Spaudimas krūtinėje." }
```

```http
HTTP/1.1 201 Created
Location: /api/clinics/1/services/1/appointments/13
Content-Type: application/json

{ "id": 13, "dateTime": "2027-01-15T09:00:00.000Z", "status": "PENDING",
  "patientNotes": "Spaudimas krūtinėje.", "doctorConclusion": null,
  "serviceId": 1, "patientId": 6, "patient": { "id": 6, "firstName": "Jonas", "lastName": "Jonaitis" } }
```

Neteisingi duomenys:

```http
POST /api/clinics/1/services
Content-Type: application/json

{ "name": "Neurologo konsultacija", "specialization": "Neurologija", "durationMinutes": 30, "price": -10 }
```

```http
HTTP/1.1 422 Unprocessable Entity

{ "status": 422, "message": "Validation failed",
  "errors": [ { "field": "price", "message": "Too small: expected number to be >=0" } ] }
```

### 3.5. Testavimas

Postman kolekcija [`postman/Medisera.postman_collection.json`](postman/Medisera.postman_collection.json) turi du aplankus:

- **15 API metodų** – sukuria kliniką, jos paslaugą ir vizitą, juos peržiūri, atnaujina ir pašalina (200, 201, 204);
- **Klaidų scenarijai** – 404, 400 ir 422 atvejai.

Paleidimas iš komandinės eilutės (API turi veikti):

```bash
npm test
```

Arba Postman programoje: Import → kolekcijos failas → Run collection. Kolekciją galima leisti pakartotinai, nes ji pati sukurtus duomenis ištrina.

### 3.6. Demonstraciniai duomenys

`npm run seed` įkelia 3 klinikas (Kaunas, Vilnius, Klaipėda), 7 paslaugas, 12 vizitų ir 10 naudotojų (1 administratorius, 4 gydytojai – ID 2–5, 5 pacientai – ID 6–10).
