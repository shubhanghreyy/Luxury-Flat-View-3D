const express = require('express');
const rateLimit = require('express-rate-limit');
const a = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const s = require('../utils/schemas');
const pub = require('../controllers/public.controller');

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res
      .status(429)
      .json({
        error: { code: 'RATE_LIMITED', message: 'Too many enquiries, please try again later' },
      }),
});

const router = express.Router();
router.use('/auth', require('./auth.routes'));
router.use('/societies', require('./societies.routes'));
router.use('/buildings', require('./buildings.routes'));
router.use('/floors', require('./floors.routes'));
router.use('/flats', require('./flats.routes'));
router.use('/enquiries', enquiryLimiter, require('./enquiries.routes'));
router.use('/stats', require('./stats.routes'));
router.use('/admin', require('./admin.routes'));
router.get('/health', (_req, res) => res.json({ ok: true }));
module.exports = { router, a, validate, s, pub };
