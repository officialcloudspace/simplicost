// =============================================================
// Analytics Page
// =============================================================
import React, { useState, useEffect } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend, LineElement, PointElement } from 'chart.js';
import { analyticsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Card, StatCard, PageHeader, Skeleton, Badge, EmptyState } from '../components/ui';
import toast from 'react-hot-toast';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend, LineElement, PointElement);

export default function Analytics() {
  const { currentOrg, hasFeature } = useAuth();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentOrg) return;
    Promise.all([
      analyticsApi.dashboard(),
      analyticsApi.costBreakdown(),
      analyticsApi.materialUsage(),
      analyticsApi.operationUsage(),
    ]).then(([dash, cb, mat, ops]) => {
      setData({ dash: dash.data.data, breakdown: cb.data.data, materials: mat.data.data, operations: ops.data.data });
    }).catch(() => toast.error('Failed to load analytics'))
      .finally(() => setLoading(false));
  }, [currentOrg]);

  return (
    <div className="page-enter">
      <PageHeader title="Analytics" subtitle={`Cost insights for ${currentOrg?.name}`} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
        {loading ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} height={110} />) : (
          <>
            <StatCard label="Total Parts"     value={data?.dash.stats.totalParts}        accent="blue" />
            <StatCard label="Avg Cost / Part" value={`$${data?.dash.stats.avgCostPerPart}`} accent="green" />
            <StatCard label="Total RM Spend"  value={`$${data?.dash.stats.totalRmSpend}`}   accent="purple" />
            <StatCard label="Team Members"    value={data?.dash.stats.memberCount}        accent="amber" />
          </>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <Card>
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Cost per Part (RM vs Processing)</div>
          {loading ? <Skeleton height={220} /> : data?.breakdown?.parts?.length ? (
            <div style={{ height: 220 }}>
              <Bar data={{ labels: data.breakdown.parts.map(p => p.partNumber), datasets: [{ label: 'RM', data: data.breakdown.parts.map(p => p.rmCost), backgroundColor: 'rgba(37,99,235,0.8)', borderRadius: 4 }, { label: 'Processing', data: data.breakdown.parts.map(p => p.procCost), backgroundColor: 'rgba(124,58,237,0.8)', borderRadius: 4 }] }}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { font: { family: 'DM Sans', size: 12 } } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { callback: v => '$' + v } } } }} />
            </div>
          ) : <EmptyState title="No data" />}
        </Card>

        <Card>
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Material Distribution</div>
          {loading ? <Skeleton height={220} /> : data?.materials?.length ? (
            <div style={{ height: 220 }}>
              <Pie data={{ labels: data.materials.slice(0, 6).map(m => m.material?.name), datasets: [{ data: data.materials.slice(0, 6).map(m => m.partCount), backgroundColor: ['#2563eb','#059669','#d97706','#7c3aed','#0891b2','#dc2626'], borderWidth: 0 }] }}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { font: { family: 'DM Sans', size: 11 }, padding: 12, boxWidth: 10 } } } }} />
            </div>
          ) : <EmptyState title="No data" />}
        </Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <Card>
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Most Used Materials</div>
          {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} height={44} style={{ marginBottom: 8 }} />) :
            data?.materials?.slice(0, 6).map(m => (
              <div key={m.material?.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{m.material?.name}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ width: 100, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min((m.partCount / (data?.dash.stats.totalParts || 1)) * 100, 100)}%`, background: 'var(--accent)', borderRadius: 3 }} />
                  </div>
                  <Badge color="blue">{m.partCount} parts</Badge>
                </div>
              </div>
            ))}
        </Card>

        <Card>
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Most Used Operations</div>
          {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} height={44} style={{ marginBottom: 8 }} />) :
            data?.operations?.slice(0, 6).map((op, idx) => {
              const colors = ['blue','green','purple','amber','cyan','red'];
              return (
                <div key={op.workCenter?.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{op.workCenter?.operation}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: 100, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.min((op.partCount / (data?.dash.stats.totalParts || 1)) * 100, 100)}%`, background: 'var(--green)', borderRadius: 3 }} />
                    </div>
                    <Badge color={colors[idx]}>{op.partCount} parts</Badge>
                  </div>
                </div>
              );
            })}
        </Card>
      </div>
    </div>
  );
}
