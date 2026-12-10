const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

function secret() {
  return process.env.JWT_SECRET || 'dev-only-secret';
}

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, secret(), {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });
}

function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  try {
    req.user = jwt.verify(token, secret(), { algorithms: ['HS256'] });
    return next();
  } catch {
    return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired token'));
  }
}

module.exports = { requireAuth, signToken };
