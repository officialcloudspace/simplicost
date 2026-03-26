// =============================================================
// Export Controller
// Generates CSV and PDF-ready data for BOM / Routing / Analysis
// =============================================================

const { prisma } = require('../config/prisma');
const { success, error } = require('../utils/response');
const { getCurrentPrices } = require('../services/lmeService');

/**
 * Helper: Convert array of objects to CSV string
 */
const toCSV = (rows, headers) => {
  const escape = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    return str.includes(',') || str.includes('"') || str.includes('\n')
      ? `"${str.replace(/"/g, '""')}"`
      : str;
  };
  const headerRow = headers.map(h => escape(h.label)).join(',');
  const dataRows  = rows.map(row => headers.map(h => escape(row[h.key])).join(','));
  return [headerRow, ...dataRows].join('\n');
};

/**
 * GET /api/export/bom/:partId?format=csv
 */
const exportBOM = async (req, res, next) => {
  try {
    const { format = 'csv' } = req.query;

    const part = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
      include: {
        bomItems: {
          orderBy: { sortOrder: 'asc' },
          include: { material: true },
        },
      },
    });
    if (!part) return error(res, 'Part not found', 404);

    const lme = getCurrentPrices();

    const rows = part.bomItems.map((b, i) => {
      const livePrice = b.material.lmeLinked && b.material.lmeMetal
        ? (lme[b.material.lmeMetal] ?? parseFloat(b.material.stdCost))
        : parseFloat(b.material.stdCost);
      const lineTotal = parseFloat(b.quantity) * livePrice;

      return {
        seq:        i + 1,
        code:       b.material.code,
        name:       b.material.name,
        category:   b.material.category,
        quantity:   parseFloat(b.quantity),
        unit:       b.material.unit,
        stdCost:    parseFloat(b.material.stdCost).toFixed(4),
        livePrice:  livePrice.toFixed(4),
        lineTotal:  lineTotal.toFixed(4),
        lmeLinked:  b.material.lmeLinked ? 'Yes' : 'No',
      };
    });

    if (format === 'json') return success(res, { part: { partNumber: part.partNumber, name: part.name }, bom: rows });

    // CSV
    const headers = [
      { key: 'seq',       label: '#' },
      { key: 'code',      label: 'Material ID' },
      { key: 'name',      label: 'Description' },
      { key: 'category',  label: 'Category' },
      { key: 'quantity',  label: 'Quantity' },
      { key: 'unit',      label: 'Unit' },
      { key: 'stdCost',   label: 'Std Cost ($)' },
      { key: 'livePrice', label: 'Live Price ($)' },
      { key: 'lineTotal', label: 'Line Total ($)' },
      { key: 'lmeLinked', label: 'LME Linked' },
    ];

    const csv = toCSV(rows, headers);
    const filename = `BOM_${part.partNumber}_${Date.now()}.csv`;

    await prisma.auditLog.create({
      data: { orgId: req.orgId, userId: req.user.id, action: 'EXPORT', resource: 'bom', resourceId: part.id },
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/export/routing/:partId?format=csv
 */
const exportRouting = async (req, res, next) => {
  try {
    const { format = 'csv' } = req.query;

    const part = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
      include: {
        routingItems: {
          orderBy: { sortOrder: 'asc' },
          include: { workCenter: true },
        },
      },
    });
    if (!part) return error(res, 'Part not found', 404);

    const rows = part.routingItems.map(r => {
      const rate    = parseFloat(r.rateOverride ?? r.workCenter.rate);
      const opCost  = r.isEnabled ? ((parseFloat(r.cycleTime) / 60) * rate).toFixed(4) : '0.0000';
      return {
        opNumber:   r.opNumber,
        operation:  r.workCenter.operation,
        workCenter: r.workCenter.code,
        wcName:     r.workCenter.name,
        department: r.workCenter.department,
        cycleTime:  parseFloat(r.cycleTime),
        rate:       rate.toFixed(2),
        opCost,
        enabled:    r.isEnabled ? 'Yes' : 'No',
      };
    });

    if (format === 'json') return success(res, { part: { partNumber: part.partNumber, name: part.name }, routing: rows });

    const headers = [
      { key: 'opNumber',   label: 'Op No.' },
      { key: 'operation',  label: 'Operation' },
      { key: 'workCenter', label: 'Work Center ID' },
      { key: 'wcName',     label: 'Work Center Name' },
      { key: 'department', label: 'Department' },
      { key: 'cycleTime',  label: 'Cycle Time (min)' },
      { key: 'rate',       label: 'Rate ($/hr)' },
      { key: 'opCost',     label: 'Op Cost ($)' },
      { key: 'enabled',    label: 'Enabled' },
    ];

    const csv = toCSV(rows, headers);
    const filename = `Routing_${part.partNumber}_${Date.now()}.csv`;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/export/cost-analysis/:partId
 * Returns structured JSON for frontend PDF generation
 */
const exportCostAnalysis = async (req, res, next) => {
  try {
    const lme = getCurrentPrices();

    const part = await prisma.part.findFirst({
      where: { id: req.params.partId, orgId: req.orgId },
      include: {
        bomItems:     { include: { material: true }, orderBy: { sortOrder: 'asc' } },
        routingItems: { include: { workCenter: true }, orderBy: { sortOrder: 'asc' } },
        lastEditedBy: { select: { name: true } },
      },
    });
    if (!part) return error(res, 'Part not found', 404);

    const rmCost = part.bomItems.reduce((sum, b) => {
      const price = b.material.lmeLinked && b.material.lmeMetal
        ? (lme[b.material.lmeMetal] ?? parseFloat(b.material.stdCost))
        : parseFloat(b.material.stdCost);
      return sum + parseFloat(b.quantity) * price;
    }, 0);

    const processingCost = part.routingItems
      .filter(r => r.isEnabled)
      .reduce((sum, r) => {
        const rate = parseFloat(r.rateOverride ?? r.workCenter.rate);
        return sum + (parseFloat(r.cycleTime) / 60) * rate;
      }, 0);

    const grossProductCost  = rmCost + processingCost;
    const overhead          = grossProductCost * 0.25;
    const costOfProduction  = grossProductCost + overhead;

    await prisma.auditLog.create({
      data: { orgId: req.orgId, userId: req.user.id, action: 'EXPORT', resource: 'part', resourceId: part.id },
    });

    return success(res, {
      generatedAt: new Date().toISOString(),
      org: { id: req.orgId, name: req.org?.name },
      part: {
        partNumber: part.partNumber,
        name:       part.name,
        family:     part.family,
        partType:   part.partType,
        lastEditedBy: part.lastEditedBy?.name,
        lastEditedAt: part.lastEditedAt,
      },
      lmePrices: lme,
      costs: {
        rmCost:           parseFloat(rmCost.toFixed(4)),
        processingCost:   parseFloat(processingCost.toFixed(4)),
        grossProductCost: parseFloat(grossProductCost.toFixed(4)),
        overhead:         parseFloat(overhead.toFixed(4)),
        costOfProduction: parseFloat(costOfProduction.toFixed(4)),
        breakdown: {
          laborCost:    parseFloat((processingCost * 0.40).toFixed(4)),
          consumables:  parseFloat((processingCost * 0.20).toFixed(4)),
          powerCost:    parseFloat((processingCost * 0.20).toFixed(4)),
          maintenance:  parseFloat((processingCost * 0.20).toFixed(4)),
        },
        percentages: {
          rm:         parseFloat(((rmCost / costOfProduction) * 100).toFixed(1)),
          processing: parseFloat(((processingCost / costOfProduction) * 100).toFixed(1)),
          overhead:   parseFloat(((overhead / costOfProduction) * 100).toFixed(1)),
        },
      },
      bom: part.bomItems.map(b => {
        const price = b.material.lmeLinked && b.material.lmeMetal
          ? (lme[b.material.lmeMetal] ?? parseFloat(b.material.stdCost))
          : parseFloat(b.material.stdCost);
        return {
          code:      b.material.code,
          name:      b.material.name,
          quantity:  parseFloat(b.quantity),
          unit:      b.material.unit,
          livePrice: parseFloat(price.toFixed(4)),
          lineTotal: parseFloat((parseFloat(b.quantity) * price).toFixed(4)),
          lmeLinked: b.material.lmeLinked,
        };
      }),
      routing: part.routingItems.map(r => ({
        opNumber:   r.opNumber,
        operation:  r.workCenter.operation,
        workCenter: r.workCenter.name,
        cycleTime:  parseFloat(r.cycleTime),
        rate:       parseFloat(r.rateOverride ?? r.workCenter.rate),
        opCost:     r.isEnabled ? parseFloat(((parseFloat(r.cycleTime) / 60) * parseFloat(r.rateOverride ?? r.workCenter.rate)).toFixed(4)) : 0,
        enabled:    r.isEnabled,
      })),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/export/parts?format=csv
 * Export all parts summary
 */
const exportAllParts = async (req, res, next) => {
  try {
    const { format = 'csv' } = req.query;
    const lme = getCurrentPrices();

    const parts = await prisma.part.findMany({
      where: { orgId: req.orgId, status: { not: 'ARCHIVED' } },
      include: {
        bomItems:     { include: { material: true } },
        routingItems: { include: { workCenter: true } },
        lastEditedBy: { select: { name: true } },
      },
      orderBy: { partNumber: 'asc' },
    });

    const rows = parts.map(p => {
      const rm = p.bomItems.reduce((s, b) => {
        const price = b.material.lmeLinked && b.material.lmeMetal ? (lme[b.material.lmeMetal] ?? parseFloat(b.material.stdCost)) : parseFloat(b.material.stdCost);
        return s + parseFloat(b.quantity) * price;
      }, 0);
      const proc = p.routingItems.filter(r => r.isEnabled).reduce((s, r) => s + (parseFloat(r.cycleTime) / 60) * parseFloat(r.rateOverride ?? r.workCenter.rate), 0);
      return {
        partNumber:    p.partNumber,
        name:          p.name,
        family:        p.family,
        partType:      p.partType,
        materials:     p.bomItems.length,
        operations:    p.routingItems.filter(r => r.isEnabled).length,
        rmCost:        rm.toFixed(2),
        processingCost: proc.toFixed(2),
        totalCost:     (rm + proc).toFixed(2),
        lastEditedBy:  p.lastEditedBy?.name || '—',
        lastEditedAt:  p.lastEditedAt.toISOString().split('T')[0],
      };
    });

    if (format === 'json') return success(res, rows);

    const headers = [
      { key: 'partNumber',    label: 'Part Number' },
      { key: 'name',          label: 'Name' },
      { key: 'family',        label: 'Family' },
      { key: 'partType',      label: 'Type' },
      { key: 'materials',     label: 'Materials' },
      { key: 'operations',    label: 'Operations' },
      { key: 'rmCost',        label: 'RM Cost ($)' },
      { key: 'processingCost',label: 'Processing ($)' },
      { key: 'totalCost',     label: 'Total Cost ($)' },
      { key: 'lastEditedBy',  label: 'Last Edited By' },
      { key: 'lastEditedAt',  label: 'Last Edited' },
    ];

    const csv = toCSV(rows, headers);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="Parts_${req.orgId}_${Date.now()}.csv"`);
    return res.send(csv);
  } catch (err) {
    next(err);
  }
};

module.exports = { exportBOM, exportRouting, exportCostAnalysis, exportAllParts };
