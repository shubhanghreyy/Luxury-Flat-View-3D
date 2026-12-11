const multer = require('multer');

// eslint-disable-next-line no-unused-vars
module.exports = (err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'File too large' : err.message;
    return res.status(400).json({ error: { code: 'UPLOAD_ERROR', message } });
  }
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res
      .status(409)
      .json({ error: { code: 'DUPLICATE', message: 'A record with these values already exists' } });
  }
  if (err && err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res
      .status(400)
      .json({ error: { code: 'BAD_REFERENCE', message: 'Referenced record does not exist' } });
  }
  const status = err.status || 500;
  if (status >= 500 && process.env.NODE_ENV !== 'test') console.error(err);
  res.status(status).json({
    error: {
      code: err.code && status < 500 ? err.code : status >= 500 ? 'INTERNAL_ERROR' : 'ERROR',
      message: status >= 500 ? 'Something went wrong' : err.message,
      ...(err.details ? { details: err.details } : {}),
    },
  });
};
