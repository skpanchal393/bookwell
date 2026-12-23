import { badRequest } from '../lib/errors.js';

/** Validate req[part] with a zod schema and replace it with the parsed value. */
export const validate =
  (schema, part = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(badRequest('Validation failed', details));
    }
    if (part === 'query') req.validatedQuery = result.data;
    else req[part] = result.data;
    next();
  };
