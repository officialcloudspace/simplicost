// =============================================================
// SIMPLICOST — Prisma Seed File
// Run: npx prisma db seed
// =============================================================

const { PrismaClient, UserRole, OrgPlan, OrgStatus, PartStatus, AuditAction } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding SimpliCost database...');

  // ----------------------------------------------------------
  // CLEANUP (safe for re-runs)
  // ----------------------------------------------------------
  await prisma.auditLog.deleteMany();
  await prisma.partVersion.deleteMany();
  await prisma.routingItem.deleteMany();
  await prisma.bomItem.deleteMany();
  await prisma.part.deleteMany();
  await prisma.workCenterMaster.deleteMany();
  await prisma.materialMaster.deleteMany();
  await prisma.lmePriceOverride.deleteMany();
  await prisma.orgInvite.deleteMany();
  await prisma.organizationMember.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.lmePriceSnapshot.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.user.deleteMany();

  // ----------------------------------------------------------
  // USERS
  // ----------------------------------------------------------
  const passwordHash = await bcrypt.hash('Password123!', 12);

  const arjun = await prisma.user.create({
    data: {
      email: 'arjun@simplicost.com',
      passwordHash,
      name: 'Arjun Sharma',
      avatarInitials: 'AS',
      platformRole: UserRole.SUPER_ADMIN,
      isEmailVerified: true,
      lastLoginAt: new Date(),
    },
  });

  const priya = await prisma.user.create({
    data: {
      email: 'priya@simplicost.com',
      passwordHash,
      name: 'Priya Patel',
      avatarInitials: 'PP',
      isEmailVerified: true,
    },
  });

  const ravi = await prisma.user.create({
    data: {
      email: 'ravi@steelworks.com',
      passwordHash,
      name: 'Ravi Kumar',
      avatarInitials: 'RK',
      isEmailVerified: true,
    },
  });

  const demo = await prisma.user.create({
    data: {
      email: 'demo@simplicost.com',
      passwordHash: await bcrypt.hash('Demo1234!', 12),
      name: 'Demo User',
      avatarInitials: 'DU',
      isEmailVerified: true,
    },
  });

  console.log('✅ Users created');

  // ----------------------------------------------------------
  // ORGANIZATIONS
  // ----------------------------------------------------------
  const org1 = await prisma.organization.create({
    data: {
      name: 'SimpliCost Manufacturing',
      shortName: 'SC',
      slug: 'simplicost-manufacturing',
      plan: OrgPlan.ENTERPRISE,
      status: OrgStatus.ACTIVE,
      featureFlags: {
        livePolling: true,
        presence: true,
        versionHistory: true,
        advancedAnalytics: true,
        export: true,
      },
      settings: {
        currency: 'USD',
        timezone: 'Asia/Kolkata',
      },
    },
  });

  const org2 = await prisma.organization.create({
    data: {
      name: 'Steel Works Ltd',
      shortName: 'SW',
      slug: 'steel-works-ltd',
      plan: OrgPlan.PRO,
      status: OrgStatus.ACTIVE,
      featureFlags: {
        livePolling: true,
        presence: true,
        versionHistory: true,
        advancedAnalytics: false,
        export: true,
      },
    },
  });

  console.log('✅ Organizations created');

  // ----------------------------------------------------------
  // MEMBERSHIPS
  // ----------------------------------------------------------
  await prisma.organizationMember.createMany({
    data: [
      { userId: arjun.id, orgId: org1.id, role: UserRole.OWNER },
      { userId: priya.id, orgId: org1.id, role: UserRole.MEMBER },
      { userId: demo.id,  orgId: org1.id, role: UserRole.MEMBER },
      { userId: ravi.id,  orgId: org2.id, role: UserRole.OWNER },
    ],
  });

  console.log('✅ Memberships created');

  // ----------------------------------------------------------
  // MATERIAL MASTER — Org 1
  // ----------------------------------------------------------
  const materials1 = await prisma.materialMaster.createMany({
    data: [
      { orgId: org1.id, code: 'RM-001', name: 'Copper Sheet',          category: 'Metal',     unit: 'kg',  stdCost: 8.50,  lmeLinked: true,  lmeMetal: 'copper'   },
      { orgId: org1.id, code: 'RM-002', name: 'Brass Bar',             category: 'Metal',     unit: 'kg',  stdCost: 6.80,  lmeLinked: true,  lmeMetal: 'brass'    },
      { orgId: org1.id, code: 'RM-003', name: 'Steel Grade 304',       category: 'Metal',     unit: 'kg',  stdCost: 3.20,  lmeLinked: true,  lmeMetal: 'steel'    },
      { orgId: org1.id, code: 'RM-004', name: 'Aluminum Alloy 6061',   category: 'Metal',     unit: 'kg',  stdCost: 2.45,  lmeLinked: true,  lmeMetal: 'aluminum' },
      { orgId: org1.id, code: 'RM-005', name: 'Plastic PVC',           category: 'Plastic',   unit: 'kg',  stdCost: 2.10,  lmeLinked: false  },
      { orgId: org1.id, code: 'RM-006', name: 'Rubber Gasket',         category: 'Rubber',    unit: 'pcs', stdCost: 0.35,  lmeLinked: false  },
      { orgId: org1.id, code: 'RM-007', name: 'Rubber O-Ring',         category: 'Rubber',    unit: 'pcs', stdCost: 0.25,  lmeLinked: false  },
      { orgId: org1.id, code: 'RM-008', name: 'Steel Spring',          category: 'Metal',     unit: 'kg',  stdCost: 3.20,  lmeLinked: true,  lmeMetal: 'steel'    },
      { orgId: org1.id, code: 'RM-009', name: 'Zinc Coating Material', category: 'Chemical',  unit: 'kg',  stdCost: 4.50,  lmeLinked: false  },
      { orgId: org1.id, code: 'RM-010', name: 'Solder Wire',           category: 'Metal',     unit: 'kg',  stdCost: 12.00, lmeLinked: false  },
      { orgId: org1.id, code: 'RM-011', name: 'Steel Fasteners',       category: 'Hardware',  unit: 'pcs', stdCost: 0.15,  lmeLinked: false  },
      { orgId: org1.id, code: 'RM-012', name: 'Rubber Seal',           category: 'Rubber',    unit: 'pcs', stdCost: 0.45,  lmeLinked: false  },
      { orgId: org1.id, code: 'RM-013', name: 'Paint - Epoxy',         category: 'Chemical',  unit: 'L',   stdCost: 18.50, lmeLinked: false  },
      { orgId: org1.id, code: 'RM-014', name: 'Adhesive Glue',         category: 'Chemical',  unit: 'L',   stdCost: 8.20,  lmeLinked: false  },
      { orgId: org1.id, code: 'RM-015', name: 'Packaging Box',         category: 'Packaging', unit: 'pcs', stdCost: 0.75,  lmeLinked: false  },
    ],
  });

  // Fetch created materials to get their IDs
  const mats = await prisma.materialMaster.findMany({ where: { orgId: org1.id }, orderBy: { code: 'asc' } });
  const mat = (code) => mats.find(m => m.code === code);

  // ----------------------------------------------------------
  // WORK CENTER MASTER — Org 1
  // ----------------------------------------------------------
  await prisma.workCenterMaster.createMany({
    data: [
      { orgId: org1.id, code: 'WC-CUT-01', name: 'CNC Cutting Machine 1',    operation: 'Cutting',   department: 'Cutting',   rate: 45.00 },
      { orgId: org1.id, code: 'WC-CUT-02', name: 'Laser Cutting Machine',    operation: 'Cutting',   department: 'Cutting',   rate: 55.00 },
      { orgId: org1.id, code: 'WC-MCH-01', name: 'CNC Milling Machine 1',    operation: 'Machining', department: 'Machining', rate: 65.00 },
      { orgId: org1.id, code: 'WC-MCH-02', name: 'CNC Lathe Machine 1',      operation: 'Machining', department: 'Machining', rate: 65.00 },
      { orgId: org1.id, code: 'WC-MCH-03', name: 'Drilling Machine',         operation: 'Machining', department: 'Machining', rate: 50.00 },
      { orgId: org1.id, code: 'WC-ASM-01', name: 'Manual Assembly Station 1',operation: 'Assembly',  department: 'Assembly',  rate: 38.00 },
      { orgId: org1.id, code: 'WC-ASM-02', name: 'Manual Assembly Station 2',operation: 'Assembly',  department: 'Assembly',  rate: 38.00 },
      { orgId: org1.id, code: 'WC-ASM-03', name: 'Automated Assembly Line',  operation: 'Assembly',  department: 'Assembly',  rate: 55.00 },
      { orgId: org1.id, code: 'WC-PNT-01', name: 'Spray Painting Booth 1',   operation: 'Painting',  department: 'Painting',  rate: 42.00 },
      { orgId: org1.id, code: 'WC-PNT-02', name: 'Powder Coating Line',      operation: 'Painting',  department: 'Painting',  rate: 48.00 },
      { orgId: org1.id, code: 'WC-PKG-01', name: 'Manual Packaging Station', operation: 'Packaging', department: 'Packaging', rate: 28.00 },
      { orgId: org1.id, code: 'WC-PKG-02', name: 'Automated Packaging Line', operation: 'Packaging', department: 'Packaging', rate: 35.00 },
    ],
  });

  const wcs = await prisma.workCenterMaster.findMany({ where: { orgId: org1.id }, orderBy: { code: 'asc' } });
  const wc = (code) => wcs.find(w => w.code === code);

  console.log('✅ Material & Work Center masters created');

  // ----------------------------------------------------------
  // LME PRICE SNAPSHOT (initial)
  // ----------------------------------------------------------
  await prisma.lmePriceSnapshot.create({
    data: { copper: 8.45, brass: 6.75, steel: 3.18, aluminum: 2.45, source: 'seed' },
  });

  // ----------------------------------------------------------
  // PARTS + BOM + ROUTING — Org 1
  // ----------------------------------------------------------

  // PART 1 — Brass Valve 1/2"
  const part1 = await prisma.part.create({
    data: {
      orgId: org1.id,
      partNumber: 'PN-001',
      name: 'Brass Valve 1/2"',
      family: 'Valves',
      partType: 'Brass Fitting',
      status: PartStatus.ACTIVE,
      lastEditedById: arjun.id,
      lastEditedAt: new Date(Date.now() - 2 * 3600000),
      cachedRmCost: 16.54,
      cachedProcessingCost: 14.54,
      cachedTotalCost: 38.85,
    },
  });

  await prisma.bomItem.createMany({
    data: [
      { partId: part1.id, materialId: mat('RM-001').id, quantity: 1.8, costAtEntry: 8.50, sortOrder: 1 },
      { partId: part1.id, materialId: mat('RM-006').id, quantity: 2,   costAtEntry: 0.35, sortOrder: 2 },
      { partId: part1.id, materialId: mat('RM-008').id, quantity: 0.2, costAtEntry: 3.20, sortOrder: 3 },
    ],
  });

  await prisma.routingItem.createMany({
    data: [
      { partId: part1.id, workCenterId: wc('WC-CUT-01').id, opNumber: 'OP-010', cycleTime: 3.0,  isEnabled: true,  sortOrder: 1 },
      { partId: part1.id, workCenterId: wc('WC-MCH-02').id, opNumber: 'OP-020', cycleTime: 12.0, isEnabled: true,  sortOrder: 2 },
      { partId: part1.id, workCenterId: wc('WC-ASM-01').id, opNumber: 'OP-030', cycleTime: 8.5,  isEnabled: true,  sortOrder: 3 },
      { partId: part1.id, workCenterId: wc('WC-PNT-01').id, opNumber: 'OP-040', cycleTime: 0,    isEnabled: false, sortOrder: 4 },
      { partId: part1.id, workCenterId: wc('WC-PKG-01').id, opNumber: 'OP-050', cycleTime: 2.0,  isEnabled: true,  sortOrder: 5 },
    ],
  });

  // PART 2 — Steel Coupling 3/4"
  const part2 = await prisma.part.create({
    data: {
      orgId: org1.id,
      partNumber: 'PN-002',
      name: 'Steel Coupling 3/4"',
      family: 'Couplings',
      partType: 'Steel Component',
      status: PartStatus.ACTIVE,
      lastEditedById: priya.id,
      lastEditedAt: new Date(Date.now() - 5 * 3600000),
      cachedRmCost: 8.45,
      cachedProcessingCost: 12.37,
      cachedTotalCost: 26.03,
    },
  });

  await prisma.bomItem.createMany({
    data: [
      { partId: part2.id, materialId: mat('RM-003').id, quantity: 2.5, costAtEntry: 3.20, sortOrder: 1 },
      { partId: part2.id, materialId: mat('RM-009').id, quantity: 0.1, costAtEntry: 4.50, sortOrder: 2 },
    ],
  });

  await prisma.routingItem.createMany({
    data: [
      { partId: part2.id, workCenterId: wc('WC-CUT-01').id, opNumber: 'OP-010', cycleTime: 2.5,  isEnabled: true,  sortOrder: 1 },
      { partId: part2.id, workCenterId: wc('WC-MCH-02').id, opNumber: 'OP-020', cycleTime: 15.0, isEnabled: true,  sortOrder: 2 },
      { partId: part2.id, workCenterId: wc('WC-ASM-01').id, opNumber: 'OP-030', cycleTime: 0,    isEnabled: false, sortOrder: 3 },
      { partId: part2.id, workCenterId: wc('WC-PNT-01').id, opNumber: 'OP-040', cycleTime: 5.0,  isEnabled: true,  sortOrder: 4 },
      { partId: part2.id, workCenterId: wc('WC-PKG-01').id, opNumber: 'OP-050', cycleTime: 1.5,  isEnabled: true,  sortOrder: 5 },
    ],
  });

  // PART 3 — Copper Elbow 1"
  const part3 = await prisma.part.create({
    data: {
      orgId: org1.id,
      partNumber: 'PN-003',
      name: 'Copper Elbow 1"',
      family: 'Elbows',
      partType: 'Copper Fitting',
      status: PartStatus.ACTIVE,
      lastEditedById: arjun.id,
      lastEditedAt: new Date(Date.now() - 24 * 3600000),
      cachedRmCost: 10.80,
      cachedProcessingCost: 12.03,
      cachedTotalCost: 28.54,
    },
  });

  await prisma.bomItem.createMany({
    data: [
      { partId: part3.id, materialId: mat('RM-001').id, quantity: 1.2,  costAtEntry: 8.50,  sortOrder: 1 },
      { partId: part3.id, materialId: mat('RM-010').id, quantity: 0.05, costAtEntry: 12.00, sortOrder: 2 },
    ],
  });

  await prisma.routingItem.createMany({
    data: [
      { partId: part3.id, workCenterId: wc('WC-CUT-01').id, opNumber: 'OP-010', cycleTime: 4.0,  isEnabled: true,  sortOrder: 1 },
      { partId: part3.id, workCenterId: wc('WC-MCH-02').id, opNumber: 'OP-020', cycleTime: 10.0, isEnabled: true,  sortOrder: 2 },
      { partId: part3.id, workCenterId: wc('WC-ASM-01').id, opNumber: 'OP-030', cycleTime: 6.0,  isEnabled: true,  sortOrder: 3 },
      { partId: part3.id, workCenterId: wc('WC-PNT-01').id, opNumber: 'OP-040', cycleTime: 0,    isEnabled: false, sortOrder: 4 },
      { partId: part3.id, workCenterId: wc('WC-PKG-01').id, opNumber: 'OP-050', cycleTime: 1.8,  isEnabled: true,  sortOrder: 5 },
    ],
  });

  // PART 4 — Plastic Adapter
  const part4 = await prisma.part.create({
    data: {
      orgId: org1.id,
      partNumber: 'PN-004',
      name: 'Plastic Adapter 1/2"',
      family: 'Adapters',
      partType: 'Plastic Component',
      status: PartStatus.ACTIVE,
      lastEditedById: priya.id,
      lastEditedAt: new Date(Date.now() - 48 * 3600000),
      cachedRmCost: 1.93,
      cachedProcessingCost: 10.08,
      cachedTotalCost: 15.01,
    },
  });

  await prisma.bomItem.createMany({
    data: [
      { partId: part4.id, materialId: mat('RM-005').id, quantity: 0.8, costAtEntry: 2.10, sortOrder: 1 },
      { partId: part4.id, materialId: mat('RM-007').id, quantity: 1,   costAtEntry: 0.25, sortOrder: 2 },
    ],
  });

  await prisma.routingItem.createMany({
    data: [
      { partId: part4.id, workCenterId: wc('WC-CUT-01').id, opNumber: 'OP-010', cycleTime: 1.5, isEnabled: true, sortOrder: 1 },
      { partId: part4.id, workCenterId: wc('WC-MCH-02').id, opNumber: 'OP-020', cycleTime: 5.0, isEnabled: true, sortOrder: 2 },
      { partId: part4.id, workCenterId: wc('WC-ASM-01').id, opNumber: 'OP-030', cycleTime: 3.5, isEnabled: true, sortOrder: 3 },
      { partId: part4.id, workCenterId: wc('WC-PNT-01').id, opNumber: 'OP-040', cycleTime: 3.0, isEnabled: true, sortOrder: 4 },
      { partId: part4.id, workCenterId: wc('WC-PKG-01').id, opNumber: 'OP-050', cycleTime: 1.2, isEnabled: true, sortOrder: 5 },
    ],
  });

  // PART 5 — Aluminum Housing
  const part5 = await prisma.part.create({
    data: {
      orgId: org1.id,
      partNumber: 'PN-005',
      name: 'Aluminum Housing Assembly',
      family: 'Housing',
      partType: 'Aluminum Component',
      status: PartStatus.ACTIVE,
      lastEditedById: arjun.id,
      lastEditedAt: new Date(Date.now() - 72 * 3600000),
      cachedRmCost: 9.49,
      cachedProcessingCost: 27.62,
      cachedTotalCost: 46.39,
    },
  });

  await prisma.bomItem.createMany({
    data: [
      { partId: part5.id, materialId: mat('RM-004').id, quantity: 3.2, costAtEntry: 2.45, sortOrder: 1 },
      { partId: part5.id, materialId: mat('RM-011').id, quantity: 8,   costAtEntry: 0.15, sortOrder: 2 },
      { partId: part5.id, materialId: mat('RM-012').id, quantity: 1,   costAtEntry: 0.45, sortOrder: 3 },
    ],
  });

  await prisma.routingItem.createMany({
    data: [
      { partId: part5.id, workCenterId: wc('WC-CUT-01').id, opNumber: 'OP-010', cycleTime: 5.5,  isEnabled: true, sortOrder: 1 },
      { partId: part5.id, workCenterId: wc('WC-MCH-02').id, opNumber: 'OP-020', cycleTime: 20.0, isEnabled: true, sortOrder: 2 },
      { partId: part5.id, workCenterId: wc('WC-ASM-01').id, opNumber: 'OP-030', cycleTime: 12.0, isEnabled: true, sortOrder: 3 },
      { partId: part5.id, workCenterId: wc('WC-PNT-01').id, opNumber: 'OP-040', cycleTime: 8.0,  isEnabled: true, sortOrder: 4 },
      { partId: part5.id, workCenterId: wc('WC-PKG-01').id, opNumber: 'OP-050', cycleTime: 3.5,  isEnabled: true, sortOrder: 5 },
    ],
  });

  console.log('✅ Parts, BOM, and Routing created');

  // ----------------------------------------------------------
  // VERSION HISTORY — PN-001
  // ----------------------------------------------------------
  await prisma.partVersion.createMany({
    data: [
      {
        partId: part1.id,
        orgId: org1.id,
        savedBy: arjun.id,
        tag: 'v1.0',
        note: 'Initial baseline',
        bomSnapshot: JSON.stringify([{ material: 'Copper Sheet', qty: 1.8, cost: 8.50 }]),
        routingSnapshot: JSON.stringify([{ op: 'Cutting', time: 3.0, rate: 45 }]),
        rmCost: 12.80,
        processingCost: 19.50,
        totalCost: 40.29,
        createdAt: new Date(Date.now() - 7 * 86400000),
      },
      {
        partId: part1.id,
        orgId: org1.id,
        savedBy: priya.id,
        tag: 'v2.0',
        note: 'Updated brass pricing after LME spike',
        bomSnapshot: JSON.stringify([{ material: 'Copper Sheet', qty: 1.8, cost: 8.80 }]),
        routingSnapshot: JSON.stringify([{ op: 'Cutting', time: 3.0, rate: 45 }]),
        rmCost: 14.21,
        processingCost: 22.18,
        totalCost: 45.90,
        createdAt: new Date(Date.now() - 86400000),
      },
      {
        partId: part1.id,
        orgId: org1.id,
        savedBy: arjun.id,
        tag: 'v3.0',
        note: 'Optimized routing after new laser cutter',
        bomSnapshot: JSON.stringify([{ material: 'Copper Sheet', qty: 1.8, cost: 8.50 }]),
        routingSnapshot: JSON.stringify([{ op: 'Cutting', time: 2.5, rate: 55 }]),
        rmCost: 16.54,
        processingCost: 22.18,
        totalCost: 49.79,
        createdAt: new Date(Date.now() - 3600000),
      },
    ],
  });

  console.log('✅ Version history created');

  // ----------------------------------------------------------
  // AUDIT LOGS (sample)
  // ----------------------------------------------------------
  await prisma.auditLog.createMany({
    data: [
      { orgId: org1.id, userId: arjun.id, action: AuditAction.LOGIN,  resource: 'user',    resourceId: arjun.id,  ipAddress: '127.0.0.1' },
      { orgId: org1.id, userId: arjun.id, action: AuditAction.CREATE, resource: 'part',    resourceId: part1.id  },
      { orgId: org1.id, userId: priya.id, action: AuditAction.UPDATE, resource: 'bom',     resourceId: part2.id  },
      { orgId: org1.id, userId: arjun.id, action: AuditAction.CREATE, resource: 'version', resourceId: part1.id  },
    ],
  });

  // ----------------------------------------------------------
  // MATERIAL MASTER — Org 2
  // ----------------------------------------------------------
  const steelMat = await prisma.materialMaster.create({
    data: { orgId: org2.id, code: 'RM-001', name: 'Steel Grade 304', category: 'Metal', unit: 'kg', stdCost: 3.20, lmeLinked: true, lmeMetal: 'steel' },
  });

  const wcOrg2 = await prisma.workCenterMaster.create({
    data: { orgId: org2.id, code: 'WC-CUT-01', name: 'CNC Cutting Machine 1', operation: 'Cutting', department: 'Cutting', rate: 45.00 },
  });

  const wc2Org2 = await prisma.workCenterMaster.create({
    data: { orgId: org2.id, code: 'WC-MCH-01', name: 'CNC Milling Machine 1', operation: 'Machining', department: 'Machining', rate: 65.00 },
  });

  const part6 = await prisma.part.create({
    data: {
      orgId: org2.id,
      partNumber: 'PN-001',
      name: 'Steel Pipe 2"',
      family: 'Pipes',
      partType: 'Steel Component',
      status: PartStatus.ACTIVE,
      lastEditedById: ravi.id,
      lastEditedAt: new Date(Date.now() - 3600000),
      cachedRmCost: 12.80,
      cachedProcessingCost: 19.38,
      cachedTotalCost: 40.23,
    },
  });

  await prisma.bomItem.create({ data: { partId: part6.id, materialId: steelMat.id, quantity: 4.0, costAtEntry: 3.20, sortOrder: 1 } });
  await prisma.routingItem.createMany({
    data: [
      { partId: part6.id, workCenterId: wcOrg2.id,  opNumber: 'OP-010', cycleTime: 5.0,  isEnabled: true, sortOrder: 1 },
      { partId: part6.id, workCenterId: wc2Org2.id, opNumber: 'OP-020', cycleTime: 18.0, isEnabled: true, sortOrder: 2 },
    ],
  });

  console.log('✅ Org 2 data created');

  console.log('');
  console.log('🎉 Seed complete!');
  console.log('');
  console.log('Demo accounts:');
  console.log('  arjun@simplicost.com  / Password123!  (Super Admin + Org Owner)');
  console.log('  priya@simplicost.com  / Password123!  (Org Member)');
  console.log('  ravi@steelworks.com  / Password123!  (Steel Works Owner)');
  console.log('  demo@simplicost.com   / Demo1234!     (Demo Member)');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
