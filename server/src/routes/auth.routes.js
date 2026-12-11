const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const a = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const { loginSchema } = require('../utils/schemas');
const { requireAuth } = require('../middleware/auth');
const c = require('../controllers/auth.controller');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 20,
});
router.post('/login', loginLimiter, validate(loginSchema), a(c.login));
router.get('/me', requireAuth, a(c.me));
module.exports = router;
