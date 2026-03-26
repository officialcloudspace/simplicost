import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWebSocket } from '../hooks/useWebSocket';
import { lmeApi } from '../services/api';
import toast from 'react-hot-toast';

const NAV = [
  { path: '/dashboard', label: 'Dashboard',      icon: <GridIcon /> },
  { path: '/simulator', label: 'Cost Simulator',  icon: <WaveIcon />,   badge: true },
  { path: '/analytics', label: 'Analytics',       icon: <BarIcon /> },
  { path: '/versions',  label: 'Version History', icon: <ClockIcon /> },
];

const ORG_NAV = [
  { path: '/team',     label: 'Team',     icon: <UsersIcon /> },
  { path: '/settings', label: 'Settings', icon: <CogIcon /> },
];

export default function AppLayout() {
  const { user, currentOrg, orgs, orgRole, switchOrg, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const [lme, setLme]           = useState({ copper: 8.45, brass: 6.75, steel: 3.18, aluminum: 2.45 });
  const [lmeUpdated, setLmeUpdated] = useState(new Date());
  const [partCount, setPartCount]   = useState(null);
  const [orgDropOpen, setOrgDropOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [exportOpen, setExportOpen]   = useState(false);
  const orgDropRef  = useRef(null);
  const userMenuRef = useRef(null);

  // Real-time LME via WebSocket
  const handleLMEUpdate = useCallback((msg) => {
    setLme(msg.prices);
    setLmeUpdated(new Date(msg.lastUpdated));
  }, []);

  useWebSocket({ orgId: currentOrg?.id, onLMEUpdate: handleLMEUpdate });

  // Initial LME fetch
  useEffect(() => {
    if (!currentOrg) return;
    lmeApi.getPrices().then(r => {
      setLme(r.data.data.prices);
      setLmeUpdated(new Date(r.data.data.lastUpdated));
    }).catch(() => {});
  }, [currentOrg]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (orgDropRef.current  && !orgDropRef.current.contains(e.target))  setOrgDropOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isActive = (path) =>
    path === '/dashboard'
      ? location.pathname === '/dashboard'
      : location.pathname.startsWith(path);

  const refreshLME = async () => {
    try {
      const r = await lmeApi.getPrices();
      setLme(r.data.data.prices);
      setLmeUpdated(new Date(r.data.data.lastUpdated));
      toast.success('LME prices refreshed');
    } catch {}
  };

  const timeAgo = (date) => {
    const diff = Date.now() - new Date(date).getTime();
    if (diff < 60000)    return 'Just now';
    if (diff < 3600000)  return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* ── TOPBAR ── */}
      <header style={styles.topbar}>
        <div style={styles.topbarLeft}>
          {/* Logo */}
          <div style={styles.topbarLogo} onClick={() => navigate('/dashboard')}>
            <div style={styles.logoIcon}>
              <TruckIcon />
            </div>
            <div>
              <div style={styles.brandName}>SIMPLICOST</div>
              <div style={styles.brandSub}>Cost Intelligence</div>
            </div>
          </div>

          <div style={styles.topbarDivider} />

          {/* Org switcher */}
          <div ref={orgDropRef} style={{ position: 'relative' }}>
            <button style={styles.orgSwitcher} onClick={() => setOrgDropOpen(v => !v)}>
              <div style={{ ...styles.orgAvatar, background: 'var(--accent)' }}>
                {currentOrg?.shortName || '??'}
              </div>
              <span>{currentOrg?.name?.length > 20 ? currentOrg.name.slice(0, 18) + '…' : currentOrg?.name}</span>
              <ChevronIcon />
            </button>
            {orgDropOpen && (
              <div style={styles.dropdown}>
                <div style={styles.dropdownLabel}>Switch Organization</div>
                {orgs.map(({ org, role }) => (
                  <button
                    key={org.id}
                    style={{ ...styles.dropdownItem, background: org.id === currentOrg?.id ? 'var(--accent-light)' : 'transparent' }}
                    onClick={() => { switchOrg(org.id); setOrgDropOpen(false); }}
                  >
                    <div style={{ ...styles.orgAvatar, width: 28, height: 28, fontSize: '0.68rem', background: 'var(--accent)' }}>{org.shortName}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{org.name}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{role} · {org.plan}</div>
                    </div>
                    {org.id === currentOrg?.id && <span style={{ marginLeft: 'auto', ...styles.badge, background: 'var(--accent)', color: '#fff' }}>Active</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={styles.topbarRight}>
          {/* LME live badge */}
          <div style={styles.liveBadge}>
            <span style={styles.liveDot} />
            LME LIVE
          </div>

          {/* Refresh LME */}
          <button style={styles.topbarBtn} onClick={refreshLME} title={`Updated ${timeAgo(lmeUpdated)}`}>
            <RefreshIcon />
            Refresh LME
          </button>

          {/* User avatar */}
          <div ref={userMenuRef} style={{ position: 'relative' }}>
            <div style={styles.userAvatar} onClick={() => setUserMenuOpen(v => !v)}>
              {user?.avatarInitials}
            </div>
            {userMenuOpen && (
              <div style={{ ...styles.dropdown, right: 0, left: 'auto', minWidth: 200 }}>
                <div style={{ padding: '1rem', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{user?.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{user?.email}</div>
                  <span style={{ ...styles.badge, background: 'var(--accent-light)', color: 'var(--accent)', marginTop: 6, display: 'inline-block' }}>
                    {orgRole}
                  </span>
                </div>
                <button style={styles.dropdownItem} onClick={() => { navigate('/settings'); setUserMenuOpen(false); }}>
                  <CogIcon size={16} /> Settings
                </button>
                <button style={{ ...styles.dropdownItem, color: 'var(--red)' }} onClick={logout}>
                  <LogoutIcon /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div style={{ display: 'flex', flex: 1 }}>
        {/* ── SIDEBAR ── */}
        <aside style={styles.sidebar}>
          {/* LME mini ticker */}
          <div style={styles.lmeMini}>
            {[['Cu', lme.copper], ['Br', lme.brass], ['Fe', lme.steel], ['Al', lme.aluminum]].map(([sym, price]) => (
              <div key={sym} style={styles.lmeMiniItem}>
                <div style={styles.lmeMiniSym}>{sym}</div>
                <div style={styles.lmeMiniPrice}>${Number(price).toFixed(2)}</div>
              </div>
            ))}
          </div>

          <div style={styles.sidebarDivider} />

          {/* Main nav */}
          <div style={styles.sidebarSection}>
            <div style={styles.sidebarLabel}>Workspace</div>
            {NAV.map(item => (
              <button
                key={item.path}
                style={{ ...styles.navItem, ...(isActive(item.path) ? styles.navItemActive : {}) }}
                onClick={() => navigate(item.path)}
              >
                {item.icon}
                <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
                {item.badge && partCount !== null && (
                  <span style={styles.navBadge}>{partCount}</span>
                )}
              </button>
            ))}
          </div>

          <div style={styles.sidebarSection}>
            <div style={styles.sidebarLabel}>Organization</div>
            {ORG_NAV.map(item => (
              <button
                key={item.path}
                style={{ ...styles.navItem, ...(isActive(item.path) ? styles.navItemActive : {}) }}
                onClick={() => navigate(item.path)}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>

          {/* Sidebar footer */}
          <div style={styles.sidebarFooter}>
            <div style={styles.sidebarUser}>
              <div style={{ ...styles.userAvatar, width: 32, height: 32, borderRadius: 8, fontSize: '0.72rem', cursor: 'default' }}>
                {user?.avatarInitials}
              </div>
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>{user?.name}</div>
                <div style={{ fontSize: '0.68rem', color: 'var(--accent)', background: 'var(--accent-light)', padding: '0.1rem 0.45rem', borderRadius: 5, display: 'inline-block', fontWeight: 700, marginTop: 2 }}>
                  {orgRole}
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* ── MAIN ── */}
        <main style={styles.main}>
          <Outlet context={{ lme, lmeUpdated, setPartCount }} />
        </main>
      </div>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────
const styles = {
  topbar:       { background: 'var(--surface)', borderBottom: '1px solid var(--border)', padding: '0 2rem', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 200, boxShadow: 'var(--shadow-sm)' },
  topbarLeft:   { display: 'flex', alignItems: 'center', gap: '1.25rem' },
  topbarRight:  { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  topbarLogo:   { display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' },
  logoIcon:     { background: 'var(--accent)', borderRadius: 10, padding: '0.5rem', display: 'flex', boxShadow: '0 4px 12px rgba(37,99,235,0.3)' },
  brandName:    { fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' },
  brandSub:     { fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em' },
  topbarDivider:{ width: 1, height: 32, background: 'var(--border)' },
  orgSwitcher:  { display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 0.875rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 10, cursor: 'pointer', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', transition: 'all var(--transition)' },
  orgAvatar:    { width: 24, height: 24, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 800, color: '#fff', flexShrink: 0 },
  liveBadge:    { display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.875rem', background: 'var(--green-light)', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 8, fontSize: '0.72rem', fontWeight: 700, color: 'var(--green)' },
  liveDot:      { width: 7, height: 7, borderRadius: '50%', background: 'var(--green)', animation: 'pulse 2s ease-in-out infinite', display: 'inline-block' },
  topbarBtn:    { display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', borderRadius: 10, fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-secondary)', transition: 'all var(--transition)' },
  userAvatar:   { width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, var(--accent), var(--purple))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 800, color: '#fff', cursor: 'pointer', boxShadow: 'var(--shadow-sm)' },
  dropdown:     { position: 'absolute', top: 'calc(100% + 8px)', left: 0, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)', minWidth: 240, zIndex: 300, overflow: 'hidden' },
  dropdownLabel:{ padding: '0.65rem 1rem', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', borderBottom: '1px solid var(--border)' },
  dropdownItem: { display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', cursor: 'pointer', width: '100%', border: 'none', background: 'transparent', transition: 'background var(--transition)', textAlign: 'left' },
  badge:        { padding: '0.15rem 0.5rem', borderRadius: 6, fontSize: '0.68rem', fontWeight: 700 },
  sidebar:      { width: 240, background: 'var(--surface)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', padding: '1rem 0', flexShrink: 0, position: 'sticky', top: 64, height: 'calc(100vh - 64px)', overflowY: 'auto' },
  lmeMini:      { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.375rem', padding: '0.75rem 1rem' },
  lmeMiniItem:  { background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, padding: '0.5rem 0.625rem' },
  lmeMiniSym:   { fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 2 },
  lmeMiniPrice: { fontSize: '0.85rem', fontWeight: 800, fontFamily: 'DM Mono, monospace', color: 'var(--text-primary)' },
  sidebarDivider:{ height: 1, background: 'var(--border)', margin: '0.5rem 0' },
  sidebarSection:{ marginBottom: '1.25rem' },
  sidebarLabel: { padding: '0 1.25rem', marginBottom: '0.5rem', fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' },
  navItem:      { display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1.25rem', margin: '0 0.5rem', borderRadius: 10, cursor: 'pointer', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', transition: 'all var(--transition)', border: '1px solid transparent', background: 'transparent', width: 'calc(100% - 1rem)' },
  navItemActive:{ background: 'var(--accent-light)', color: 'var(--accent)', borderColor: 'rgba(37,99,235,0.15)' },
  navBadge:     { background: 'var(--accent)', color: '#fff', padding: '0.1rem 0.5rem', borderRadius: 20, fontSize: '0.65rem', fontWeight: 800 },
  sidebarFooter:{ marginTop: 'auto', padding: '1rem 1.25rem', borderTop: '1px solid var(--border)' },
  sidebarUser:  { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  main:         { flex: 1, overflowY: 'auto', padding: '2rem', maxWidth: 1200 },
};

// ── SVG Icons ────────────────────────────────────────────────
const i = (d, vb = '0 0 24 24') => ({ size = 18, color = 'currentColor' } = {}) => (
  <svg width={size} height={size} viewBox={vb} fill="none" stroke={color} strokeWidth="2" style={{ flexShrink: 0 }}>
    {Array.isArray(d) ? d.map((p, i) => <path key={i} d={p} />) : <path d={d} />}
  </svg>
);

function GridIcon()    { return <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>; }
function WaveIcon()    { return <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>; }
function BarIcon()     { return <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>; }
function ClockIcon()   { return <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>; }
function UsersIcon()   { return <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>; }
function CogIcon({ size = 18 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>; }
function TruckIcon()   { return <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>; }
function RefreshIcon() { return <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>; }
function ChevronIcon() { return <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9"/></svg>; }
function LogoutIcon()  { return <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>; }
