// lme.routes.js
const lmeRouter = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, resolveOrg, requireRole } = require('../middleware/auth');
const lmeCtrl = require('../controllers/lme.controller');

lmeRouter.use(authenticate);
lmeRouter.get('/prices',          resolveOrg, lmeCtrl.getPrices);
lmeRouter.get('/history',         resolveOrg, lmeCtrl.getPriceHistory);
lmeRouter.post('/override',       resolveOrg, requireRole('ADMIN', 'OWNER'), body('metal').notEmpty(), body('price').isFloat({ min: 0 }), validate, lmeCtrl.setOverride);
lmeRouter.delete('/override/:metal', resolveOrg, requireRole('ADMIN', 'OWNER'), lmeCtrl.removeOverride);

module.exports = lmeRouter;
