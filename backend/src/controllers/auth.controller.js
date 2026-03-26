// =============================================================
// Auth Controller
// =============================================================

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { prisma } = require('../config/prisma');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  getRefreshExpiryMs,
} = require('../utils/jwt');
const { success, error } = require('../utils/response');

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 12;

/**
 * POST /api/auth/register
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, orgName, orgSlug, joinOrgId } = req.body;

    // Check email uniqueness
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      return error(res, 'Email already registered', 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const initials = name.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

    let org;
    let role = 'MEMBER';

    if (joinOrgId) {
      // Joining an existing org
      org = await prisma.organization.findUnique({ where: { id: joinOrgId } });
      if (!org) return error(res, 'Organization not found', 404);
    } else {
      // Creating a new org
      const slug = (orgSlug || orgName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')).slice(0, 60);
      
      // Check slug uniqueness
      const slugExists = await prisma.organization.findUnique({ where: { slug } });
      if (slugExists) return error(res, 'Organization slug already taken', 409);

      org = await prisma.organization.create({
        data: {
          name: orgName,
          shortName: orgName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2),
          slug,
          plan: 'FREE',
          featureFlags: { livePolling: true, presence: false, versionHistory: false, advancedAnalytics: false, export: true },
        },
      });
      role = 'OWNER';
    }

    // Create user + membership in a transaction
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email: email.toLowerCase(),
          passwordHash,
          name: name.trim(),
          avatarInitials: initials,
          isEmailVerified: true, // skip email verification for now
        },
      });

      await tx.organizationMember.create({
        data: { userId: newUser.id, orgId: org.id, role },
      });

      // Seed default material master if new org
      if (role === 'OWNER') {
        await tx.lmePriceOverride.createMany({
          data: [
            { orgId: org.id, metal: 'copper',   price: 8.45, setBy: newUser.id },
            { orgId: org.id, metal: 'brass',    price: 6.75, setBy: newUser.id },
            { orgId: org.id, metal: 'steel',    price: 3.18, setBy: newUser.id },
            { orgId: org.id, metal: 'aluminum', price: 2.45, setBy: newUser.id },
          ],
          skipDuplicates: true,
        });
      }

      await tx.auditLog.create({
        data: { orgId: org.id, userId: newUser.id, action: 'CREATE', resource: 'user', resourceId: newUser.id },
      });

      return newUser;
    });

    // Issue tokens
    const tokenPayload = { userId: user.id };
    const accessToken  = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + getRefreshExpiryMs()),
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
      },
    });

    return success(res, {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarInitials: user.avatarInitials,
        platformRole: user.platformRole,
      },
      org: {
        id: org.id,
        name: org.name,
        shortName: org.shortName,
        slug: org.slug,
        plan: org.plan,
        featureFlags: org.featureFlags,
      },
      orgRole: role,
    }, 'Account created successfully', 201);

  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        memberships: {
          include: {
            organization: {
              select: {
                id: true, name: true, shortName: true, slug: true,
                plan: true, status: true, featureFlags: true,
              },
            },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    if (!user || !user.isActive) {
      return error(res, 'Invalid email or password', 401);
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      return error(res, 'Invalid email or password', 401);
    }

    // Default to first org membership
    const defaultMembership = user.memberships[0];
    if (!defaultMembership) {
      return error(res, 'No organization found for this user', 400);
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        orgId: defaultMembership.orgId,
        userId: user.id,
        action: 'LOGIN',
        resource: 'user',
        resourceId: user.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      },
    });

    // Issue tokens
    const tokenPayload = { userId: user.id };
    const accessToken  = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + getRefreshExpiryMs()),
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
      },
    });

    return success(res, {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarInitials: user.avatarInitials,
        platformRole: user.platformRole,
      },
      // Send all orgs so frontend can populate org switcher
      orgs: user.memberships.map(m => ({
        org: m.organization,
        role: m.role,
      })),
      // Default context
      currentOrg: defaultMembership.organization,
      orgRole: defaultMembership.role,
    }, 'Logged in successfully');

  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/refresh
 * Exchange refresh token for new access token
 */
const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) return error(res, 'Refresh token required', 400);

    // Verify signature
    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      return error(res, 'Invalid or expired refresh token', 401);
    }

    // Check DB — ensure not revoked
    const stored = await prisma.refreshToken.findUnique({ where: { token } });
    if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
      return error(res, 'Refresh token invalid or expired', 401);
    }

    // Rotate: revoke old, issue new
    const newAccessToken  = generateAccessToken({ userId: decoded.userId });
    const newRefreshToken = generateRefreshToken({ userId: decoded.userId });

    await prisma.$transaction([
      prisma.refreshToken.update({ where: { id: stored.id }, data: { isRevoked: true } }),
      prisma.refreshToken.create({
        data: {
          userId: decoded.userId,
          token: newRefreshToken,
          expiresAt: new Date(Date.now() + getRefreshExpiryMs()),
          userAgent: req.get('user-agent'),
          ipAddress: req.ip,
        },
      }),
    ]);

    return success(res, { accessToken: newAccessToken, refreshToken: newRefreshToken }, 'Tokens refreshed');

  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/logout
 */
const logout = async (req, res, next) => {
  try {
    const { refreshToken: token } = req.body;

    if (token) {
      await prisma.refreshToken.updateMany({
        where: { token },
        data: { isRevoked: true },
      });
    }

    // Audit
    if (req.user) {
      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'LOGOUT',
          resource: 'user',
          resourceId: req.user.id,
          ipAddress: req.ip,
        },
      });
    }

    return success(res, {}, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 */
const me = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        memberships: {
          include: {
            organization: {
              select: {
                id: true, name: true, shortName: true, slug: true,
                plan: true, status: true, featureFlags: true,
              },
            },
          },
        },
      },
    });

    return success(res, {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarInitials: user.avatarInitials,
        platformRole: user.platformRole,
        lastLoginAt: user.lastLoginAt,
      },
      orgs: user.memberships.map(m => ({
        org: m.organization,
        role: m.role,
      })),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, refreshToken, logout, me };
