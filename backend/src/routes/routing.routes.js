const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, resolveOrg } = require('../middleware/auth');
const ctrl = require('../controllers/routing.controller');

router.use(authenticate, resolveOrg);

router.get('/work-centers', ctrl.getWorkCenters);
router.get('/:partId', ctrl.getRouting);
router.post('/:partId/items',
  [body('workCenterId').notEmpty(), body('cycleTime').isFloat({ min: 0 })],
  validate,
  ctrl.addRoutingItem,
);
router.patch('/:partId/items/:itemId', ctrl.updateRoutingItem);
router.delete('/:partId/items/:itemId', ctrl.removeRoutingItem);

module.exports = router;
