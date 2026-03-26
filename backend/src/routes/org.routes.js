const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, resolveOrg, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/org.controller');

router.use(authenticate);

router.get('/me', ctrl.getMyOrgs);
router.post('/accept-invite/:token', ctrl.acceptInvite);

// Routes below need org context
router.get('/:orgId',           resolveOrg, ctrl.getOrg);
router.patch('/:orgId',         resolveOrg, requireRole('OWNER'), body('name').optional().trim().notEmpty(), validate, ctrl.updateOrg);
router.get('/:orgId/members',   resolveOrg, ctrl.getMembers);
router.patch('/:orgId/members/:userId/role', resolveOrg, requireRole('ADMIN', 'OWNER'), body('role').isIn(['MEMBER', 'ADMIN', 'OWNER']), validate, ctrl.updateMemberRole);
router.delete('/:orgId/members/:userId',     resolveOrg, requireRole('ADMIN', 'OWNER'), ctrl.removeMember);
router.post('/:orgId/invite',   resolveOrg, requireRole('ADMIN', 'OWNER'), body('email').isEmail(), validate, ctrl.inviteMember);
router.patch('/:orgId/features', resolveOrg, requireRole('OWNER'), body('featureFlags').isObject(), validate, ctrl.updateFeatureFlags);

module.exports = router;
