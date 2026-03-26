// version.routes.js
const vRouter = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, resolveOrg, requireFeature } = require('../middleware/auth');
const vCtrl = require('../controllers/version.controller');

vRouter.use(authenticate, resolveOrg);

vRouter.get('/org/all', requireFeature('versionHistory'), vCtrl.listOrgVersions);
vRouter.get('/:partId', requireFeature('versionHistory'), vCtrl.listVersions);
vRouter.post('/:partId', requireFeature('versionHistory'), body('note').optional().isString(), validate, vCtrl.saveVersion);
vRouter.post('/:partId/:versionId/restore', requireFeature('versionHistory'), vCtrl.restoreVersion);

module.exports = vRouter;
