import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { analyticsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Card, StatCard, PageHeader, Badge, Button, SkeletonCard, Skeleton } from '../components/ui';
import toast from 'react-hot-toast';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

export default function Dashboard() {
  const { currentOrg } = useAuth();
  const { lme, setPartCount } = useOutletContext();
  const navigate = useNavigate();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [dash, breakdown] = await Promise.all([
        analyticsApi.dashboard(),
        analyticsApi.costBreakdown(),
      ]);
      setData({ dash: dash.data.data, breakdown: breakdown.data.data });
      setPartCount(dash.data.data.stats.totalParts);
    } catch { toast.error('Failed to load dashboard'); }
    finally { setLoading(false); }
  }, [currentOrg]);

  useEffect(() => { load(); }, [load]);

  const timeAgo = (d) => {
    const diff = Date.now() - new Date(d);
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
    return `${Math.floor(diff/86400000)}d ago`;
  };

  return (
    <div className="page-enter">
      <PageHeader
        title="Dashboard"
        subtitle={`Overview for ${currentOrg?.name}`}
        actions={<Button onClick={() => navigate('/simulator')}>+ New Analysis</Button>}
      />

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
        ) : (
          <>
            <StatCard label="Total Parts"      value={data?.dash.stats.totalParts}                               accent="blue"   change="2 this week" />
            <StatCard label="Avg Cost / Part"  value={`$${data?.dash.stats.avgCostPerPart}`}                    accent="green"  change="1.2%" changeDir="down" />
            <StatCard label="Total RM Spend"   value={`$${data?.dash.stats.totalRmSpend}`}                      accent="purple" />
            <StatCard label="LME Copper"       value={`$${Number(lme.copper).toFixed(2)}`}                      accent="amber"  change="live" />
          </>
        )}
      </div>

      {/* LME prices */}
      <Card style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.9rem' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', display: 'inline-block', animation: 'pulse 2s infinite' }} />
            London Metal Exchange — Live Prices
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>Updates every 15s</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
          {[['Copper', lme.copper, 8.45], ['Brass', lme.brass, 6.75], ['Steel', lme.steel, 3.18], ['Aluminum', lme.aluminum, 2.45]].map(([name, price, prev]) => {
            const diff = price - prev;
            const up   = diff >= 0;
            return (
              <div key={name} style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '0.875rem 1rem' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.35rem' }}>{name}</div>
                <div style={{ fontFamily: 'DM Mono, monospace', fontSize: '1.4rem', fontWeight: 800 }}>${Number(price).toFixed(2)}</div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: up ? 'var(--green)' : 'var(--red)', marginTop: 3 }}>
                  {up ? '▲' : '▼'} {Math.abs(((diff / prev) * 100)).toFixed(2)}%
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <Card>
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Cost by Part (RM vs Processing)</div>
          {loading ? <Skeleton height={220} /> : data?.breakdown?.parts?.length ? (
            <div style={{ height: 220 }}>
              <Bar
                data={{
                  labels: data.breakdown.parts.map(p => p.partNumber),
                  datasets: [
                    { label: 'Raw Material', data: data.breakdown.parts.map(p => p.rmCost),   backgroundColor: 'rgba(37,99,235,0.8)',   borderRadius: 4 },
                    { label: 'Processing',   data: data.breakdown.parts.map(p => p.procCost), backgroundColor: 'rgba(124,58,237,0.8)', borderRadius: 4 },
                  ],
                }}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { font: { family: 'DM Sans', size: 12 } } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, grid: { color: '#e4eaf5' }, ticks: { callback: v => '$' + v } } } }}
              />
            </div>
          ) : <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>No data</div>}
        </Card>

        <Card>
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Cost by Family</div>
          {loading ? <Skeleton height={220} /> : data?.breakdown?.byFamily?.length ? (
            <div style={{ height: 220 }}>
              <Doughnut
                data={{
                  labels: data.breakdown.byFamily.map(f => f.family),
                  datasets: [{ data: data.breakdown.byFamily.map(f => f.totalCost), backgroundColor: ['#2563eb','#059669','#d97706','#7c3aed','#0891b2','#dc2626'], borderWidth: 0, borderRadius: 4 }],
                }}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { font: { family: 'DM Sans', size: 12 }, padding: 12, boxWidth: 12, boxHeight: 12 } } }, cutout: '65%' }}
              />
            </div>
          ) : <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>No data</div>}
        </Card>
      </div>

      {/* Recent activity */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div style={{ fontWeight: 700, fontSize: '1rem' }}>Recent Part Activity</div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/simulator')}>View All</Button>
        </div>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} height={52} style={{ marginBottom: 8 }} />)
        ) : data?.dash.recentParts?.map(p => (
          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.875rem 1rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', marginBottom: 8, transition: 'all var(--transition)', cursor: 'pointer' }}
            onClick={() => navigate('/simulator')}
            onMouseOver={e => e.currentTarget.style.borderColor = 'var(--accent)'}
            onMouseOut={e  => e.currentTarget.style.borderColor = 'var(--border)'}
          >
            <div style={{ fontFamily: 'DM Mono, monospace', fontWeight: 700, color: 'var(--accent)', fontSize: '0.9rem', minWidth: 70 }}>{p.partNumber}</div>
            <div style={{ fontWeight: 600, flex: 1 }}>{p.name}</div>
            <Badge color="blue">{p.family}</Badge>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ width: 24, height: 24, borderRadius: 6, background: 'linear-gradient(135deg,var(--accent),var(--purple))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 800, color: '#fff' }}>
                {p.lastEditedBy?.avatarInitials}
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{timeAgo(p.lastEditedAt)}</span>
            </div>
            <div style={{ fontFamily: 'DM Mono, monospace', fontWeight: 800, color: 'var(--accent)', fontSize: '0.9rem' }}>${p.rmCost}</div>
          </div>
        ))}
      </Card>
    </div>
  );
}
