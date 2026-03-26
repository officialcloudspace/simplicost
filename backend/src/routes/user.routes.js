// user.routes.js
const userRouter = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const userCtrl = require('../controllers/user.controller');

userRouter.use(authenticate);
userRouter.patch('/me', body('name').optional().trim().notEmpty(), validate, userCtrl.updateProfile);
userRouter.post('/me/change-password',
  [body('currentPassword').notEmpty(), body('newPassword').isLength({ min: 8 })],
  validate,
  userCtrl.changePassword,
);

module.exports = userRouter;
