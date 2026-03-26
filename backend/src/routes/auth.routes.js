// =============================================================
// auth.routes.js
// =============================================================
const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const ctrl = require('../controllers/auth.controller');

router.post('/register',
  [
    body('name').trim().notEmpty().withMessage('Name required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 8 }).withMessage('Password min 8 chars'),
    body('orgName').if(body('joinOrgId').not().exists()).notEmpty().withMessage('Org name required when creating new org'),
  ],
  validate,
  ctrl.register,
);

router.post('/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  validate,
  ctrl.login,
);

router.post('/refresh',
  body('refreshToken').notEmpty().withMessage('Refresh token required'),
  validate,
  ctrl.refreshToken,
);

router.post('/logout', authenticate, ctrl.logout);
router.get('/me', authenticate, ctrl.me);

module.exports = router;
