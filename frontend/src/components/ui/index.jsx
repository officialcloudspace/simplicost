// =============================================================
// Shared UI Components
// =============================================================

import React from 'react';

// ── Card ──────────────────────────────────────────────────────
export const Card = ({ children, style, onClick }) => (
  <div onClick={onClick} style={{
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)', padding: '1.5rem',
    boxShadow: 'var(--shadow-sm)', transition: 'all var(--transition)',
    ...(onClick && { cursor: 'pointer' }),
    ...style,
  }}>
    {children}
  </div>
);

// ── Button ────────────────────────────────────────────────────
export const Button = ({ children, variant = 'primary', size = 'md', onClick, disabled, style, type = 'button' }) => {
  const base = {
    display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
    borderRadius: 10, fontFamily: 'DM Sans, sans-serif',
    fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'all var(--transition)', border: 'none',
    opacity: disabled ? 0.55 : 1,
    ...(size === 'sm' ? { padding: '0.45rem 0.875rem', fontSize: '0.8rem', borderRadius: 8 } : { padding: '0.65rem 1.25rem', fontSize: '0.875rem' }),
    ...(size === 'lg' ? { padding: '0.85rem 1.75rem', fontSize: '1rem' } : {}),
  };

  const variants = {
    primary:   { background: 'var(--accent)',     color: '#fff',                   boxShadow: '0 4px 12px rgba(37,99,235,0.3)' },
    secondary: { background: 'var(--surface)',    color: 'var(--text-secondary)',  border: '1px solid var(--border)' },
    danger:    { background: 'var(--red-light)',  color: 'var(--red)',             border: '1px solid rgba(220,38,38,0.2)' },
    ghost:     { background: 'transparent',       color: 'var(--text-secondary)',  border: '1px solid transparent' },
  };

  return (
    <button type={type} disabled={disabled} onClick={onClick} style={{ ...base, ...variants[variant], ...style }}>
      {children}
    </button>
  );
};

// ── Badge ─────────────────────────────────────────────────────
export const Badge = ({ children, color = 'blue' }) => {
  const colors = {
    blue:   { background: 'var(--accent-light)',  color: 'var(--accent)' },
    green:  { background: 'var(--green-light)',   color: 'var(--green)' },
    red:    { background: 'var(--red-light)',     color: 'var(--red)' },
    amber:  { background: 'var(--amber-light)',   color: 'var(--amber)' },
    purple: { background: 'var(--purple-light)',  color: 'var(--purple)' },
    cyan:   { background: 'var(--cyan-light)',    color: 'var(--cyan)' },
    gray:   { background: 'var(--surface2)',      color: 'var(--text-muted)', border: '1px solid var(--border)' },
  };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.2rem 0.6rem', borderRadius: 6, fontSize: '0.7rem', fontWeight: 700, ...colors[color] }}>
      {children}
    </span>
  );
};

// ── Modal ─────────────────────────────────────────────────────
export const Modal = ({ open, onClose, title, children, width = 600 }) => {
  React.useEffect(() => {
    if (open) document.body.style.overflow = 'hidden';
    else      document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(13,21,38,0.5)', backdropFilter: 'blur(4px)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius-xl)', padding: '2rem', width: '100%', maxWidth: width, boxShadow: 'var(--shadow-lg)', border: '1px solid var(--border)', maxHeight: '85vh', overflowY: 'auto', animation: 'fadeUp 0.2s ease' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em' }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, padding: '0.4rem', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}>
            <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

