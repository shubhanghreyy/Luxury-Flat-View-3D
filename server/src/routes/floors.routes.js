const router = require('express').Router();
const a = require('../utils/asyncHandler');
const c = require('../controllers/public.controller');
router.get('/:id(\\d+)', a(c.getFloor));
module.exports = router;
