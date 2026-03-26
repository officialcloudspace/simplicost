// =============================================================
// Parts Controller
// =============================================================

const { prisma } = require('../config/prisma');
const { success, error, paginated } = require('../utils/response');

/**
 * GET /api/parts?page=1&limit=20&search=&family=&status=
 */
const listParts = async (req, res, next) => {
  try {
    const {
      page   = 1,
      limit  = 20,
      search = '',
      family = '',
      status = '',
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      orgId: req.orgId,
      ...(status ? { status } : { status: { not: 'ARCHIVED' } }),
      ...(family && { family }),
      ...(search && {
        OR: [
          { partNumber: { contains: search, mode: 'insensitive' } },
          { name:       { contains: search, mode: 'insensitive' } },
          { family:     { contains: search, mode: 'insensitive' } },
          { partType:   { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [parts, total] = await Promise.all([
      prisma.part.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { lastEditedAt: 'desc' },
        include: {
          lastEditedBy: { select: { id: true, name: true, avatarInitials: true } },
          _count: { select: { bomItems: true, routingItems: true, versions: true } },
        },
      }),
      prisma.part.count({ where }),
    ]);

    return paginated(res, parts, total, page, limit);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/parts/:partId
 * Full part with BOM + routing
 */
const getPart = async (req, res, next) => {
  try {
    const part = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
      include: {
        lastEditedBy: { select: { id: true, name: true, avatarInitials: true } },
        bomItems: {
          orderBy: { sortOrder: 'asc' },
          include: {
            material: {
              select: {
                id: true, code: true, name: true, category: true,
                unit: true, stdCost: true, lmeLinked: true, lmeMetal: true,
              },
            },
          },
        },
        routingItems: {
          orderBy: { sortOrder: 'asc' },
          include: {
            workCenter: {
              select: { id: true, code: true, name: true, operation: true, department: true, rate: true },
            },
          },
        },
        _count: { select: { versions: true } },
      },
    });

    if (!part) return error(res, 'Part not found', 404);

    return success(res, part);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/parts
 */
const createPart = async (req, res, next) => {
  try {
    const { partNumber, name, family, partType } = req.body;

    // Auto-generate part number if not provided
    let finalPartNumber = partNumber;
    if (!finalPartNumber) {
      const last = await prisma.part.findFirst({
        where: { orgId: req.orgId },
        orderBy: { partNumber: 'desc' },
        select: { partNumber: true },
      });
      const lastNum = last ? parseInt(last.partNumber.replace('PN-', '')) : 0;
      finalPartNumber = `PN-${String(lastNum + 1).padStart(3, '0')}`;
    }

    // Check uniqueness within org
    const exists = await prisma.part.findUnique({
      where: { orgId_partNumber: { orgId: req.orgId, partNumber: finalPartNumber } },
    });
    if (exists) return error(res, `Part number ${finalPartNumber} already exists in this organization`, 409);

    const part = await prisma.$transaction(async (tx) => {
      const newPart = await tx.part.create({
        data: {
          orgId: req.orgId,
          partNumber: finalPartNumber,
          name,
          family,
          partType,
          lastEditedById: req.user.id,
        },
      });

      await tx.auditLog.create({
        data: {
          orgId: req.orgId,
          userId: req.user.id,
          action: 'CREATE',
          resource: 'part',
          resourceId: newPart.id,
          after: { partNumber: finalPartNumber, name },
        },
      });

      return newPart;
    });

    return success(res, part, 'Part created successfully', 201);
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/parts/:partId
 */
const updatePart = async (req, res, next) => {
  try {
    const { name, family, partType, status } = req.body;

    const existing = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
    });
    if (!existing) return error(res, 'Part not found', 404);

    const part = await prisma.$transaction(async (tx) => {
      const updated = await tx.part.update({
        where: { id: req.params.partId },
        data: {
          ...(name     && { name }),
          ...(family   && { family }),
          ...(partType && { partType }),
          ...(status   && { status }),
          lastEditedById: req.user.id,
          lastEditedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          orgId: req.orgId,
          userId: req.user.id,
          action: 'UPDATE',
          resource: 'part',
          resourceId: updated.id,
          before: { name: existing.name, status: existing.status },
          after: { name: updated.name, status: updated.status },
        },
      });

      return updated;
    });

    return success(res, part, 'Part updated');
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/parts/:partId  (soft delete — archives)
 */
const deletePart = async (req, res, next) => {
  try {
    const existing = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
    });
    if (!existing) return error(res, 'Part not found', 404);

    await prisma.$transaction(async (tx) => {
      await tx.part.update({
        where: { id: req.params.partId },
        data: { status: 'ARCHIVED', lastEditedById: req.user.id },
      });

      await tx.auditLog.create({
        data: {
          orgId: req.orgId,
          userId: req.user.id,
          action: 'DELETE',
          resource: 'part',
          resourceId: req.params.partId,
          before: { partNumber: existing.partNumber, name: existing.name },
        },
      });
    });

    return success(res, {}, 'Part archived');
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/parts/:partId/recalculate
 * Recalculate and persist cached costs using current LME prices
 */
const recalculateCosts = async (req, res, next) => {
  try {
    const { lmePrices } = req.body; // { copper, brass, steel, aluminum }

    const part = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
      include: {
        bomItems: { include: { material: true } },
        routingItems: { include: { workCenter: true } },
      },
    });
    if (!part) return error(res, 'Part not found', 404);

    // Calculate RM cost
    const rmCost = part.bomItems.reduce((sum, b) => {
      let price = parseFloat(b.material.stdCost);
      if (b.material.lmeLinked && b.material.lmeMetal && lmePrices?.[b.material.lmeMetal]) {
        price = parseFloat(lmePrices[b.material.lmeMetal]);
      }
      return sum + (parseFloat(b.quantity) * price);
    }, 0);

    // Calculate processing cost
    const processingCost = part.routingItems
      .filter(r => r.isEnabled)
      .reduce((sum, r) => {
        const rate = parseFloat(r.rateOverride ?? r.workCenter.rate);
        return sum + (parseFloat(r.cycleTime) / 60) * rate;
      }, 0);

    const totalCost = rmCost + processingCost;

    // Persist cached costs
    const updated = await prisma.part.update({
      where: { id: part.id },
      data: {
        cachedRmCost: rmCost,
        cachedProcessingCost: processingCost,
        cachedTotalCost: totalCost,
        lastEditedById: req.user.id,
        lastEditedAt: new Date(),
      },
    });

    return success(res, {
      rmCost: rmCost.toFixed(4),
      processingCost: processingCost.toFixed(4),
      totalCost: totalCost.toFixed(4),
      breakdown: {
        laborCost:    (processingCost * 0.40).toFixed(4),
        consumables:  (processingCost * 0.20).toFixed(4),
        powerCost:    (processingCost * 0.20).toFixed(4),
        maintenance:  (processingCost * 0.20).toFixed(4),
        grossMargin:  (totalCost * 0.25).toFixed(4),
        costOfProduction: (totalCost * 1.25).toFixed(4),
      },
    }, 'Costs recalculated');
  } catch (err) {
    next(err);
  }
};

module.exports = { listParts, getPart, createPart, updatePart, deletePart, recalculateCosts };
