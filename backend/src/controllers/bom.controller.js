// =============================================================
// BOM Controller
// =============================================================

const { prisma } = require('../config/prisma');
const { success, error } = require('../utils/response');

/**
 * GET /api/bom/:partId
 */
const getBOM = async (req, res, next) => {
  try {
    const part = await prisma.part.findFirst({ where: { id: req.params.partId, orgId: req.orgId } });
    if (!part) return error(res, 'Part not found', 404);

    const items = await prisma.bomItem.findMany({
      where: { partId: req.params.partId },
      orderBy: { sortOrder: 'asc' },
      include: { material: true },
    });

    return success(res, items);
  } catch (err) { next(err); }
};

/**
 * POST /api/bom/:partId/items  — add materials to BOM
 * Body: { items: [{ materialId, quantity }] }
 */
const addBOMItems = async (req, res, next) => {
  try {
    const { items } = req.body; // array

    const part = await prisma.part.findFirst({ where: { id: req.params.partId, orgId: req.orgId } });
    if (!part) return error(res, 'Part not found', 404);

    // Verify all materials belong to this org
    const matIds = items.map(i => i.materialId);
    const mats   = await prisma.materialMaster.findMany({ where: { id: { in: matIds }, orgId: req.orgId } });
    if (mats.length !== matIds.length) return error(res, 'One or more materials not found in this org', 400);

    const matMap = Object.fromEntries(mats.map(m => [m.id, m]));

    // Get current max sort order
    const maxSort = await prisma.bomItem.aggregate({ where: { partId: part.id }, _max: { sortOrder: true } });
    let sortOrder = (maxSort._max.sortOrder || 0) + 1;

    const created = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const item of items) {
        const mat = matMap[item.materialId];
        // Upsert — if already in BOM, update quantity
        const bom = await tx.bomItem.upsert({
          where: { partId_materialId: { partId: part.id, materialId: item.materialId } },
          create: {
            partId: part.id,
            materialId: item.materialId,
            quantity: item.quantity,
            costAtEntry: parseFloat(mat.stdCost),
            sortOrder: sortOrder++,
          },
          update: { quantity: item.quantity },
          include: { material: true },
        });
        results.push(bom);
      }

      // Touch part lastEditedAt
      await tx.part.update({
        where: { id: part.id },
        data: { lastEditedById: req.user.id, lastEditedAt: new Date() },
      });

      await tx.auditLog.create({
        data: { orgId: req.orgId, userId: req.user.id, action: 'UPDATE', resource: 'bom', resourceId: part.id },
      });

      return results;
    });

    return success(res, created, 'BOM updated', 201);
  } catch (err) { next(err); }
};

/**
 * PATCH /api/bom/:partId/items/:itemId
 */
const updateBOMItem = async (req, res, next) => {
  try {
    const { quantity } = req.body;

    const item = await prisma.bomItem.findFirst({
      where: { id: req.params.itemId, partId: req.params.partId },
    });
    if (!item) return error(res, 'BOM item not found', 404);

    const updated = await prisma.bomItem.update({
      where: { id: item.id },
      data: { quantity },
      include: { material: true },
    });

    await prisma.part.update({
      where: { id: req.params.partId },
      data: { lastEditedById: req.user.id, lastEditedAt: new Date() },
    });

    return success(res, updated);
  } catch (err) { next(err); }
};

/**
 * DELETE /api/bom/:partId/items/:itemId
 */
const removeBOMItem = async (req, res, next) => {
  try {
    const item = await prisma.bomItem.findFirst({
      where: { id: req.params.itemId, partId: req.params.partId },
    });
    if (!item) return error(res, 'BOM item not found', 404);

    await prisma.bomItem.delete({ where: { id: item.id } });
    await prisma.part.update({
      where: { id: req.params.partId },
      data: { lastEditedById: req.user.id, lastEditedAt: new Date() },
    });

    return success(res, {}, 'BOM item removed');
  } catch (err) { next(err); }
};

/**
 * GET /api/bom/materials  — material master for org
 */
const getMaterials = async (req, res, next) => {
  try {
    const { search = '', category = '' } = req.query;
    const materials = await prisma.materialMaster.findMany({
      where: {
        orgId: req.orgId,
        isActive: true,
        ...(category && { category }),
        ...(search && {
          OR: [
            { code: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
          ],
        }),
      },
      orderBy: { code: 'asc' },
    });
    return success(res, materials);
  } catch (err) { next(err); }
};

module.exports = { getBOM, addBOMItems, updateBOMItem, removeBOMItem, getMaterials };
