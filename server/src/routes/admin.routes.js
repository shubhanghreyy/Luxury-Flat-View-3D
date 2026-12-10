const router = require('express').Router();
const a = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const s = require('../utils/schemas');
const { requireAuth } = require('../middleware/auth');
const { svgUpload, imageUpload } = require('../middleware/upload');
const c = require('../controllers/admin.controller');

router.use(requireAuth); // every admin route needs a valid JWT -> 401 otherwise

router.get('/dashboard', a(c.dashboard));

router.get('/societies', a(c.listSocieties));
router.post('/societies', validate(s.societySchema), a(c.createSociety));
router.put('/societies/:id(\\d+)', validate(s.societySchema), a(c.updateSociety));
router.delete('/societies/:id(\\d+)', a(c.deleteSociety));

router.get('/buildings', a(c.listBuildings));
router.post('/buildings', validate(s.buildingSchema), a(c.createBuilding));
router.put('/buildings/:id(\\d+)', validate(s.buildingSchema), a(c.updateBuilding));
router.delete('/buildings/:id(\\d+)', a(c.deleteBuilding));

router.get('/floors', a(c.listFloors));
router.post('/floors', validate(s.floorSchema), a(c.createFloor));
router.put('/floors/:id(\\d+)', validate(s.floorSchema), a(c.updateFloor));
router.delete('/floors/:id(\\d+)', a(c.deleteFloor));
router.get('/floors/:id(\\d+)/svg-report', a(c.floorSvgReport));
router.post('/floors/:id(\\d+)/svg', svgUpload, a(c.uploadFloorSvg));

router.get('/flats', a(c.listFlats));
router.post('/flats', validate(s.flatSchema), a(c.createFlat));
router.put('/flats/:id(\\d+)', validate(s.flatSchema), a(c.updateFlat));
router.patch('/flats/:id(\\d+)/status', validate(s.statusSchema), a(c.updateFlatStatus));
router.delete('/flats/:id(\\d+)', a(c.deleteFlat));

router.get('/enquiries', a(c.listEnquiries));
router.patch('/enquiries/:id(\\d+)', validate(s.enquiryStatusSchema), a(c.updateEnquiry));

router.post('/uploads/image', imageUpload, a(c.uploadImage));
module.exports = router;
