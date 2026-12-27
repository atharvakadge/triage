/**
 * Validates req.body / req.query / req.params against Zod schemas.
 * The cleaned values (trimmed, lowercased, numbers coerced, defaults applied)
 * are put on req.validated, so controllers only ever see trusted data.
 * A ZodError goes to the error handler, which turns it into a 400 response.
 *
 * Usage: validate({ params: idParamSchema, body: noteSchema })
 */
const validate = (schemas) => (req, res, next) => {
  try {
    req.validated = {};
    for (const part of ['params', 'query', 'body']) {
      if (schemas[part]) {
        req.validated[part] = schemas[part].parse(req[part] ?? {});
      }
    }
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = validate;
