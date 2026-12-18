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
| Autentifikacija | JWT (jsonwebtoken, HS256), bcryptjs, cookie-parser |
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

Jei naudojate vietinį MySQL, `.env` faile nurodykite savo naudotoją ir slaptažodį. `.env` faile būtinas `JWT_SECRET` (bent 32 simboliai), kitaip serveris nepasileis. Jį galima sugeneruoti komanda `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. `npm run seed` duomenų bazę sukuria pats ir kiekvieną kartą ją perkuria iš naujo.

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
| 400 Bad Request | Sugadintas JSON, užklausos kūnas nėra JSON objektas arba netinkami užklausos parametrai (`page=0`, `status=LAUKIA` ir pan.) |
| 404 Not Found | Resursas nerastas arba nepriklauso tėviniam resursui |
| 409 Conflict | Vizito laikas šiai paslaugai jau užimtas |
| 422 Unprocessable Entity | JSON teisingas, bet laukai neatitinka taisyklių (trūksta lauko, neigiama kaina, vizitas praeityje ir pan.) |

#### Puslapiavimas

Visi sąrašai puslapiuojami parametrais `page` (nuo 1) ir `pageSize` (1–100, numatyta 10):

```http
GET /api/clinics?page=1&pageSize=2
```
```json
{
  "data": [ { "id": 1, "name": "Medisera Kauno klinika", "...": "...", "_links": { "...": "..." } }, { "id": 2, "...": "..." } ],
  "meta": { "page": 1, "pageSize": 2, "totalItems": 3, "totalPages": 2 },
  "_links": {
    "self":  { "href": "/api/clinics?page=1&pageSize=2" },
    "first": { "href": "/api/clinics?page=1&pageSize=2" },
    "next":  { "href": "/api/clinics?page=2&pageSize=2" },
    "last":  { "href": "/api/clinics?page=2&pageSize=2" }
  }
}
```

#### Filtravimas

| Sąrašas | Filtrai |
|---|---|
| `GET /api/clinics` | `city` (tikslus), `search` (pavadinime, mieste ar adrese) |
| `GET /api/clinics/{id}/services` | `specialization`, `search`, `minPrice`, `maxPrice`, `doctorId` |
| `GET /api/clinics/{id}/services/{id}/appointments` | `status`, `from`, `to` (datos intervalas), `patientId` |

Filtrus galima derinti tarpusavyje ir su puslapiavimu, pvz. `/api/clinics/1/services?minPrice=20&maxPrice=50&page=1&pageSize=5`.

#### Hypermedia

Kiekvienas resursas turi `_links` su nuorodomis į save, susijusius resursus ir galimus veiksmus:

```json
"_links": {
  "self":         { "href": "/api/clinics/1/services/1" },
  "clinic":       { "href": "/api/clinics/1" },
  "appointments": { "href": "/api/clinics/1/services/1/appointments" },
  "update":       { "href": "/api/clinics/1/services/1", "method": "PUT" },
  "delete":       { "href": "/api/clinics/1/services/1", "method": "DELETE" },
  "collection":   { "href": "/api/clinics/1/services" }
}
```

#### Klinikos panelė – resursas iš kelių esybių

`GET /api/clinics/{clinicId}/dashboard` sujungia **klinikos, paslaugų, vizitų ir naudotojų (gydytojų, pacientų)** duomenis:

- `clinic` – klinikos informacija;
- `stats` – paslaugų ir vizitų skaičius, vizitai pagal būseną, unikalių pacientų skaičius, įvykusių vizitų pajamos;
- `services` – paslaugos su atsakingu gydytoju ir vizitų skaičiais;
- `upcomingAppointments` – artimiausi 5 laukiami vizitai su pacientu, paslauga ir gydytoju.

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

Postman kolekcija [`postman/Medisera.postman_collection.json`](postman/Medisera.postman_collection.json) turi penkis aplankus:

- **0. Prisijungimas** – prisijungia kaip ADMIN, DOCTOR ir PATIENT ir išsaugo žetonus kintamuosiuose (`adminToken`, `doctorToken`, `patientToken`);
- **15 API metodų** – sukuria kliniką, jos paslaugą ir vizitą, juos peržiūri, atnaujina ir pašalina (200, 201, 204);
- **Klaidų scenarijai** – 404, 400 ir 422 atvejai;
- **Puslapiavimas, filtrai, hypermedia, panelė** – naujų reikalavimų patikrinimai;
- **Autentifikacija ir autorizacija** – registracija, 401 ir 403 atvejai, refresh, pakartotinio refresh žetono aptikimas, logout.

Kolekcijos lygiu (Authorization skirtukas) naudojamas `{{adminToken}}`; užklausos, kurias atlieka pacientas ar gydytojas, turi savo Authorization nustatymą.

Paleidimas iš komandinės eilutės (API turi veikti):

```bash
npm test
```

Arba Postman programoje: Import → kolekcijos failas → Run collection. Kolekciją galima leisti pakartotinai, nes ji pati sukurtus duomenis ištrina.

### 3.6. Demonstraciniai duomenys

`npm run seed` įkelia 3 klinikas (Kaunas, Vilnius, Klaipėda), 7 paslaugas, 12 vizitų ir 10 naudotojų (1 administratorius, 4 gydytojai – ID 2–5, 5 pacientai – ID 6–10). Visų demonstracinių naudotojų slaptažodis – `Medisera2026!` (pvz., `admin@medisera.lt`, `tomas.petraitis@medisera.lt`, `jonas.jonaitis@example.com`).

## 4. Autentifikacija ir autorizacija (2 laboratorinis darbas)

### 4.1. Metodai

| Metodas | Kelias | Paskirtis | Kodai |
|---|---|---|---|
| POST | `/api/auth/register` | Registracija (visada PATIENT) | 201, 409, 422 |
| POST | `/api/auth/login` | Prisijungimas | 200, 401, 422 |
| POST | `/api/auth/refresh` | Naujas access žetonas pagal refresh slapuką | 200, 401 |
| POST | `/api/auth/logout` | Atsijungimas – sesija atšaukiama | 204, 401 |
| GET | `/api/auth/me` | Prisijungusio naudotojo profilis | 200, 401 |
| GET | `/api/users?role=` | Naudotojų sąrašas | 200, 401, 403 |
| GET | `/api/users/{id}` | Naudotojas | 200, 401, 403, 404 |
| PUT | `/api/users/{id}/role` | Rolės keitimas | 200, 401, 403, 404, 422 |
| GET | `/api/appointments` | Prisijungusio naudotojo vizitai iš visų klinikų (PATIENT – savo, DOCTOR – savo paslaugų, ADMIN – visi) | 200, 400, 401 |

### 4.2. Žetonai

**Access žetonas** – JWT, pasirašytas HS256 algoritmu serverio slaptu raktu `JWT_SECRET` (laikomas `.env`, ne Git'e). Sukuriamas ir pasirašomas `src/auth.js` funkcijoje `signAccessToken`, tikrinamas `verifyAccessToken` (leidžiamas tik HS256, tikrinami `iss`, `aud`, `exp`). Galioja 15 min.

```json
{ "sub": "6", "role": "PATIENT", "sid": "0c6c…-uuid", "iat": 1795769164, "exp": 1795770064,
  "iss": "medisera-api", "aud": "medisera-client" }
