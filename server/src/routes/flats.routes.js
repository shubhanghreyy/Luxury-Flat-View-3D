const router = require('express').Router();
const a = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const { idsQuery } = require('../utils/schemas');
const c = require('../controllers/public.controller');
router.get('/', validate(idsQuery, 'query'), a(c.getFlatsByIds));
router.get('/:id(\\d+)', a(c.getFlat));
module.exports = router;
