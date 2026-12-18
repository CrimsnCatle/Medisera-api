// Puslapiavimas, filtrų pagalbinės funkcijos ir hypermedia (HATEOAS) nuorodos
const { HttpError } = require('./errors');

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

// ?page=1&pageSize=10 -> { page, pageSize, limit, offset }. Netinkamos reikšmės -> 400
function parsePagination(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const pageSize = query.pageSize === undefined ? DEFAULT_PAGE_SIZE : Number(query.pageSize);
  const errors = [];
  if (!Number.isInteger(page) || page < 1) errors.push({ field: 'page', message: 'Must be an integer >= 1' });
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
    errors.push({ field: 'pageSize', message: `Must be an integer from 1 to ${MAX_PAGE_SIZE}` });
  }
  if (errors.length) throw new HttpError(400, 'Invalid query parameters', errors);
  return { page, pageSize, limit: pageSize, offset: (page - 1) * pageSize };
}

// Skaitinis užklausos parametras (pvz. ?minPrice=20). Netinkamas -> 400
function parseNumberParam(query, name) {
  if (query[name] === undefined || query[name] === '') return undefined;
  const v = Number(query[name]);
  if (!Number.isFinite(v)) throw new HttpError(400, 'Invalid query parameters', [{ field: name, message: 'Must be a number' }]);
  return v;
}

// Datos užklausos parametras (pvz. ?from=2026-11-01). Netinkamas -> 400
function parseDateParam(query, name) {
  if (query[name] === undefined || query[name] === '') return undefined;
  const d = new Date(query[name]);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'Invalid query parameters', [{ field: name, message: 'Must be a valid date (ISO 8601)' }]);
  return d;
}

// Nuoroda į tą patį sąrašą kitame puslapyje, išlaikant filtrus
function pageHref(req, page, pageSize) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(req.query)) {
    if (k !== 'page' && k !== 'pageSize') params.set(k, v);
  }
  params.set('page', page);
  params.set('pageSize', pageSize);
  return `${req.baseUrl}${req.path === '/' ? '' : req.path}?${params.toString()}`;
}

// Puslapiuoto sąrašo atsakymas: { data, meta, _links }
function collection(req, rows, totalItems, { page, pageSize }, extraLinks = {}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const links = { self: { href: pageHref(req, page, pageSize) } };
  links.first = { href: pageHref(req, 1, pageSize) };
  if (page > 1) links.prev = { href: pageHref(req, Math.min(page - 1, totalPages), pageSize) };
  if (page < totalPages) links.next = { href: pageHref(req, page + 1, pageSize) };
  links.last = { href: pageHref(req, totalPages, pageSize) };
  return { data: rows, meta: { page, pageSize, totalItems, totalPages }, _links: { ...links, ...extraLinks } };
}

// Hypermedia nuorodos kiekvienam resursui
const clinicPath = (clinicId) => `/api/clinics/${clinicId}`;
const servicePath = (clinicId, serviceId) => `${clinicPath(clinicId)}/services/${serviceId}`;
const appointmentPath = (clinicId, serviceId, id) => `${servicePath(clinicId, serviceId)}/appointments/${id}`;

function clinicLinks(clinic) {
  const self = clinicPath(clinic.id);
  return {
    self: { href: self },
    services: { href: `${self}/services` },
    dashboard: { href: `${self}/dashboard` },
    update: { href: self, method: 'PUT' },
    delete: { href: self, method: 'DELETE' },
    collection: { href: '/api/clinics' },
  };
}

function serviceLinks(service) {
  const self = servicePath(service.clinicId, service.id);
  return {
    self: { href: self },
    clinic: { href: clinicPath(service.clinicId) },
    appointments: { href: `${self}/appointments` },
    update: { href: self, method: 'PUT' },
    delete: { href: self, method: 'DELETE' },
    collection: { href: `${clinicPath(service.clinicId)}/services` },
  };
}

function appointmentLinks(appointment, clinicId) {
  const self = appointmentPath(clinicId, appointment.serviceId, appointment.id);
  return {
    self: { href: self },
    service: { href: servicePath(clinicId, appointment.serviceId) },
    clinic: { href: clinicPath(clinicId) },
    update: { href: self, method: 'PUT' },
    delete: { href: self, method: 'DELETE' },
    collection: { href: `${servicePath(clinicId, appointment.serviceId)}/appointments` },
  };
}

// Sequelize objektas -> JSON su _links
const withLinks = (model, links) => ({ ...model.toJSON(), _links: links });

module.exports = {
  parsePagination, parseNumberParam, parseDateParam, collection,
  clinicLinks, serviceLinks, appointmentLinks, withLinks, clinicPath, servicePath,
};
