const { verifyAccessToken } = require('../utils/jwt');
const { prisma } = require('../config/prisma');
const { error } = require('../utils/response');

/**
 * Verify JWT access token and attach user to req
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return error(res, 'No token provided', 401);
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return error(res, 'Token expired', 401);
      }
      return error(res, 'Invalid token', 401);
    }

    // Fetch user from DB to ensure still active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarInitials: true,
        platformRole: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return error(res, 'User not found or deactivated', 401);
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return error(res, 'Authentication failed', 500);
  }
};

/**
 * Resolve org context from X-Org-Id header or URL param
 * Must run AFTER authenticate
 */
const resolveOrg = async (req, res, next) => {
  try {
    const orgId = req.headers['x-org-id'] || req.params.orgId;

    if (!orgId) {
      return error(res, 'Organization context required (X-Org-Id header)', 400);
    }

    // Find the membership for this user in this org
    const membership = await prisma.organizationMember.findUnique({
      where: { userId_orgId: { userId: req.user.id, orgId } },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            shortName: true,
            slug: true,
            plan: true,
            status: true,
            featureFlags: true,
          },
        },
      },
    });

    // Super admins can access any org
    if (!membership && req.user.platformRole !== 'SUPER_ADMIN') {
      return error(res, 'You are not a member of this organization', 403);
    }

    if (membership?.organization?.status === 'SUSPENDED') {
      return error(res, 'Organization is suspended', 403);
    }

    req.orgId   = orgId;
    req.org     = membership?.organization;
    req.orgRole = membership?.role || req.user.platformRole;
    next();
  } catch (err) {
    console.error('resolveOrg error:', err);
    return error(res, 'Failed to resolve organization', 500);
  }
};

/**
 * Role guard factory — usage: requireRole('ADMIN', 'OWNER')
 */
const requireRole = (...roles) => (req, res, next) => {
  // SUPER_ADMIN bypasses all role checks
  if (req.user?.platformRole === 'SUPER_ADMIN') return next();

  const userRole = req.orgRole;
  // Role hierarchy: SUPER_ADMIN > OWNER > ADMIN > MEMBER
  const hierarchy = { SUPER_ADMIN: 4, OWNER: 3, ADMIN: 2, MEMBER: 1 };
  const userLevel = hierarchy[userRole] || 0;
  const required  = Math.max(...roles.map(r => hierarchy[r] || 0));

  if (userLevel < required) {
    return error(res, `Requires role: ${roles.join(' or ')}`, 403);
  }
  next();
};

/**
 * Feature flag guard — usage: requireFeature('advancedAnalytics')
 */
const requireFeature = (flag) => (req, res, next) => {
  const flags = req.org?.featureFlags || {};
  if (!flags[flag]) {
    return error(res, `Feature '${flag}' is not available on your plan`, 403);
  }
  next();
};

module.exports = { authenticate, resolveOrg, requireRole, requireFeature };
