// =============================================================
// User Controller
// =============================================================

const bcrypt = require('bcryptjs');
const { prisma } = require('../config/prisma');
const { success, error } = require('../utils/response');

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 12;

/**
 * PATCH /api/users/me
 */
const updateProfile = async (req, res, next) => {
  try {
    const { name } = req.body;

    const initials = name
      ? name.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
      : undefined;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(name     && { name: name.trim(), avatarInitials: initials }),
      },
      select: { id: true, email: true, name: true, avatarInitials: true, platformRole: true },
    });

    return success(res, user, 'Profile updated');
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/users/me/change-password
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) return error(res, 'Current password is incorrect', 400);

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash } });

    // Revoke all refresh tokens to force re-login everywhere
    await prisma.refreshToken.updateMany({
      where: { userId: req.user.id },
      data: { isRevoked: true },
    });

    return success(res, {}, 'Password changed — please log in again');
  } catch (err) {
    next(err);
  }
};

module.exports = { updateProfile, changePassword };
