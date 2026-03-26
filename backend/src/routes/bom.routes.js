// =============================================================
// bom.routes.js
// =============================================================
const bomRouter = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, resolveOrg } = require('../middleware/auth');
const bomCtrl = require('../controllers/bom.controller');

bomRouter.use(authenticate, resolveOrg);

bomRouter.get('/materials', bomCtrl.getMaterials);
bomRouter.get('/:partId', bomCtrl.getBOM);
bomRouter.post('/:partId/items',
  body('items').isArray({ min: 1 }).withMessage('Items array required'),
  body('items.*.materialId').notEmpty(),
  body('items.*.quantity').isFloat({ min: 0.001 }),
  validate,
  bomCtrl.addBOMItems,
);
bomRouter.patch('/:partId/items/:itemId',
  body('quantity').isFloat({ min: 0.001 }),
  validate,
  bomCtrl.updateBOMItem,
);
bomRouter.delete('/:partId/items/:itemId', bomCtrl.removeBOMItem);

module.exports = bomRouter;

// =============================================================
// routing.routes.js
// =============================================================
const routingRouter = require('express').Router();
const routingCtrl = require('../controllers/routing.controller');

routingRouter.use(authenticate, resolveOrg);

routingRouter.get('/work-centers', routingCtrl.getWorkCenters);
routingRouter.get('/:partId', routingCtrl.getRouting);
routingRouter.post('/:partId/items',
  body('workCenterId').notEmpty(),
  body('cycleTime').isFloat({ min: 0 }),
  validate,
  routingCtrl.addRoutingItem,
);
routingRouter.patch('/:partId/items/:itemId', routingCtrl.updateRoutingItem);
routingRouter.delete('/:partId/items/:itemId', routingCtrl.removeRoutingItem);

module.exports = routingRouter;
