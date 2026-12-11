const AppError = require('../utils/AppError');

/** validate(schema, 'body' | 'query' | 'params') */
module.exports =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return next(
        new AppError(400, 'VALIDATION_ERROR', details[0]?.message || 'Invalid input', details)
      );
    }
    req[source === 'query' ? 'validQuery' : source] = result.data;
    return next();
  };
