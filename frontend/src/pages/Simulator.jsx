import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { partsApi, bomApi, routingApi, versionsApi, exportApi, downloadBlob } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWebSocket } from '../hooks/useWebSocket';
import { Card, PageHeader, Button, Badge, Modal, Input, Select, TabBar, Table, Td, EmptyState, Skeleton, Spinner } from '../components/ui';

const TABS = [
  { id: 'selection', label: 'Part Selection', icon: null },
  { id: 'bom',       label: 'Bill of Materials', icon: null },
  { id: 'routing',   label: 'Routing & Ops', icon: null },
  { id: 'results',   label: 'Cost Analysis', icon: null },
];

export default function Simulator() {
  const { currentOrg, user } = useAuth();
  const { lme, setPartCount } = useOutletContext();

  const [tab,     setTab]     = useState('selection');
  const [parts,   setParts]   = useState([]);
  const [part,    setPart]    = useState(null);   // selected part (full)
  const [bom,     setBom]     = useState([]);
  const [routing, setRouting] = useState([]);
  const [costs,   setCosts]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [presence, setPresence] = useState([]);
  const [search,  setSearch]  = useState('');
  const [saving,  setSaving]  = useState(false);

  // Modals
  const [addBOMOpen,     setAddBOMOpen]     = useState(false);
  const [addRoutingOpen, setAddRoutingOpen] = useState(false);
  const [addPartOpen,    setAddPartOpen]    = useState(false);
  const [saveVersionOpen, setSaveVersionOpen] = useState(false);

  const [materials,   setMaterials]   = useState([]);
  const [workCenters, setWorkCenters] = useState([]);

  // Real-time
  const handlePresenceUpdate = useCallback((msg) => {
    if (msg.partId === part?.id) setPresence(msg.viewers);
  }, [part?.id]);

  const handlePartUpdated = useCallback((msg) => {
    if (msg.partId === part?.id && msg.updatedBy.userId !== user.id) {
      toast(`${msg.updatedBy.name} made changes`, { icon: '✏️' });
      loadPartData(part.id);
    }
  }, [part?.id, user.id]);

  const { connected, joinPart, leavePart, notifyPartUpdated } = useWebSocket({
    orgId: currentOrg?.id,
    onPresenceUpdate: handlePresenceUpdate,
    onPartUpdated:    handlePartUpdated,
  });

  // Load parts list
  const loadParts = useCallback(async () => {
    if (!currentOrg) return;
    try {
      setLoading(true);
      const { data } = await partsApi.list({ search, limit: 50 });
      setParts(data.data);
      setPartCount(data.pagination.total);
    } catch { toast.error('Failed to load parts'); }
    finally { setLoading(false); }
  }, [currentOrg, search]);

  useEffect(() => { loadParts(); }, [loadParts]);

  // Load selected part data
  const loadPartData = async (partId) => {
    try {
      const [p, b, r] = await Promise.all([
        partsApi.get(partId),
        bomApi.get(partId),
        routingApi.get(partId),
      ]);
      setPart(p.data.data);
      setBom(b.data.data);
      setRouting(r.data.data);
    } catch { toast.error('Failed to load part data'); }
  };

  const selectPart = async (p) => {
    if (part?.id) leavePart(part.id);
    await loadPartData(p.id);
    setTab('bom');
    joinPart(p.id);
    toast.info(`${p.partNumber} — ${p.name} loaded`);
  };

  // Recalculate costs
  const recalculate = useCallback(async () => {
    if (!part) return;
    try {
      const { data } = await partsApi.recalculate(part.id, lme);
      setCosts(data.data);
    } catch { toast.error('Recalculation failed'); }
  }, [part, lme]);

  useEffect(() => {
    if (tab === 'results' && part) recalculate();
  }, [tab, part, lme]);

  // BOM operations
  const updateBOMQty = async (itemId, quantity) => {
    try {
      await bomApi.updateItem(part.id, itemId, Number(quantity));
      const { data } = await bomApi.get(part.id);
      setBom(data.data);
      notifyPartUpdated(part.id, { field: 'bom', action: 'update' });
    } catch {}
  };

  const removeBOMItem = async (itemId) => {
    try {
      await bomApi.removeItem(part.id, itemId);
      setBom(prev => prev.filter(b => b.id !== itemId));
      notifyPartUpdated(part.id, { field: 'bom', action: 'remove' });
      toast.success('Material removed');
    } catch {}
  };

  // Routing operations
  const toggleRouting = async (item) => {
    try {
      await routingApi.updateItem(part.id, item.id, { isEnabled: !item.isEnabled });
      setRouting(prev => prev.map(r => r.id === item.id ? { ...r, isEnabled: !r.isEnabled } : r));
      notifyPartUpdated(part.id, { field: 'routing', action: 'toggle' });
    } catch {}
  };

  const updateRoutingField = async (item, field, value) => {
    try {
      await routingApi.updateItem(part.id, item.id, { [field]: Number(value) });
      setRouting(prev => prev.map(r => r.id === item.id ? { ...r, [field]: Number(value) } : r));
    } catch {}
  };

  const removeRoutingItem = async (itemId) => {
    try {
      await routingApi.removeItem(part.id, itemId);
      setRouting(prev => prev.filter(r => r.id !== itemId));
      toast.success('Operation removed');
    } catch {}
  };

  // Export
  const doExport = async (type) => {
    if (!part) return toast.error('Select a part first');
    try {
      if (type === 'bom') {
        const r = await exportApi.bom(part.id, 'csv');
        downloadBlob(r, `BOM_${part.partNumber}.csv`);
      } else if (type === 'routing') {
        const r = await exportApi.routing(part.id, 'csv');
        downloadBlob(r, `Routing_${part.partNumber}.csv`);
      } else if (type === 'pdf') {
        const { data } = await exportApi.costAnalysis(part.id);
        const win = window.open('', '_blank');
        const d = data.data;
        win.document.write(`<html><head><title>Cost Analysis — ${d.part.partNumber}</title><style>body{font-family:sans-serif;padding:2rem;color:#0d1526}h1{color:#2563eb}table{width:100%;border-collapse:collapse;margin-top:1rem}th,td{padding:.6rem;border:1px solid #e4eaf5;text-align:left}th{background:#f8faff;font-weight:700}</style></head><body><h1>SIMPLICOST Cost Analysis</h1><p><strong>Part:</strong> ${d.part.partNumber} — ${d.part.name}</p><p><strong>Org:</strong> ${d.org.name}</p><p><strong>Generated:</strong> ${new Date().toLocaleString()}</p><h2>Summary</h2><table><tr><th>Item</th><th>Amount</th></tr><tr><td>Raw Material</td><td>$${d.costs.rmCost}</td></tr><tr><td>Processing</td><td>$${d.costs.processingCost}</td></tr><tr><td>Gross Product Cost</td><td>$${d.costs.grossProductCost}</td></tr><tr><td>Cost of Production</td><td>$${d.costs.costOfProduction}</td></tr></table><script>window.print();</script></body></html>`);
        toast.success('PDF opened in new tab');
      }
    } catch { toast.error('Export failed'); }
  };

  const livePrice = (b) => {
    if (b.material?.lmeLinked && b.material?.lmeMetal) return lme[b.material.lmeMetal] ?? parseFloat(b.material.stdCost);
    return parseFloat(b.material?.stdCost || 0);
  };

  const rmTotal   = bom.reduce((s, b)   => s + parseFloat(b.quantity) * livePrice(b), 0);
  const procTotal = routing.filter(r => r.isEnabled).reduce((s, r) => s + (parseFloat(r.cycleTime) / 60) * parseFloat(r.rateOverride ?? r.workCenter.rate), 0);

  return (
    <div className="page-enter">
      <PageHeader
        title="Cost Simulator"
        subtitle="Build and analyze part costs with live LME pricing"
        actions={
          part && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {/* Presence */}
              {presence.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.75rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 10, fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  <div style={{ display: 'flex' }}>
                    {presence.slice(0, 3).map((p, i) => (
                      <div key={p.userId} style={{ width: 22, height: 22, borderRadius: 6, background: `hsl(${i*120},60%,45%)`, border: '2px solid var(--surface)', marginLeft: i > 0 ? -6 : 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.58rem', fontWeight: 800, color: '#fff' }}>
                        {p.avatarInitials}
                      </div>
                    ))}
                  </div>
                  {presence.length} editing
                </div>
              )}
              <Button variant="secondary" size="sm" onClick={() => setSaveVersionOpen(true)}>💾 Save Version</Button>
              <div style={{ position: 'relative' }}>
                <Button variant="secondary" size="sm" onClick={() => document.getElementById('expMenu').classList.toggle('open')}>↓ Export</Button>
                <div id="expMenu" style={{ position: 'absolute', right: 0, top: '110%', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)', minWidth: 180, zIndex: 100, overflow: 'hidden', display: 'none' }}>
                  {[['Cost Analysis → PDF', 'pdf'], ['BOM → CSV', 'bom'], ['Routing → CSV', 'routing']].map(([label, type]) => (
                    <button key={type} style={{ display: 'flex', width: '100%', padding: '0.75rem 1rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                      onClick={() => { doExport(type); document.getElementById('expMenu').classList.remove('open'); }}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        }
      />

      <TabBar tabs={TABS} active={tab} onChange={setTab} />

      <Card style={{ minHeight: 500 }}>
        {/* PART SELECTION */}
        {tab === 'selection' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
              <input
                style={{ padding: '0.6rem 0.875rem', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, fontSize: '0.875rem', width: 280, outline: 'none' }}
                placeholder="Search parts…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <Button onClick={() => setAddPartOpen(true)}>+ New Part</Button>
            </div>
            {loading ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} height={160} />)}
              </div>
            ) : parts.length === 0 ? (
              <EmptyState icon={<span style={{ fontSize: 28 }}>📦</span>} title="No parts found" desc="Create your first part to begin cost simulation" action={<Button onClick={() => setAddPartOpen(true)}>Create Part</Button>} />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                {parts.map(p => (
                  <div key={p.id} onClick={() => selectPart(p)}
                    style={{ background: part?.id === p.id ? 'linear-gradient(145deg, #eff6ff, #dbeafe)' : 'var(--surface)', border: `${part?.id === p.id ? 2 : 1}px solid ${part?.id === p.id ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 'var(--radius-lg)', padding: '1.25rem', cursor: 'pointer', transition: 'all var(--transition)', position: 'relative' }}
                    onMouseOver={e => { if (part?.id !== p.id) e.currentTarget.style.boxShadow = 'var(--shadow)'; }}
                    onMouseOut={e  => { e.currentTarget.style.boxShadow = ''; }}
                  >
                    {part?.id === p.id && (
                      <div style={{ position: 'absolute', top: '0.875rem', right: '0.875rem', width: 22, height: 22, borderRadius: '50%', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                      </div>
                    )}
                    <div style={{ fontFamily: 'DM Mono, monospace', fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent)', marginBottom: '0.3rem' }}>{p.partNumber}</div>
                    <div style={{ fontWeight: 600, marginBottom: '0.75rem' }}>{p.name}</div>
                    <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.75rem' }}>
                      <Badge color="blue">{p.partType}</Badge>
                      <Badge color="green">{p.family}</Badge>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                      {p._count?.bomItems} materials · {p._count?.routingItems} ops
                    </div>
                    {p.lastEditedBy && (
                      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        <div style={{ width: 20, height: 20, borderRadius: 5, background: 'linear-gradient(135deg,var(--accent),var(--purple))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.58rem', fontWeight: 800, color: '#fff' }}>
                          {p.lastEditedBy.avatarInitials}
                        </div>
                        {p.lastEditedBy.name}
                        <span style={{ marginLeft: 'auto' }}>{timeAgo(p.lastEditedAt)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* BOM */}
        {tab === 'bom' && (
          <div>
            {!part ? <EmptyState icon={<span>📦</span>} title="No part selected" desc="Go to Part Selection first" action={<Button onClick={() => setTab('selection')}>Select a Part</Button>} /> : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>Bill of Materials</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{part.partNumber} — {part.name}</div>
                  </div>
                  <Button onClick={() => { setAddBOMOpen(true); bomApi.getMaterials().then(r => setMaterials(r.data.data)); }}>+ Add Material</Button>
                </div>
                {bom.length === 0 ? (
                  <EmptyState icon={<span>🗂️</span>} title="No materials" desc="Add materials from the master list" />
                ) : (
                  <Table headers={[{ label: 'ID' }, { label: 'Material' }, { label: 'Category' }, { label: 'Qty' }, { label: 'Unit' }, { label: 'Std Cost' }, { label: 'Live Price' }, { label: 'Total', align: 'right' }, { label: 'LME' }, { label: '' }]}>
                    {bom.map(b => {
                      const lp = livePrice(b);
                      const lt = parseFloat(b.quantity) * lp;
                      return (
                        <tr key={b.id} style={{ transition: 'all var(--transition)' }}>
                          <Td><span style={{ fontFamily: 'DM Mono', fontWeight: 700, color: 'var(--accent)', fontSize: '0.82rem' }}>{b.material.code}</span></Td>
                          <Td><span style={{ fontWeight: 600 }}>{b.material.name}</span></Td>
                          <Td><Badge color="purple">{b.material.category}</Badge></Td>
                          <Td><input type="number" step="0.01" defaultValue={b.quantity} style={{ width: 80, padding: '0.4rem', border: '1px solid var(--border)', borderRadius: 6, fontFamily: 'DM Mono', textAlign: 'right' }} onBlur={e => updateBOMQty(b.id, e.target.value)} /></Td>
                          <Td>{b.material.unit}</Td>
                          <Td><span style={{ fontFamily: 'DM Mono', color: 'var(--text-secondary)' }}>${parseFloat(b.material.stdCost).toFixed(2)}</span></Td>
                          <Td><span style={{ fontFamily: 'DM Mono', fontWeight: 700, color: b.material.lmeLinked ? 'var(--green)' : 'var(--text-secondary)' }}>${lp.toFixed(2)}</span></Td>
                          <Td align="right"><span style={{ fontFamily: 'DM Mono', fontWeight: 800, color: 'var(--accent)', fontSize: '1rem' }}>${lt.toFixed(2)}</span></Td>
                          <Td>{b.material.lmeLinked ? <Badge color="green">● LIVE</Badge> : <Badge color="gray">Fixed</Badge>}</Td>
                          <Td><Button variant="danger" size="sm" onClick={() => removeBOMItem(b.id)}>Remove</Button></Td>
                        </tr>
                      );
                    })}
                  </Table>
                )}
                {bom.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem 1.5rem', background: 'linear-gradient(135deg,var(--accent-light),#bfdbfe)', border: '1px solid rgba(37,99,235,0.2)', borderRadius: 'var(--radius)', marginTop: '1.25rem' }}>
                    <div><div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Materials</div><div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent)' }}>{bom.length}</div></div>
                    <div style={{ textAlign: 'right' }}><div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total RM Cost</div><div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--green)' }}>${rmTotal.toFixed(2)}</div></div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ROUTING */}
        {tab === 'routing' && (
          <div>
            {!part ? <EmptyState icon={<span>⚙️</span>} title="No part selected" action={<Button onClick={() => setTab('selection')}>Select a Part</Button>} /> : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>Routing & Operations</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{part.partNumber} — {part.name}</div>
                  </div>
                  <Button onClick={() => { setAddRoutingOpen(true); routingApi.getWorkCenters().then(r => setWorkCenters(r.data.data)); }}>+ Add Operation</Button>
                </div>
                {routing.length === 0 ? <EmptyState icon={<span>⚙️</span>} title="No operations" /> : (
                  <Table headers={[{ label: 'Enabled' }, { label: 'Op No.' }, { label: 'Operation' }, { label: 'Work Center' }, { label: 'Dept' }, { label: 'Cycle (min)', align: 'right' }, { label: 'Rate ($/hr)', align: 'right' }, { label: 'Cost', align: 'right' }, { label: '' }]}>
                    {routing.map(r => {
                      const rate = parseFloat(r.rateOverride ?? r.workCenter.rate);
                      const cost = r.isEnabled ? (parseFloat(r.cycleTime) / 60 * rate) : 0;
                      return (
                        <tr key={r.id} style={{ opacity: r.isEnabled ? 1 : 0.5 }}>
                          <Td><input type="checkbox" checked={r.isEnabled} onChange={() => toggleRouting(r)} style={{ width: 17, height: 17, accentColor: 'var(--accent)', cursor: 'pointer' }} /></Td>
                          <Td><span style={{ fontFamily: 'DM Mono', fontWeight: 700, color: 'var(--accent)', fontSize: '0.82rem' }}>{r.opNumber}</span></Td>
                          <Td><span style={{ fontWeight: 600 }}>{r.workCenter.operation}</span></Td>
                          <Td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{r.workCenter.code}</Td>
                          <Td><Badge color="cyan">{r.workCenter.department}</Badge></Td>
                          <Td align="right"><input type="number" step="0.5" defaultValue={r.cycleTime} disabled={!r.isEnabled} style={{ width: 80, padding: '0.4rem', border: '1px solid var(--border)', borderRadius: 6, textAlign: 'right', fontFamily: 'DM Mono' }} onBlur={e => updateRoutingField(r, 'cycleTime', e.target.value)} /></Td>
                          <Td align="right"><span style={{ fontFamily: 'DM Mono' }}>${rate.toFixed(2)}</span></Td>
                          <Td align="right"><span style={{ fontFamily: 'DM Mono', fontWeight: 800, color: r.isEnabled ? 'var(--accent)' : 'var(--text-muted)', fontSize: '1rem' }}>{r.isEnabled ? `$${cost.toFixed(2)}` : '—'}</span></Td>
                          <Td><Button variant="danger" size="sm" onClick={() => removeRoutingItem(r.id)}>Remove</Button></Td>
                        </tr>
                      );
                    })}
                  </Table>
                )}
                {routing.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem 1.5rem', background: 'linear-gradient(135deg,var(--accent-light),#bfdbfe)', border: '1px solid rgba(37,99,235,0.2)', borderRadius: 'var(--radius)', marginTop: '1.25rem' }}>
                    <div><div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Time</div><div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent)' }}>{routing.filter(r => r.isEnabled).reduce((s, r) => s + parseFloat(r.cycleTime), 0).toFixed(1)} min</div></div>
                    <div style={{ textAlign: 'right' }}><div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Processing</div><div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--green)' }}>${procTotal.toFixed(2)}</div></div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* RESULTS */}
        {tab === 'results' && (
          <div>
            {!part ? <EmptyState icon={<span>📊</span>} title="No part selected" action={<Button onClick={() => setTab('selection')}>Select a Part</Button>} /> :
             !costs ? <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}><Spinner /></div> : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <div><div style={{ fontWeight: 700, fontSize: '1.1rem' }}>Cost Analysis</div><div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{part.partNumber} — {part.name}</div></div>
                  <Badge color="green">✓ Calculated</Badge>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                  {[
                    ['Raw Material Cost',   costs.rmCost,         'linear-gradient(135deg,#2563eb,#3b82f6)'],
                    ['Processing Cost',     costs.processingCost, 'linear-gradient(135deg,#7c3aed,#a78bfa)'],
                    ['Gross Product Cost',  costs.breakdown.costOfProduction ? (parseFloat(costs.rmCost)+parseFloat(costs.processingCost)).toFixed(2) : costs.rmCost, 'linear-gradient(135deg,#0891b2,#06b6d4)'],
                    ['Cost of Production',  costs.breakdown.costOfProduction, 'linear-gradient(135deg,#059669,#34d399)'],
                  ].map(([label, value, bg]) => (
                    <div key={label} style={{ background: bg, borderRadius: 'var(--radius-lg)', padding: '1.5rem', color: '#fff', position: 'relative', overflow: 'hidden' }}>
                      <div style={{ position: 'absolute', top: -20, right: -20, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }} />
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, opacity: 0.85, marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
                      <div style={{ fontSize: '1.9rem', fontWeight: 800, fontFamily: 'DM Mono', letterSpacing: '-0.03em' }}>${value}</div>
                    </div>
                  ))}
                </div>
                <Card>
                  <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Detailed Cost Structure</div>
                  {[
                    ['Raw Material Consumption', costs.rmCost,          'var(--accent)',  '60%', '#2563eb'],
                    ['Labour Bills',             costs.breakdown.laborCost,   'var(--purple)', '10%', '#7c3aed'],
                    ['Process Consumables',      costs.breakdown.consumables, 'var(--cyan)',   '5%',  '#0891b2'],
                    ['Power Bill',               costs.breakdown.powerCost,   'var(--amber)',  '5%',  '#d97706'],
                    ['Repair & Maintenance',      costs.breakdown.maintenance, 'var(--red)',    '5%',  '#dc2626'],
                    ['Overheads (Gross Margin)',  costs.breakdown.grossMargin ?? ((parseFloat(costs.rmCost)+parseFloat(costs.processingCost))*0.25).toFixed(4), 'var(--green)', '15%', '#059669'],
                  ].map(([label, value, color, target, hex]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 }}>
                        <div style={{ width: 4, height: 40, borderRadius: 4, background: hex, flexShrink: 0 }} />
                        <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{label}</span>
                        <span style={{ padding: '0.2rem 0.6rem', borderRadius: 6, fontSize: '0.7rem', fontWeight: 800, background: `${hex}22`, color: hex }}>Target: {target}</span>
                      </div>
                      <div style={{ fontFamily: 'DM Mono', fontWeight: 800, fontSize: '1.25rem' }}>${parseFloat(value).toFixed(2)}</div>
                    </div>
                  ))}
                </Card>
              </>
            )}
          </div>
        )}
      </Card>

      {/* Add Part Modal */}
      <AddPartModal open={addPartOpen} onClose={() => setAddPartOpen(false)} onCreated={async (p) => { await loadParts(); selectPart(p); setAddPartOpen(false); }} />

      {/* Add BOM Modal */}
      <AddBOMModal open={addBOMOpen} materials={materials} onClose={() => setAddBOMOpen(false)}
        onAdd={async (items) => {
          await bomApi.addItems(part.id, items);
          const { data } = await bomApi.get(part.id);
          setBom(data.data);
          notifyPartUpdated(part.id, { field: 'bom', action: 'add' });
          setAddBOMOpen(false);
          toast.success('Materials added');
        }}
      />

      {/* Add Routing Modal */}
      <AddRoutingModal open={addRoutingOpen} workCenters={workCenters} onClose={() => setAddRoutingOpen(false)}
        onAdd={async (data) => {
          await routingApi.addItem(part.id, data);
          const { data: r } = await routingApi.get(part.id);
          setRouting(r.data);
          setAddRoutingOpen(false);
          toast.success('Operation added');
        }}
      />

      {/* Save Version Modal */}
      <SaveVersionModal open={saveVersionOpen} onClose={() => setSaveVersionOpen(false)}
        onSave={async (note) => {
          setSaving(true);
          try {
            await versionsApi.save(part.id, { note, lmePrices: lme });
            setSaveVersionOpen(false);
            toast.success('Version saved!');
          } catch { toast.error('Save failed'); }
          finally { setSaving(false); }
        }}
      />
    </div>
  );
}

const timeAgo = (d) => {
  const diff = Date.now() - new Date(d);
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
  return `${Math.floor(diff/86400000)}d ago`;
};

function AddPartModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', family: '', partType: '' });
  const [loading, setLoading] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try { const { data } = await partsApi.create(form); onCreated(data.data); }
    catch {} finally { setLoading(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add New Part">
      <form onSubmit={submit}>
        <Input label="Part Name *" value={form.name}   onChange={e => setForm(f => ({ ...f, name: e.target.value }))}   placeholder='e.g., Steel Bracket 3/4"' />
        <Input label="Part Type *" value={form.partType} onChange={e => setForm(f => ({ ...f, partType: e.target.value }))} placeholder="e.g., Steel Component" />
        <Input label="Family *"    value={form.family} onChange={e => setForm(f => ({ ...f, family: e.target.value }))}   placeholder="e.g., Brackets" />
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={loading}>{loading ? 'Creating…' : 'Create Part'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function AddBOMModal({ open, materials, onClose, onAdd }) {
  const [selected, setSelected] = useState([]);
  const [qty, setQty] = useState('1');
  const [search, setSearch] = useState('');
  const filtered = materials.filter(m => m.name.toLowerCase().includes(search.toLowerCase()) || m.code.toLowerCase().includes(search.toLowerCase()));
  const toggle = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);
  return (
    <Modal open={open} onClose={onClose} title="Add Material from Master" width={700}>
      <input style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: 8, marginBottom: '1rem', fontFamily: 'DM Sans', fontSize: '0.875rem' }} placeholder="Search materials…" value={search} onChange={e => setSearch(e.target.value)} />
      <div style={{ maxHeight: 320, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ position: 'sticky', top: 0, background: 'var(--surface2)' }}>
            <tr>{['', 'ID', 'Material', 'Category', 'Unit', 'Std Cost', 'LME'].map(h => <th key={h} style={{ padding: '0.65rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {filtered.map(m => (
              <tr key={m.id} style={{ borderBottom: '1px solid var(--border)', cursor: 'pointer', background: selected.includes(m.id) ? 'var(--accent-light)' : '' }} onClick={() => toggle(m.id)}>
                <td style={{ padding: '0.65rem' }}><input type="checkbox" checked={selected.includes(m.id)} onChange={() => toggle(m.id)} style={{ accentColor: 'var(--accent)' }} /></td>
                <td style={{ padding: '0.65rem', fontFamily: 'DM Mono', fontWeight: 700, color: 'var(--accent)', fontSize: '0.82rem' }}>{m.code}</td>
                <td style={{ padding: '0.65rem', fontWeight: 600, fontSize: '0.875rem' }}>{m.name}</td>
                <td style={{ padding: '0.65rem' }}><Badge color="purple">{m.category}</Badge></td>
                <td style={{ padding: '0.65rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{m.unit}</td>
                <td style={{ padding: '0.65rem', fontFamily: 'DM Mono', fontWeight: 700, color: 'var(--accent)' }}>${parseFloat(m.stdCost).toFixed(2)}</td>
                <td style={{ padding: '0.65rem' }}>{m.lmeLinked ? <Badge color="green">LIVE</Badge> : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
        <Input label="Default Quantity" value={qty} onChange={e => setQty(e.target.value)} style={{ flex: '0 0 160px', marginBottom: 0 }} type="number" step="0.1" min="0" />
        <div style={{ flex: 1 }} />
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onAdd(selected.map(id => ({ materialId: id, quantity: parseFloat(qty) || 1 })))}>Add Selected ({selected.length})</Button>
      </div>
    </Modal>
  );
}

function AddRoutingModal({ open, workCenters, onClose, onAdd }) {
  const [wcId, setWcId]       = useState('');
  const [cycleTime, setCycle] = useState('5');
  return (
    <Modal open={open} onClose={onClose} title="Add Operation">
      <Select label="Work Center" value={wcId} onChange={e => setWcId(e.target.value)}>
        <option value="">Select work center…</option>
        {workCenters.map(wc => <option key={wc.id} value={wc.id}>{wc.code} — {wc.name} (${parseFloat(wc.rate).toFixed(2)}/hr)</option>)}
      </Select>
      <Input label="Cycle Time (minutes)" type="number" step="0.5" min="0" value={cycleTime} onChange={e => setCycle(e.target.value)} />
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => wcId && onAdd({ workCenterId: wcId, cycleTime: parseFloat(cycleTime) })}>Add Operation</Button>
      </div>
    </Modal>
  );
}

function SaveVersionModal({ open, onClose, onSave }) {
  const [note, setNote] = useState('');
  return (
    <Modal open={open} onClose={onClose} title="Save Version Snapshot">
      <Input label="Version Note (optional)" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g., Updated after LME spike" />
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onSave(note)}>💾 Save Version</Button>
      </div>
    </Modal>
  );
}
