// =============================================================
// Version Controller
// =============================================================

const { prisma } = require('../config/prisma');
const { success, error, paginated } = require('../utils/response');

/**
 * GET /api/versions/:partId
 * List all saved versions for a part
 */
const listVersions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const part = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
    });
    if (!part) return error(res, 'Part not found', 404);

    const [versions, total] = await Promise.all([
      prisma.partVersion.findMany({
        where: { partId: req.params.partId, orgId: req.orgId },
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          savedByUser: { select: { id: true, name: true, avatarInitials: true } },
        },
      }),
      prisma.partVersion.count({ where: { partId: req.params.partId, orgId: req.orgId } }),
    ]);

    return paginated(res, versions, total, page, limit);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/versions/org/all
 * All versions across org (for version history page)
 */
const listOrgVersions = async (req, res, next) => {
  try {
    const { page = 1, limit = 30 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [versions, total] = await Promise.all([
      prisma.partVersion.findMany({
        where: { orgId: req.orgId },
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          savedByUser: { select: { id: true, name: true, avatarInitials: true } },
          part: { select: { id: true, partNumber: true, name: true } },
        },
      }),
      prisma.partVersion.count({ where: { orgId: req.orgId } }),
    ]);

    return paginated(res, versions, total, page, limit);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/versions/:partId
 * Save a version snapshot of current BOM + routing
 */
const saveVersion = async (req, res, next) => {
  try {
    const { note, lmePrices } = req.body;

    const part = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
      include: {
        bomItems: { include: { material: true }, orderBy: { sortOrder: 'asc' } },
        routingItems: { include: { workCenter: true }, orderBy: { sortOrder: 'asc' } },
        versions: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!part) return error(res, 'Part not found', 404);

    // Auto-increment version tag
    const lastTag = part.versions[0]?.tag || 'v0.0';
    const lastNum = parseFloat(lastTag.replace('v', '')) || 0;
    const newTag  = `v${(Math.floor(lastNum) + 1)}.0`;

    // Build snapshots
    const bomSnapshot = part.bomItems.map(b => ({
      materialId:   b.material.id,
      materialCode: b.material.code,
      materialName: b.material.name,
      quantity:     parseFloat(b.quantity),
      unit:         b.material.unit,
      stdCost:      parseFloat(b.material.stdCost),
      lmeLinked:    b.material.lmeLinked,
      lmeMetal:     b.material.lmeMetal,
    }));

    const routingSnapshot = part.routingItems.map(r => ({
      workCenterId:   r.workCenter.id,
      workCenterCode: r.workCenter.code,
      workCenterName: r.workCenter.name,
      opNumber:       r.opNumber,
      operation:      r.workCenter.operation,
      cycleTime:      parseFloat(r.cycleTime),
      rate:           parseFloat(r.rateOverride ?? r.workCenter.rate),
      isEnabled:      r.isEnabled,
    }));

    // Calculate costs at snapshot time
    const rmCost = bomSnapshot.reduce((sum, b) => {
      const price = b.lmeLinked && lmePrices?.[b.lmeMetal]
        ? parseFloat(lmePrices[b.lmeMetal])
        : b.stdCost;
      return sum + b.quantity * price;
    }, 0);

    const processingCost = routingSnapshot
      .filter(r => r.isEnabled)
      .reduce((sum, r) => sum + (r.cycleTime / 60) * r.rate, 0);

    const totalCost = (rmCost + processingCost) * 1.25; // incl overhead

    const version = await prisma.$transaction(async (tx) => {
      const v = await tx.partVersion.create({
        data: {
          partId:        part.id,
          orgId:         req.orgId,
          savedBy:       req.user.id,
          tag:           newTag,
          note:          note || `Saved by ${req.user.name}`,
          bomSnapshot,
          routingSnapshot,
          rmCost,
          processingCost,
          totalCost,
        },
        include: {
          savedByUser: { select: { id: true, name: true, avatarInitials: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          orgId:      req.orgId,
          userId:     req.user.id,
          action:     'CREATE',
          resource:   'version',
          resourceId: v.id,
          after:      { tag: newTag, partId: part.id },
        },
      });

      return v;
    });

    return success(res, version, `Version ${newTag} saved`, 201);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/versions/:partId/:versionId/restore
 * Restore a version — replaces current BOM + routing
 */
const restoreVersion = async (req, res, next) => {
  try {
    const version = await prisma.partVersion.findFirst({
      where: { id: req.params.versionId, partId: req.params.partId, orgId: req.orgId },
    });
    if (!version) return error(res, 'Version not found', 404);

    const bomSnapshot     = version.bomSnapshot;
    const routingSnapshot = version.routingSnapshot;

    await prisma.$transaction(async (tx) => {
      // Delete existing BOM + routing
      await tx.bomItem.deleteMany({ where: { partId: req.params.partId } });
      await tx.routingItem.deleteMany({ where: { partId: req.params.partId } });

      // Restore BOM
      for (let i = 0; i < bomSnapshot.length; i++) {
        const b = bomSnapshot[i];
        // Lookup material by code in this org
        const mat = await tx.materialMaster.findFirst({
          where: { orgId: req.orgId, code: b.materialCode },
        });
        if (mat) {
          await tx.bomItem.create({
            data: {
              partId:      req.params.partId,
              materialId:  mat.id,
              quantity:    b.quantity,
              costAtEntry: b.stdCost,
              sortOrder:   i + 1,
            },
          });
        }
      }

      // Restore routing
      for (let i = 0; i < routingSnapshot.length; i++) {
        const r = routingSnapshot[i];
        const wc = await tx.workCenterMaster.findFirst({
          where: { orgId: req.orgId, code: r.workCenterCode },
        });
        if (wc) {
          await tx.routingItem.create({
            data: {
              partId:      req.params.partId,
              workCenterId: wc.id,
              opNumber:    r.opNumber,
              cycleTime:   r.cycleTime,
              isEnabled:   r.isEnabled,
              sortOrder:   i + 1,
            },
          });
        }
      }

      // Update part
      await tx.part.update({
        where: { id: req.params.partId },
        data: { lastEditedById: req.user.id, lastEditedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          orgId:      req.orgId,
          userId:     req.user.id,
          action:     'RESTORE_VERSION',
          resource:   'part',
          resourceId: req.params.partId,
          after:      { restoredVersionId: version.id, tag: version.tag },
        },
      });
    });

    return success(res, {}, `Part restored to ${version.tag}`);
  } catch (err) {
    next(err);
  }
};

module.exports = { listVersions, listOrgVersions, saveVersion, restoreVersion };
