const router = require('express').Router();
const { authenticate, resolveOrg, requireFeature } = require('../middleware/auth');
const ctrl = require('../controllers/export.controller');

router.use(authenticate, resolveOrg, requireFeature('export'));

router.get('/bom/:partId',           ctrl.exportBOM);
router.get('/routing/:partId',       ctrl.exportRouting);
router.get('/cost-analysis/:partId', ctrl.exportCostAnalysis);
router.get('/parts',                 ctrl.exportAllParts);

module.exports = router;
