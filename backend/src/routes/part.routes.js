const router = require('express').Router();
const { body, query } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, resolveOrg, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/part.controller');

// All part routes require auth + org context
router.use(authenticate, resolveOrg);

router.get('/',
  [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 })],
  validate,
  ctrl.listParts,
);

router.get('/:partId', ctrl.getPart);

router.post('/',
  [
    body('name').trim().notEmpty().withMessage('Part name required'),
    body('family').trim().notEmpty().withMessage('Family required'),
    body('partType').trim().notEmpty().withMessage('Part type required'),
  ],
  validate,
  ctrl.createPart,
);

router.patch('/:partId',
  [body('name').optional().trim().notEmpty()],
  validate,
  ctrl.updatePart,
);

router.delete('/:partId', requireRole('ADMIN', 'OWNER'), ctrl.deletePart);

router.post('/:partId/recalculate',
  body('lmePrices').optional().isObject(),
  validate,
  ctrl.recalculateCosts,
);

module.exports = router;