// ── Input ─────────────────────────────────────────────────────
export const Input = ({ label, error, style, ...props }) => (
  <div style={{ marginBottom: '1rem', ...style }}>
    {label && <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>{label}</label>}
    <input
      style={{ width: '100%', padding: '0.7rem 0.875rem', background: 'var(--surface)', border: `1px solid ${error ? 'var(--red)' : 'var(--border)'}`, borderRadius: 8, fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', fontFamily: 'DM Sans, sans-serif', transition: 'all var(--transition)', outline: 'none' }}
      {...props}
    />
    {error && <div style={{ fontSize: '0.75rem', color: 'var(--red)', marginTop: '0.25rem', fontWeight: 500 }}>{error}</div>}
  </div>
);

// ── Select ────────────────────────────────────────────────────
export const Select = ({ label, children, error, style, ...props }) => (
  <div style={{ marginBottom: '1rem', ...style }}>
    {label && <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>{label}</label>}
    <select style={{ width: '100%', padding: '0.7rem 0.875rem', background: 'var(--surface)', border: `1px solid ${error ? 'var(--red)' : 'var(--border)'}`, borderRadius: 8, fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', fontFamily: 'DM Sans, sans-serif', cursor: 'pointer' }} {...props}>
      {children}
    </select>
    {error && <div style={{ fontSize: '0.75rem', color: 'var(--red)', marginTop: '0.25rem', fontWeight: 500 }}>{error}</div>}
  </div>
);

// ── StatCard ──────────────────────────────────────────────────
export const StatCard = ({ label, value, change, changeDir = 'up', accent = 'blue' }) => {
  const accents = { blue: 'var(--accent)', green: 'var(--green)', purple: 'var(--purple)', amber: 'var(--amber)' };
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.5rem', boxShadow: 'var(--shadow-sm)', position: 'relative', overflow: 'hidden', transition: 'all var(--transition)' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${accents[accent]}, ${accents[accent]}88)` }} />
      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>{label}</div>
      <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', lineHeight: 1, marginBottom: '0.5rem' }}>{value}</div>
      {change && (
        <span style={{ fontSize: '0.72rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.2rem 0.5rem', borderRadius: 6, background: changeDir === 'up' ? 'var(--green-light)' : 'var(--red-light)', color: changeDir === 'up' ? 'var(--green)' : 'var(--red)' }}>
          {changeDir === 'up' ? '▲' : '▼'} {change}
        </span>
      )}
    </div>
  );
};

// ── Skeleton ──────────────────────────────────────────────────
export const Skeleton = ({ height = 20, width = '100%', style }) => (
  <div className="skeleton" style={{ height, width, borderRadius: 8, ...style }} />
);

export const SkeletonCard = () => (
  <Card>
    <Skeleton height={16} width="60%" style={{ marginBottom: 12 }} />
    <Skeleton height={32} width="40%" style={{ marginBottom: 8 }} />
    <Skeleton height={14} width="80%" />
  </Card>
);

// ── EmptyState ────────────────────────────────────────────────
export const EmptyState = ({ icon, title, desc, action }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem', textAlign: 'center' }}>
    <div style={{ width: 64, height: 64, background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem', color: 'var(--text-muted)' }}>
      {icon}
    </div>
    <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>{title}</div>
    {desc && <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', maxWidth: 320, lineHeight: 1.6 }}>{desc}</div>}
    {action && <div style={{ marginTop: '1.25rem' }}>{action}</div>}
  </div>
);

// ── Table ─────────────────────────────────────────────────────
export const Table = ({ headers, children, loading, rows = 5 }) => (
  <div style={{ overflowX: 'auto' }}>
    <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 0.375rem' }}>
      <thead>
        <tr>
          {headers.map((h, i) => (
            <th key={i} style={{ padding: '0.65rem 1rem', textAlign: h.align || 'left', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', background: 'var(--surface2)', borderBottom: '1px solid var(--border)', ...(i === 0 ? { borderRadius: '8px 0 0 8px' } : {}), ...(i === headers.length - 1 ? { borderRadius: '0 8px 8px 0' } : {}) }}>
              {h.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {loading
          ? Array.from({ length: rows }).map((_, i) => (
              <tr key={i}>
                {headers.map((_, j) => (
                  <td key={j} style={{ padding: '0.875rem 1rem', background: 'var(--surface2)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', ...(j === 0 ? { borderLeft: '1px solid var(--border)', borderRadius: '10px 0 0 10px' } : {}), ...(j === headers.length - 1 ? { borderRight: '1px solid var(--border)', borderRadius: '0 10px 10px 0' } : {}) }}>
                    <Skeleton height={16} width={j === 0 ? '60%' : '80%'} />
                  </td>
                ))}
              </tr>
            ))
          : children}
      </tbody>
    </table>
  </div>
);

export const Td = ({ children, align = 'left', style }) => (
  <td style={{ padding: '0.875rem 1rem', background: 'var(--surface2)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', fontSize: '0.875rem', textAlign: align, ...style }}>
    {children}
  </td>
);

// ── PageHeader ────────────────────────────────────────────────
export const PageHeader = ({ title, subtitle, actions }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '2rem' }}>
    <div>
      <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>{title}</h2>
      {subtitle && <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '0.25rem', fontWeight: 500 }}>{subtitle}</p>}
    </div>
    {actions && <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>{actions}</div>}
  </div>
);

// ── Tabs ──────────────────────────────────────────────────────
export const TabBar = ({ tabs, active, onChange }) => (
  <div style={{ display: 'flex', gap: '0.25rem', padding: '0.375rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', marginBottom: '1.5rem' }}>
    {tabs.map(tab => (
      <button
        key={tab.id}
        onClick={() => onChange(tab.id)}
        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem', borderRadius: 10, fontFamily: 'DM Sans, sans-serif', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', transition: 'all var(--transition)', flex: 1, justifyContent: 'center', border: active === tab.id ? '1px solid var(--border)' : 'none', background: active === tab.id ? 'var(--surface)' : 'transparent', color: active === tab.id ? 'var(--accent)' : 'var(--text-muted)', boxShadow: active === tab.id ? 'var(--shadow-sm)' : 'none' }}
      >
        {tab.icon}
        {tab.label}
      </button>
    ))}
  </div>
);

// ── Spinner ───────────────────────────────────────────────────
export const Spinner = ({ size = 24, color = 'var(--accent)' }) => (
  <div style={{ width: size, height: size, border: `2px solid var(--border)`, borderTopColor: color, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
);
