const router = require('express').Router();
const a = require('../utils/asyncHandler');
const c = require('../controllers/public.controller');
router.get('/', a(c.getStats));
module.exports = router;
