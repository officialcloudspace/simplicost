// =============================================================
// LME Controller
// =============================================================

const { prisma } = require('../config/prisma');
const { success, error } = require('../utils/response');
const { getCurrentPrices } = require('../services/lmeService');

/**
 * GET /api/lme/prices
 * Returns current LME prices (from cache or latest snapshot)
 * Respects org-level overrides
 */
const getPrices = async (req, res, next) => {
  try {
    const base = getCurrentPrices();

    // Apply org-level overrides if any
    if (req.orgId) {
      const overrides = await prisma.lmePriceOverride.findMany({
        where: { orgId: req.orgId },
      });
      for (const o of overrides) {
        if (!o.expiresAt || o.expiresAt > new Date()) {
          base[o.metal] = parseFloat(o.price);
        }
      }
    }

    // Fetch last snapshot timestamp
    const lastSnapshot = await prisma.lmePriceSnapshot.findFirst({
      orderBy: { fetchedAt: 'desc' },
      select: { fetchedAt: true, source: true },
    });

    return success(res, {
      prices: base,
      lastUpdated: lastSnapshot?.fetchedAt || new Date(),
      source: lastSnapshot?.source || 'simulated',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/lme/history?days=7
 * Price trend for charts
 */
const getPriceHistory = async (req, res, next) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const since = new Date(Date.now() - days * 86400000);

    const snapshots = await prisma.lmePriceSnapshot.findMany({
      where: { fetchedAt: { gte: since } },
      orderBy: { fetchedAt: 'asc' },
      // Limit to ~1 point per hour to avoid bloat
      take: days * 24,
    });

    return success(res, snapshots);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/lme/override  (ADMIN+)
 * Set a custom price override for this org
 */
const setOverride = async (req, res, next) => {
  try {
    const { metal, price, expiresAt } = req.body;

    const validMetals = ['copper', 'brass', 'steel', 'aluminum'];
    if (!validMetals.includes(metal)) {
      return error(res, `Invalid metal. Must be one of: ${validMetals.join(', ')}`, 400);
    }

    const override = await prisma.lmePriceOverride.upsert({
      where: { orgId_metal: { orgId: req.orgId, metal } },
      create: { orgId: req.orgId, metal, price, setBy: req.user.id, expiresAt },
      update: { price, setBy: req.user.id, expiresAt, updatedAt: new Date() },
    });

    return success(res, override, 'Price override set');
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/lme/override/:metal  (ADMIN+)
 */
const removeOverride = async (req, res, next) => {
  try {
    const { metal } = req.params;
    await prisma.lmePriceOverride.deleteMany({
      where: { orgId: req.orgId, metal },
    });
    return success(res, {}, 'Override removed — using live LME price');
  } catch (err) {
    next(err);
  }
};

module.exports = { getPrices, getPriceHistory, setOverride, removeOverride };
