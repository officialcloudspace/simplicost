// =============================================================
// Analytics Controller
// =============================================================

const { prisma } = require('../config/prisma');
const { success } = require('../utils/response');
const { getCurrentPrices } = require('../services/lmeService');

/**
 * GET /api/analytics/dashboard
 * Summary stats for the dashboard
 */
const getDashboardStats = async (req, res, next) => {
  try {
    const orgId = req.orgId;
    const lme   = getCurrentPrices();

    const [totalParts, parts, latestSnapshot, memberCount] = await Promise.all([
      prisma.part.count({ where: { orgId, status: { not: 'ARCHIVED' } } }),
      prisma.part.findMany({
        where: { orgId, status: { not: 'ARCHIVED' } },
        include: {
          bomItems:     { include: { material: true } },
          routingItems: { include: { workCenter: true } },
          lastEditedBy: { select: { id: true, name: true, avatarInitials: true } },
        },
        orderBy: { lastEditedAt: 'desc' },
      }),
      prisma.lmePriceSnapshot.findFirst({ orderBy: { fetchedAt: 'desc' } }),
      prisma.organizationMember.count({ where: { orgId } }),
    ]);

    // Calculate live costs for each part
    const partCosts = parts.map(p => {
      const rm = p.bomItems.reduce((sum, b) => {
        const price = b.material.lmeLinked && b.material.lmeMetal
          ? (lme[b.material.lmeMetal] ?? parseFloat(b.material.stdCost))
          : parseFloat(b.material.stdCost);
        return sum + parseFloat(b.quantity) * price;
      }, 0);

      const proc = p.routingItems
        .filter(r => r.isEnabled)
        .reduce((sum, r) => {
          const rate = parseFloat(r.rateOverride ?? r.workCenter.rate);
          return sum + (parseFloat(r.cycleTime) / 60) * rate;
        }, 0);

      return { part: p, rm, proc, total: rm + proc };
    });

    const totalRm   = partCosts.reduce((s, c) => s + c.rm, 0);
    const avgCost   = partCosts.length ? partCosts.reduce((s, c) => s + c.total, 0) / partCosts.length : 0;
    const maxCost   = partCosts.length ? Math.max(...partCosts.map(c => c.total)) : 0;
    const maxPart   = partCosts.find(c => c.total === maxCost);

    // Recent activity (last 5 parts edited)
    const recentParts = partCosts.slice(0, 5).map(c => ({
      id:            c.part.id,
      partNumber:    c.part.partNumber,
      name:          c.part.name,
      family:        c.part.family,
      lastEditedBy:  c.part.lastEditedBy,
      lastEditedAt:  c.part.lastEditedAt,
      rmCost:        parseFloat(c.rm.toFixed(2)),
      totalCost:     parseFloat(c.total.toFixed(2)),
    }));

    return success(res, {
      stats: {
        totalParts,
        memberCount,
        avgCostPerPart:  parseFloat(avgCost.toFixed(2)),
        totalRmSpend:    parseFloat(totalRm.toFixed(2)),
        highestCostPart: maxPart ? {
          partNumber: maxPart.part.partNumber,
          name:       maxPart.part.name,
          totalCost:  parseFloat(maxCost.toFixed(2)),
        } : null,
      },
      lmePrices:   lme,
      lmeUpdated:  latestSnapshot?.fetchedAt,
      recentParts,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/analytics/cost-breakdown
 * Per-part costs for charts
 */
const getCostBreakdown = async (req, res, next) => {
  try {
    const lme = getCurrentPrices();

    const parts = await prisma.part.findMany({
      where: { orgId: req.orgId, status: { not: 'ARCHIVED' } },
      include: {
        bomItems:     { include: { material: true } },
        routingItems: { include: { workCenter: true } },
      },
    });

    const data = parts.map(p => {
      const rm = p.bomItems.reduce((sum, b) => {
        const price = b.material.lmeLinked && b.material.lmeMetal
          ? (lme[b.material.lmeMetal] ?? parseFloat(b.material.stdCost))
          : parseFloat(b.material.stdCost);
        return sum + parseFloat(b.quantity) * price;
      }, 0);

      const proc = p.routingItems
        .filter(r => r.isEnabled)
        .reduce((sum, r) => {
          const rate = parseFloat(r.rateOverride ?? r.workCenter.rate);
          return sum + (parseFloat(r.cycleTime) / 60) * rate;
        }, 0);

      return {
        partNumber: p.partNumber,
        name:       p.name,
        family:     p.family,
        rmCost:     parseFloat(rm.toFixed(2)),
        procCost:   parseFloat(proc.toFixed(2)),
        totalCost:  parseFloat((rm + proc).toFixed(2)),
      };
    });

    // Family-level rollup
    const byFamily = {};
    data.forEach(d => {
      if (!byFamily[d.family]) byFamily[d.family] = { family: d.family, totalCost: 0, count: 0 };
      byFamily[d.family].totalCost += d.totalCost;
      byFamily[d.family].count++;
    });

    return success(res, {
      parts: data,
      byFamily: Object.values(byFamily),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/analytics/material-usage
 */
const getMaterialUsage = async (req, res, next) => {
  try {
    // Count how many parts use each material
    const usage = await prisma.bomItem.groupBy({
      by: ['materialId'],
      where: {
        part: { orgId: req.orgId, status: { not: 'ARCHIVED' } },
      },
      _count:  { partId: true },
      _sum:    { quantity: true },
      orderBy: { _count: { partId: 'desc' } },
    });

    // Enrich with material info
    const matIds = usage.map(u => u.materialId);
    const mats   = await prisma.materialMaster.findMany({ where: { id: { in: matIds } } });
    const matMap = Object.fromEntries(mats.map(m => [m.id, m]));

    const enriched = usage.map(u => ({
      material:  matMap[u.materialId],
      partCount: u._count.partId,
      totalQty:  parseFloat(u._sum.quantity),
    }));

    return success(res, enriched);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/analytics/operation-usage
 */
const getOperationUsage = async (req, res, next) => {
  try {
    const usage = await prisma.routingItem.groupBy({
      by: ['workCenterId'],
      where: {
        isEnabled: true,
        part: { orgId: req.orgId, status: { not: 'ARCHIVED' } },
      },
      _count:  { partId: true },
      _avg:    { cycleTime: true },
      orderBy: { _count: { partId: 'desc' } },
    });

    const wcIds = usage.map(u => u.workCenterId);
    const wcs   = await prisma.workCenterMaster.findMany({ where: { id: { in: wcIds } } });
    const wcMap = Object.fromEntries(wcs.map(w => [w.id, w]));

    const enriched = usage.map(u => ({
      workCenter:   wcMap[u.workCenterId],
      partCount:    u._count.partId,
      avgCycleTime: parseFloat((u._avg.cycleTime || 0).toFixed(2)),
    }));

    return success(res, enriched);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/analytics/cost-trend
 * Uses part version history to show cost evolution
 */
const getCostTrend = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const since = new Date(Date.now() - parseInt(days) * 86400000);

    const versions = await prisma.partVersion.findMany({
      where: { orgId: req.orgId, createdAt: { gte: since } },
      orderBy: { createdAt: 'asc' },
      include: { part: { select: { partNumber: true, name: true } } },
    });

    // Group by day
    const byDay = {};
    versions.forEach(v => {
      const day = v.createdAt.toISOString().split('T')[0];
      if (!byDay[day]) byDay[day] = { date: day, avgTotal: 0, count: 0 };
      byDay[day].avgTotal += parseFloat(v.totalCost);
      byDay[day].count++;
    });

    const trend = Object.values(byDay).map(d => ({
      date:     d.date,
      avgCost:  parseFloat((d.avgTotal / d.count).toFixed(2)),
      versions: d.count,
    }));

    return success(res, trend);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
  getCostBreakdown,
  getMaterialUsage,
  getOperationUsage,
  getCostTrend,
};
