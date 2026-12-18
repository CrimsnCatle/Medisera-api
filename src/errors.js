class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

const notFound = (what) => new HttpError(404, `${what} not found`);

// Kelio parametras turi būti teigiamas sveikasis skaičius, kitaip toks resursas neegzistuoja (404)
function parseId(value, what) {
  if (!/^[1-9]\d*$/.test(String(value))) throw notFound(what);
  return Number(value);
}

// Užklausos kūnas: blogas JSON ar ne objektas -> 400, objekto laukai neatitinka taisyklių -> 422
function validate(schema, body) {
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new HttpError(422, 'Validation failed', result.error.issues.map((i) => ({
      field: i.path.join('.') || null,
      message: i.message,
    })));
  }
  return result.data;
}

// Express klaidų apdorojimas – visada grąžina JSON
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ status: 400, message: 'Malformed JSON in request body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ status: 413, message: 'Request body too large' });
  }
  if (err instanceof HttpError) {
    // 401 atsakyme nurodoma, kokio tipo autentifikacijos tikimasi
    if (err.status === 401) res.set('WWW-Authenticate', 'Bearer realm="medisera-api"');
    const body = { status: err.status, message: err.message };
    if (err.errors) body.errors = err.errors;
    return res.status(err.status).json(body);
  }
  console.error(err);
  return res.status(500).json({ status: 500, message: 'Internal server error' });
}

module.exports = { HttpError, notFound, parseId, validate, errorHandler };
