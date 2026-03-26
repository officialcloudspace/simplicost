// =============================================================
// Routing Controller
// =============================================================

const { prisma } = require('../config/prisma');
const { success, error } = require('../utils/response');

const getRouting = async (req, res, next) => {
  try {
    const part = await prisma.part.findFirst({ where: { id: req.params.partId, orgId: req.orgId } });
    if (!part) return error(res, 'Part not found', 404);

    const items = await prisma.routingItem.findMany({
      where: { partId: req.params.partId },
      orderBy: { sortOrder: 'asc' },
      include: { workCenter: true },
    });
    return success(res, items);
  } catch (err) { next(err); }
};

const addRoutingItem = async (req, res, next) => {
  try {
    const { workCenterId, cycleTime, rateOverride } = req.body;

    const [part, wc] = await Promise.all([
      prisma.part.findFirst({ where: { id: req.params.partId, orgId: req.orgId } }),
      prisma.workCenterMaster.findFirst({ where: { id: workCenterId, orgId: req.orgId } }),
    ]);
    if (!part) return error(res, 'Part not found', 404);
    if (!wc)   return error(res, 'Work center not found', 404);

    const maxSort = await prisma.routingItem.aggregate({ where: { partId: part.id }, _max: { sortOrder: true } });
    const sortOrder = (maxSort._max.sortOrder || 0) + 1;
    const opNumber = `OP-${String(sortOrder * 10).padStart(3, '0')}`;

    const item = await prisma.$transaction(async (tx) => {
      const r = await tx.routingItem.create({
        data: { partId: part.id, workCenterId, opNumber, cycleTime, rateOverride, sortOrder },
        include: { workCenter: true },
      });
      await tx.part.update({
        where: { id: part.id },
        data: { lastEditedById: req.user.id, lastEditedAt: new Date() },
      });
      return r;
    });

    return success(res, item, 'Operation added', 201);
  } catch (err) { next(err); }
};

const updateRoutingItem = async (req, res, next) => {
  try {
    const { cycleTime, rateOverride, isEnabled } = req.body;

    const item = await prisma.routingItem.findFirst({
      where: { id: req.params.itemId, partId: req.params.partId },
    });
    if (!item) return error(res, 'Routing item not found', 404);

    const updated = await prisma.routingItem.update({
      where: { id: item.id },
      data: {
        ...(cycleTime    !== undefined && { cycleTime }),
        ...(rateOverride !== undefined && { rateOverride }),
        ...(isEnabled    !== undefined && { isEnabled }),
      },
      include: { workCenter: true },
    });

    await prisma.part.update({
      where: { id: req.params.partId },
      data: { lastEditedById: req.user.id, lastEditedAt: new Date() },
    });

    return success(res, updated);
  } catch (err) { next(err); }
};

const removeRoutingItem = async (req, res, next) => {
  try {
    const item = await prisma.routingItem.findFirst({
      where: { id: req.params.itemId, partId: req.params.partId },
    });
    if (!item) return error(res, 'Routing item not found', 404);

    await prisma.routingItem.delete({ where: { id: item.id } });
    await prisma.part.update({
      where: { id: req.params.partId },
      data: { lastEditedById: req.user.id, lastEditedAt: new Date() },
    });

    return success(res, {}, 'Operation removed');
  } catch (err) { next(err); }
};

const getWorkCenters = async (req, res, next) => {
  try {
    const { operation = '' } = req.query;
    const wcs = await prisma.workCenterMaster.findMany({
      where: { orgId: req.orgId, isActive: true, ...(operation && { operation }) },
      orderBy: { code: 'asc' },
    });
    return success(res, wcs);
  } catch (err) { next(err); }
};

module.exports = { getRouting, addRoutingItem, updateRoutingItem, removeRoutingItem, getWorkCenters };