```

| Claim | Reikšmė |
|---|---|
| `sub` | Naudotojo ID |
| `role` | PATIENT / DOCTOR / ADMIN |
| `sid` | Sesijos ID (`sessions` lentelė) – leidžia atšaukti žetoną prieš jam pasibaigiant |
| `iat`, `exp` | Išdavimo ir pasibaigimo laikas |
| `iss`, `aud` | Kas išdavė ir kam skirtas |

**Refresh žetonas** – atsitiktiniai 48 baitai (ne JWT), galioja 7 dienas. Duomenų bazėje (`sessions`) saugoma tik jo SHA-256 maiša, todėl nutekėjus DB žetonų panaudoti nepavyktų. Kiekvieną kartą kviečiant `/refresh` žetonas pakeičiamas nauju (rotacija); jei senasis panaudojamas pakartotinai, laikoma, kad jis pavogtas, ir visa sesija atšaukiama.

**Logout** pažymi sesiją `revokedAt`. Kadangi kiekviena užklausa tikrina, ar žetono `sid` sesija neatšaukta, po atsijungimo nebegalioja nei refresh, nei dar nepasibaigęs access žetonas. Pakeitus naudotojo rolę atšaukiamos visos jo sesijos, kad senuose žetonuose neliktų senos rolės.

### 4.3. Žetonų perdavimas

| | Access žetonas | Refresh žetonas |
|---|---|---|
| Kur | `Authorization: Bearer …` antraštė | Slapukas `refreshToken` |
| Žymės | – | `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`, produkcijoje `Secure` |
| Kodėl | Nesiunčiamas automatiškai, todėl neveikia CSRF; klientas laiko jį tik atmintyje | JavaScript jo neperskaito (apsauga nuo XSS vagystės), siunčiamas tik `/api/auth` keliams ir tik iš tos pačios svetainės (apsauga nuo CSRF) |
| Trūkumas | Jei puslapyje būtų XSS, atmintyje esantį žetoną galima pavogti – todėl jis trumpas (15 min) | Slapukai veikia tik naršyklėse ir tame pačiame domene; reikia CORS su `credentials` |

### 4.4. Rolės ir teisės

| Veiksmas | Svečias | PATIENT | DOCTOR | ADMIN |
|---|---|---|---|---|
| Klinikų ir paslaugų peržiūra | ✓ | ✓ | ✓ | ✓ |
| Klinikų kūrimas, keitimas, trynimas | 401 | 403 | 403 | ✓ |
| Paslaugų kūrimas, trynimas | 401 | 403 | 403 | ✓ |
| Paslaugos keitimas | 401 | 403 | tik savo | ✓ |
| Vizitų sąrašas | 401 | tik savo vizitai | tik savo paslaugos | ✓ |
| Vizito peržiūra | 401 | tik savo | tik savo paslaugos | ✓ |
| Registracija vizitui | 401 | tik sau (ID iš žetono) | 403 | ✓ (nurodo pacientą) |
| Vizito keitimas | 401 | savo laukiantį; be išvadų ir COMPLETED | savo paslaugos; be paciento pastabų | ✓ |
| Vizito trynimas | 401 | tik savo | 403 | ✓ |
| Klinikos panelė | 401 | 403 | tik savo klinikos | ✓ |
| Naudotojų valdymas | 401 | 403 | 403 | ✓ (ne savo rolė) |

**401** – naudotojas neatpažintas (nėra žetono, netinkamas parašas, pasibaigęs, atšaukta sesija). **403** – naudotojas atpažintas, bet neturi teisės.

### 4.5. Apsaugos

- Slaptažodžiai saugomi bcrypt maišomis (10 raundų); `passwordHash` niekada negrąžinamas (Sequelize `defaultScope`).
- Prisijungiant neatskleidžiama, ar egzistuoja el. paštas – tas pats 401 pranešimas ir tas pats atsakymo laikas (bcrypt tikrinamas net nesant naudotojo).
- Teisių eskalacija: registruojantis laukas `role` atmetamas (Zod `.strict()`, 422); naudotojo ID ir rolė imami tik iš pasirašyto žetono, ne iš užklausos kūno; administratorius negali pakeisti savo rolės.
- Žetonų klastojimas: priimamas tik `HS256` (atmetamas `alg: none`), tikrinami parašas, `iss`, `aud`, `exp`.
- SQL injekcijos: visos užklausos per Sequelize parametrizuotas užklausas; įvestis validuojama Zod schemomis (tipai, ilgiai, `.strict()` – papildomi laukai atmetami), ID tikrinami kaip sveikieji skaičiai.
- Užklausos kūnas ribojamas 100 kB (413), išjungta `X-Powered-By` antraštė.

## 5. Naudotojo sąsaja (3 laboratorinis darbas)

Naudotojo sąsaja – atskiras projektas [`medisera-web`](https://github.com/CrimsnCatle/medisera-web) (React + Vite). API pakeitimai sąsajai:

- **CORS** (`cors` paketas, `src/app.js`): leidžiami adresai nurodomi `.env` kintamuoju `FRONTEND_URL`, `credentials: true` – kad būtų siunčiamas refresh slapukas.
- **`COOKIE_SAMESITE`**: `strict` (numatyta), kai sąsaja ir API tame pačiame domene; `none`, kai skirtinguose (tada slapukas automatiškai `Secure`).
- **`GET /api/appointments`** – puslapiui „Mano vizitai“: vizitai iš visų klinikų, apriboti pagal rolę žetone.
