const router = require('express').Router();
const { authenticate, resolveOrg, requireFeature } = require('../middleware/auth');
const ctrl = require('../controllers/analytics.controller');

router.use(authenticate, resolveOrg);

router.get('/dashboard',        ctrl.getDashboardStats);
router.get('/cost-breakdown',   ctrl.getCostBreakdown);
router.get('/material-usage',   ctrl.getMaterialUsage);
router.get('/operation-usage',  ctrl.getOperationUsage);
router.get('/cost-trend',       requireFeature('advancedAnalytics'), ctrl.getCostTrend);

module.exports = router;
