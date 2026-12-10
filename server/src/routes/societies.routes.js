const router = require('express').Router();
const a = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const { societyListQuery } = require('../utils/schemas');
const c = require('../controllers/public.controller');

router.get('/', validate(societyListQuery, 'query'), a(c.listSocieties));
router.get('/cities', a(c.listCities));
router.get('/:slug', a(c.getSociety));
router.get('/:slug/buildings/:buildingSlug', a(c.getBuildingBySlug));
module.exports = router;
