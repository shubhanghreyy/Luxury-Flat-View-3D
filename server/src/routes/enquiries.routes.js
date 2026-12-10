const router = require('express').Router();
const a = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const { enquirySchema } = require('../utils/schemas');
const c = require('../controllers/public.controller');
router.post('/', validate(enquirySchema), a(c.createEnquiry));
module.exports = router;
