// =============================================================
// Organization Controller
// =============================================================

const { prisma } = require('../config/prisma');
const { success, error } = require('../utils/response');

/**
 * GET /api/orgs/me
 * All orgs the current user belongs to
 */
const getMyOrgs = async (req, res, next) => {
  try {
    const memberships = await prisma.organizationMember.findMany({
      where: { userId: req.user.id },
      include: {
        organization: {
          select: {
            id: true, name: true, shortName: true, slug: true,
            plan: true, status: true, featureFlags: true, settings: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return success(res, memberships.map(m => ({
      org:  m.organization,
      role: m.role,
    })));
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/orgs/:orgId
 */
const getOrg = async (req, res, next) => {
  try {
    const org = await prisma.organization.findUnique({
      where: { id: req.orgId },
      include: {
        _count: { select: { members: true, parts: true } },
      },
    });
    if (!org) return error(res, 'Organization not found', 404);
    return success(res, org);
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/orgs/:orgId  (OWNER only)
 */
const updateOrg = async (req, res, next) => {
  try {
    const { name, settings } = req.body;

    const updated = await prisma.organization.update({
      where: { id: req.orgId },
      data: {
        ...(name     && { name }),
        ...(settings && { settings }),
        updatedAt: new Date(),
      },
    });

    return success(res, updated, 'Organization updated');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/orgs/:orgId/members
 */
const getMembers = async (req, res, next) => {
  try {
    const members = await prisma.organizationMember.findMany({
      where: { orgId: req.orgId },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarInitials: true, lastLoginAt: true, isActive: true },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return success(res, members.map(m => ({
      ...m.user,
      role:     m.role,
      joinedAt: m.joinedAt,
    })));
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/orgs/:orgId/members/:userId/role  (ADMIN+)
 */
const updateMemberRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const { userId } = req.params;

    // Cannot change own role
    if (userId === req.user.id) {
      return error(res, 'Cannot change your own role', 400);
    }

    // Cannot promote to OWNER unless you are OWNER
    if (role === 'OWNER' && req.orgRole !== 'OWNER') {
      return error(res, 'Only the owner can transfer ownership', 403);
    }

    const member = await prisma.organizationMember.findUnique({
      where: { userId_orgId: { userId, orgId: req.orgId } },
    });
    if (!member) return error(res, 'Member not found', 404);

    const updated = await prisma.organizationMember.update({
      where: { userId_orgId: { userId, orgId: req.orgId } },
      data: { role },
    });

    return success(res, updated, 'Role updated');
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/orgs/:orgId/members/:userId  (ADMIN+)
 */
const removeMember = async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (userId === req.user.id) return error(res, 'Cannot remove yourself', 400);

    await prisma.organizationMember.delete({
      where: { userId_orgId: { userId, orgId: req.orgId } },
    });

    return success(res, {}, 'Member removed');
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/orgs/:orgId/invite  (ADMIN+)
 */
const inviteMember = async (req, res, next) => {
  try {
    const { email, role = 'MEMBER' } = req.body;

    // Check if already a member
    const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      const alreadyMember = await prisma.organizationMember.findUnique({
        where: { userId_orgId: { userId: existingUser.id, orgId: req.orgId } },
      });
      if (alreadyMember) return error(res, 'User is already a member', 409);
    }

    // Create or update invite
    const expiresAt = new Date(Date.now() + 7 * 86400000); // 7 days
    const invite = await prisma.orgInvite.upsert({
      where: { token: (await prisma.orgInvite.findFirst({ where: { orgId: req.orgId, email: email.toLowerCase() } }))?.token || 'nonexistent' },
      create: { orgId: req.orgId, email: email.toLowerCase(), role, invitedBy: req.user.id, expiresAt },
      update: { role, expiresAt, invitedBy: req.user.id },
    });

    // In production: send email with invite link
    // await emailService.sendInvite({ email, orgName: req.org.name, inviterName: req.user.name, token: invite.token });

    await prisma.auditLog.create({
      data: {
        orgId: req.orgId, userId: req.user.id,
        action: 'INVITE', resource: 'user',
        after: { email, role },
      },
    });

    return success(res, {
      inviteToken: invite.token,
      email,
      expiresAt,
      // In dev: return invite link directly for testing
      inviteLink: `${process.env.FRONTEND_URL}/invite/${invite.token}`,
    }, 'Invite sent', 201);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/orgs/accept-invite/:token
 * Accept an org invitation (called after registration)
 */
const acceptInvite = async (req, res, next) => {
  try {
    const invite = await prisma.orgInvite.findUnique({
      where: { token: req.params.token },
      include: { organization: true },
    });

    if (!invite) return error(res, 'Invite not found', 404);
    if (invite.acceptedAt) return error(res, 'Invite already accepted', 400);
    if (invite.expiresAt < new Date()) return error(res, 'Invite has expired', 400);

    // Add user to org
    await prisma.$transaction(async (tx) => {
      await tx.organizationMember.create({
        data: { userId: req.user.id, orgId: invite.orgId, role: invite.role, invitedBy: invite.invitedBy },
      });
      await tx.orgInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });
    });

    return success(res, { org: invite.organization, role: invite.role }, 'Joined organization');
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/orgs/:orgId/features  (OWNER + SUPER_ADMIN)
 * Toggle feature flags
 */
const updateFeatureFlags = async (req, res, next) => {
  try {
    const { featureFlags } = req.body;

    const org = await prisma.organization.update({
      where: { id: req.orgId },
      data: { featureFlags },
    });

    return success(res, { featureFlags: org.featureFlags }, 'Feature flags updated');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMyOrgs, getOrg, updateOrg,
  getMembers, updateMemberRole, removeMember,
  inviteMember, acceptInvite, updateFeatureFlags,
};
