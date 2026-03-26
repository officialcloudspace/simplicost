import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/* ============================================================
   SIMPLICOST LANDING PAGE
   Aesthetic: Dark industrial-precision. Like a Bloomberg terminal
   met a premium SaaS product. Deep navy + electric blue + warm
   amber accents. Syne display font + DM Mono for data.
   One thing visitors remember: the animated cost ticker.
============================================================ */

export default function LandingPage() {
  const navigate  = useNavigate();
  const { user }  = useAuth();
  const heroRef   = useRef(null);
  const [tick, setTick] = useState({ copper: 8.45, brass: 6.75, steel: 3.18, aluminum: 2.45 });
  const [scrollY, setScrollY] = useState(0);

  // Redirect logged-in users straight to dashboard
  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user]);

  // Parallax on scroll
  useEffect(() => {
    const handler = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  // Simulate live LME ticker
  useEffect(() => {
    const id = setInterval(() => {
      setTick(prev => ({
        copper:   +(prev.copper   + (Math.random() - 0.49) * 0.04).toFixed(2),
        brass:    +(prev.brass    + (Math.random() - 0.49) * 0.03).toFixed(2),
        steel:    +(prev.steel    + (Math.random() - 0.49) * 0.02).toFixed(2),
        aluminum: +(prev.aluminum + (Math.random() - 0.49) * 0.02).toFixed(2),
      }));
    }, 2400);
    return () => clearInterval(id);
  }, []);

  // Intersection observer for scroll reveals
  useEffect(() => {
    const els = document.querySelectorAll('[data-reveal]');
    const io  = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('revealed');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);

  const prevTick = useRef(tick);
  const [flashUp,   setFlashUp]   = useState({});
  const [flashDown, setFlashDown] = useState({});

  useEffect(() => {
    const up = {}, dn = {};
    Object.keys(tick).forEach(k => {
      if (tick[k] > prevTick.current[k]) up[k] = true;
      if (tick[k] < prevTick.current[k]) dn[k] = true;
    });
    setFlashUp(up); setFlashDown(dn);
    prevTick.current = tick;
    const t = setTimeout(() => { setFlashUp({}); setFlashDown({}); }, 600);
    return () => clearTimeout(t);
  }, [tick]);

  const metals = [
    { key: 'copper',   symbol: 'Cu', name: 'Copper',   unit: 'USD/kg' },
    { key: 'brass',    symbol: 'Br', name: 'Brass',    unit: 'USD/kg' },
    { key: 'steel',    symbol: 'Fe', name: 'Steel',    unit: 'USD/kg' },
    { key: 'aluminum', symbol: 'Al', name: 'Aluminum', unit: 'USD/kg' },
  ];

  const features = [
    {
      icon: '⚡',
      title: 'Live LME Pricing',
      desc: 'London Metal Exchange prices stream directly into every BOM calculation. No manual updates. No stale numbers.',
      stat: '< 15s latency',
    },
    {
      icon: '🏗️',
      title: 'Multi-Tenant Organizations',
      desc: 'Owners, admins, members — each with scoped access. Every part, BOM, and routing record is isolated per organization.',
      stat: 'RBAC built-in',
    },
    {
      icon: '🔄',
      title: 'Version History',
      desc: 'Snapshot any part configuration. Travel back in time. Restore with one click. Never lose a cost baseline again.',
      stat: 'Unlimited snapshots',
    },
    {
      icon: '👥',
      title: 'Real-Time Collaboration',
      desc: 'See who else is editing a part. Changes propagate instantly via WebSocket. No page refreshes needed.',
      stat: 'WebSocket powered',
    },
    {
      icon: '📊',
      title: 'Cost Intelligence',
      desc: 'SimpliCost model breaks every part into raw material, processing, labour, power, and overheads automatically.',
      stat: '6-axis breakdown',
    },
    {
      icon: '📤',
      title: 'Export Everything',
      desc: 'BOM to CSV. Routing to CSV. Full cost analysis to PDF. One click. Your data, your format.',
      stat: 'PDF · CSV · JSON',
    },
  ];

  const steps = [
    { n: '01', title: 'Create your organization', desc: 'Sign up, name your org, invite your team. Takes 90 seconds.' },
    { n: '02', title: 'Build your Part Library', desc: 'Add parts, assign materials from master list, set up routing operations.' },
    { n: '03', title: 'Connect to LME', desc: 'Metal prices update automatically. Every cost recalculates in real-time.' },
    { n: '04', title: 'Analyze & Export', desc: 'See full cost breakdowns, compare versions, export for ERP or quoting.' },
  ];

  const testimonials = [
    { name: 'Arjun Sharma', role: 'VP Operations, SimpliCost Mfg', quote: 'We cut our quoting time by 60% in the first month. The LME integration alone saved us from a ₹12L pricing error.' },
    { name: 'Priya Patel',  role: 'Cost Engineer, Brass Works', quote: 'Version history is a game changer. I can show exactly how material cost affected our margin over 6 months.' },
    { name: 'Ravi Kumar',   role: 'MD, Steel Works Ltd', quote: 'Finally a tool built for Indian manufacturing. Multi-org, multi-user, live pricing — everything we needed.' },
  ];

  return (
    <>
      <style>{CSS}</style>

      {/* ── NAV ───────────────────────────────────────────── */}
      <nav className="lp-nav" style={{ transform: `translateY(${scrollY > 80 ? 0 : 0}px)` }}>
        <div className="lp-nav-inner">
          <div className="lp-logo">
            <div className="lp-logo-icon">
              <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5">
                <rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
                <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
              </svg>
            </div>
            <span className="lp-logo-name">SIMPLICOST</span>
          </div>

          <div className="lp-nav-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#pricing">Pricing</a>
          </div>

          <div className="lp-nav-cta">
            <button className="lp-btn-ghost" onClick={() => navigate('/login')}>Sign in</button>
            <button className="lp-btn-primary" onClick={() => navigate('/register')}>Start free →</button>
          </div>
        </div>
      </nav>

      {/* ── HERO ──────────────────────────────────────────── */}
      <section className="lp-hero" ref={heroRef}>
        {/* Grid background */}
        <div className="lp-hero-grid" />
        {/* Glow orbs */}
        <div className="lp-orb lp-orb-1" />
        <div className="lp-orb lp-orb-2" />
        <div className="lp-orb lp-orb-3" />

        <div className="lp-hero-inner">
          {/* Badge */}
          <div className="lp-hero-badge">
            <span className="lp-live-dot" />
            LME prices updating live
          </div>

          {/* Headline */}
          <h1 className="lp-hero-h1">
            Cost intelligence<br />
            <span className="lp-hero-h1-accent">built for manufacturing</span>
          </h1>

          <p className="lp-hero-sub">
            SimpliCost gives engineering and costing teams a real-time platform to build,
            simulate, and version part costs — with live London Metal Exchange pricing
            wired directly into every calculation.
          </p>

          <div className="lp-hero-actions">
            <button className="lp-btn-hero" onClick={() => navigate('/register')}>
              Get started free
              <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </button>
            <button className="lp-btn-hero-ghost" onClick={() => navigate('/login')}>
              Sign in to your account
            </button>
          </div>

          <p className="lp-hero-note">No credit card · Free tier available · Setup in 2 minutes</p>

          {/* Live LME Ticker */}
          <div className="lp-ticker">
            <div className="lp-ticker-label">
              <span className="lp-live-dot" />
              LIVE LME
            </div>
            <div className="lp-ticker-items">
              {metals.map(m => (
                <div
                  key={m.key}
                  className={`lp-ticker-item ${flashUp[m.key] ? 'flash-up' : ''} ${flashDown[m.key] ? 'flash-down' : ''}`}
                >
                  <div className="lp-ticker-sym">{m.symbol}</div>
                  <div className="lp-ticker-name">{m.name}</div>
                  <div className="lp-ticker-price">${tick[m.key].toFixed(2)}</div>
                  <div className="lp-ticker-unit">{m.unit}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hero dashboard mockup */}
        <div className="lp-hero-mockup" style={{ transform: `translateY(${scrollY * 0.12}px)` }}>
          <div className="lp-mockup-bar">
            <span className="lp-mockup-dot" style={{ background: '#ef4444' }} />
            <span className="lp-mockup-dot" style={{ background: '#f59e0b' }} />
            <span className="lp-mockup-dot" style={{ background: '#10b981' }} />
            <span style={{ marginLeft: '0.75rem', fontSize: '0.72rem', color: 'rgba(255,255,255,0.3)', fontFamily: 'DM Mono, monospace' }}>
              simplicost.app/simulator
            </span>
          </div>
          <div className="lp-mockup-body">
            {/* Stat row */}
            <div className="lp-mock-stats">
              {[['Total Parts', '24'], ['Avg Cost', '$42.18'], ['RM Spend', '$1,842'], ['LME Cu', '$8.47']].map(([l, v]) => (
                <div key={l} className="lp-mock-stat">
                  <div className="lp-mock-stat-label">{l}</div>
                  <div className="lp-mock-stat-val">{v}</div>
                </div>
              ))}
            </div>
            {/* Part row */}
            <div className="lp-mock-part-header">Bill of Materials — PN-001 Brass Valve 1/2"</div>
            {[
              ['RM-001', 'Copper Sheet',    '1.8 kg', '$8.47', '$15.25', true ],
              ['RM-006', 'Rubber Gasket',   '2 pcs',  '$0.35', '$0.70',  false],
              ['RM-008', 'Steel Spring',    '0.2 kg', '$3.18', '$0.64',  true ],
            ].map(([id, name, qty, price, total, live]) => (
              <div key={id} className="lp-mock-row">
                <span className="lp-mock-id">{id}</span>
                <span className="lp-mock-name">{name}</span>
                <span className="lp-mock-qty">{qty}</span>
                <span className={`lp-mock-price ${live ? 'live' : ''}`}>{price}</span>
                <span className="lp-mock-total">{total}</span>
                {live && <span className="lp-mock-live-badge">● LIVE</span>}
              </div>
            ))}
            {/* Cost bar */}
            <div className="lp-mock-cost-bar">
              <div style={{ flex: 62, background: 'rgba(37,99,235,0.8)' }}>RM 62%</div>
              <div style={{ flex: 22, background: 'rgba(124,58,237,0.8)' }}>Proc 22%</div>
              <div style={{ flex: 16, background: 'rgba(5,150,105,0.8)' }}>OH 16%</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── SOCIAL PROOF STRIP ────────────────────────────── */}
      <div className="lp-proof-strip">
        <div className="lp-proof-inner">
          {['Precision Manufacturing', 'Brass & Copper Works', 'Steel Fabrication Ltd', 'Auto Component OEMs', 'Pump & Valve Makers'].map(name => (
            <div key={name} className="lp-proof-item">{name}</div>
          ))}
        </div>
      </div>

      {/* ── FEATURES ──────────────────────────────────────── */}
      <section className="lp-section" id="features">
        <div className="lp-section-inner">
          <div className="lp-section-label" data-reveal>Features</div>
          <h2 className="lp-section-h2" data-reveal>
            Everything your costing team<br />has been waiting for
          </h2>
          <p className="lp-section-sub" data-reveal>
            Built specifically for discrete manufacturing — metals, plastics, rubber, assemblies.
            Not a generic spreadsheet tool.
          </p>

          <div className="lp-features-grid">
            {features.map((f, i) => (
              <div key={f.title} className="lp-feature-card" data-reveal style={{ animationDelay: `${i * 80}ms` }}>
                <div className="lp-feature-icon">{f.icon}</div>
                <div className="lp-feature-stat">{f.stat}</div>
                <h3 className="lp-feature-title">{f.title}</h3>
                <p className="lp-feature-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────── */}
      <section className="lp-section lp-section-dark" id="how-it-works">
        <div className="lp-section-inner">
          <div className="lp-section-label lp-label-light" data-reveal>How it works</div>
          <h2 className="lp-section-h2 lp-h2-light" data-reveal>
            From zero to full cost model<br />in under 10 minutes
          </h2>

          <div className="lp-steps">
            {steps.map((s, i) => (
              <div key={s.n} className="lp-step" data-reveal style={{ animationDelay: `${i * 100}ms` }}>
                <div className="lp-step-num">{s.n}</div>
                <div className="lp-step-connector" style={{ display: i < steps.length - 1 ? 'block' : 'none' }} />
                <h3 className="lp-step-title">{s.title}</h3>
                <p className="lp-step-desc">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── COST MODEL EXPLAINER ──────────────────────────── */}
      <section className="lp-section" style={{ background: 'var(--lp-bg)' }}>
        <div className="lp-section-inner">
          <div className="lp-split">
            <div className="lp-split-text" data-reveal>
              <div className="lp-section-label">The SimpliCost Model</div>
              <h2 className="lp-section-h2" style={{ fontSize: '2.2rem' }}>
                Six-axis cost<br />decomposition
              </h2>
              <p className="lp-section-sub" style={{ fontSize: '1rem' }}>
                Every part automatically splits into the six cost components that matter for
                manufacturing profitability. See exactly where your margin goes.
              </p>
              <button className="lp-btn-primary" style={{ marginTop: '2rem' }} onClick={() => navigate('/register')}>
                Try it free →
              </button>
            </div>

            <div className="lp-split-visual" data-reveal>
              {[
                ['Raw Material Consumption', 58, '#2563eb'],
                ['Labour Bills',             12, '#7c3aed'],
                ['Process Consumables',       6, '#0891b2'],
                ['Power Bill',                6, '#d97706'],
                ['Repair & Maintenance',       5, '#dc2626'],
                ['Overheads / Gross Margin',  13, '#059669'],
              ].map(([label, pct, color]) => (
                <div key={label} className="lp-cost-row">
                  <div className="lp-cost-label">{label}</div>
                  <div className="lp-cost-bar-wrap">
                    <div className="lp-cost-bar-fill" style={{ '--w': pct + '%', '--color': color }} />
                  </div>
                  <div className="lp-cost-pct" style={{ color }}>{pct}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ──────────────────────────────────── */}
      <section className="lp-section lp-section-dark">
        <div className="lp-section-inner">
          <div className="lp-section-label lp-label-light" data-reveal>Testimonials</div>
          <h2 className="lp-section-h2 lp-h2-light" data-reveal>Trusted by costing teams</h2>

          <div className="lp-testimonials">
            {testimonials.map((t, i) => (
              <div key={t.name} className="lp-testimonial" data-reveal style={{ animationDelay: `${i * 100}ms` }}>
                <div className="lp-quote-mark">"</div>
                <p className="lp-testimonial-text">{t.quote}</p>
                <div className="lp-testimonial-author">
                  <div className="lp-author-avatar">
                    {t.name.split(' ').map(w => w[0]).join('')}
                  </div>
                  <div>
                    <div className="lp-author-name">{t.name}</div>
                    <div className="lp-author-role">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ───────────────────────────────────────── */}
      <section className="lp-section" id="pricing">
        <div className="lp-section-inner">
          <div className="lp-section-label" data-reveal>Pricing</div>
          <h2 className="lp-section-h2" data-reveal>Simple, transparent pricing</h2>
          <p className="lp-section-sub" data-reveal>Start free. Upgrade when your team grows.</p>

          <div className="lp-pricing-grid">
            {[
              {
                name: 'Free',
                price: '$0',
                period: 'forever',
                desc: 'Perfect for individual engineers exploring cost simulation.',
                features: ['5 parts', '1 user', 'Basic analytics', 'CSV export', 'LME pricing'],
                cta: 'Start free',
                highlighted: false,
              },
              {
                name: 'Pro',
                price: '$49',
                period: 'per month',
                desc: 'For growing costing teams that need collaboration and history.',
                features: ['100 parts', '10 users', 'Full analytics', 'Version history', 'Export (PDF + CSV)', 'Real-time collaboration', 'Priority support'],
                cta: 'Start Pro trial',
                highlighted: true,
              },
              {
                name: 'Enterprise',
                price: '$199',
                period: 'per month',
                desc: 'For large organizations with complex multi-team requirements.',
                features: ['Unlimited parts', 'Unlimited users', 'SSO / SAML', 'Advanced analytics', 'Custom workflows', 'Dedicated support', 'SLA guarantee'],
                cta: 'Contact sales',
                highlighted: false,
              },
            ].map((plan, i) => (
              <div key={plan.name} className={`lp-plan ${plan.highlighted ? 'lp-plan-featured' : ''}`} data-reveal style={{ animationDelay: `${i * 80}ms` }}>
                {plan.highlighted && <div className="lp-plan-badge">Most Popular</div>}
                <div className="lp-plan-name">{plan.name}</div>
                <div className="lp-plan-price">
                  {plan.price}
                  <span className="lp-plan-period"> / {plan.period}</span>
                </div>
                <p className="lp-plan-desc">{plan.desc}</p>
                <div className="lp-plan-divider" />
                <ul className="lp-plan-features">
                  {plan.features.map(f => (
                    <li key={f}>
                      <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  className={plan.highlighted ? 'lp-btn-hero' : 'lp-btn-outline'}
                  style={{ width: '100%', justifyContent: 'center', marginTop: '1.5rem' }}
                  onClick={() => navigate('/register')}
                >
                  {plan.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────── */}
      <section className="lp-cta">
        <div className="lp-orb lp-orb-cta1" />
        <div className="lp-orb lp-orb-cta2" />
        <div className="lp-cta-inner" data-reveal>
          <h2 className="lp-cta-h2">
            Stop guessing at costs.<br />Start knowing them.
          </h2>
          <p className="lp-cta-sub">
            Join manufacturing teams already using SimpliCost to quote faster,
            protect margin, and collaborate in real-time.
          </p>
          <button className="lp-btn-hero" style={{ fontSize: '1.1rem', padding: '1rem 2.5rem' }} onClick={() => navigate('/register')}>
            Create your free account
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </button>
          <p className="lp-cta-note">No credit card required · Free forever on the starter plan</p>
        </div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────── */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-brand">
            <div className="lp-logo">
              <div className="lp-logo-icon"><svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg></div>
              <span className="lp-logo-name">SIMPLICOST</span>
            </div>
            <p className="lp-footer-tagline">Enterprise Cost Intelligence<br />for Manufacturing</p>
          </div>
          <div className="lp-footer-links">
            <div className="lp-footer-col">
              <div className="lp-footer-col-title">Product</div>
              <a href="#features">Features</a>
              <a href="#pricing">Pricing</a>
              <a href="#how-it-works">How it works</a>
            </div>
            <div className="lp-footer-col">
              <div className="lp-footer-col-title">Account</div>
              <a onClick={() => navigate('/login')} style={{ cursor: 'pointer' }}>Sign in</a>
              <a onClick={() => navigate('/register')} style={{ cursor: 'pointer' }}>Register</a>
            </div>
          </div>
        </div>
        <div className="lp-footer-bottom">
          © {new Date().getFullYear()} SimpliCost. Built for manufacturing teams.
        </div>
      </footer>
    </>
  );
}

/* ============================================================
   CSS — all scoped to lp- prefix, won't leak into app
============================================================ */
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');

  :root {
    --lp-bg:        #07090f;
    --lp-surface:   #0d1117;
    --lp-surface2:  #111827;
    --lp-border:    rgba(255,255,255,0.07);
    --lp-border2:   rgba(255,255,255,0.12);
    --lp-text:      #f0f4ff;
    --lp-muted:     rgba(240,244,255,0.45);
    --lp-accent:    #3b82f6;
    --lp-accent2:   #60a5fa;
    --lp-amber:     #f59e0b;
    --lp-green:     #10b981;
    --lp-red:       #ef4444;
  }

  /* Reveal animation */
  [data-reveal] {
    opacity: 0;
    transform: translateY(28px);
    transition: opacity 0.65s cubic-bezier(.22,1,.36,1), transform 0.65s cubic-bezier(.22,1,.36,1);
  }
  [data-reveal].revealed {
    opacity: 1;
    transform: none;
  }

  /* ── NAV ── */
  .lp-nav {
    position: fixed; top: 0; left: 0; right: 0; z-index: 1000;
    background: rgba(7,9,15,0.85);
    backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--lp-border);
  }
  .lp-nav-inner {
    max-width: 1200px; margin: 0 auto;
    padding: 0 2rem; height: 68px;
    display: flex; align-items: center; justify-content: space-between;
  }
  .lp-logo { display: flex; align-items: center; gap: 0.625rem; text-decoration: none; }
  .lp-logo-icon {
    background: #2563eb; border-radius: 8px; padding: 0.45rem;
    display: flex; box-shadow: 0 4px 16px rgba(37,99,235,0.4);
  }
  .lp-logo-name {
    font-family: 'Syne', sans-serif; font-weight: 800;
    font-size: 1.1rem; color: var(--lp-text); letter-spacing: 0.02em;
  }
  .lp-nav-links { display: flex; gap: 2rem; }
  .lp-nav-links a {
    font-family: 'DM Sans', sans-serif; font-size: 0.875rem; font-weight: 600;
    color: var(--lp-muted); text-decoration: none; transition: color 0.2s;
  }
  .lp-nav-links a:hover { color: var(--lp-text); }
  .lp-nav-cta { display: flex; align-items: center; gap: 0.75rem; }

  /* ── BUTTONS ── */
  .lp-btn-ghost {
    background: transparent; border: 1px solid var(--lp-border2);
    color: var(--lp-muted); padding: 0.55rem 1.1rem; border-radius: 8px;
    font-family: 'DM Sans', sans-serif; font-size: 0.875rem; font-weight: 600;
    cursor: pointer; transition: all 0.2s;
  }
  .lp-btn-ghost:hover { color: var(--lp-text); border-color: rgba(255,255,255,0.25); }

  .lp-btn-primary {
    background: #2563eb; border: none; color: #fff;
    padding: 0.6rem 1.25rem; border-radius: 8px;
    font-family: 'DM Sans', sans-serif; font-size: 0.875rem; font-weight: 700;
    cursor: pointer; transition: all 0.2s;
    box-shadow: 0 4px 16px rgba(37,99,235,0.35);
  }
  .lp-btn-primary:hover { background: #1d4ed8; transform: translateY(-1px); box-shadow: 0 8px 24px rgba(37,99,235,0.45); }

  .lp-btn-hero {
    display: inline-flex; align-items: center; gap: 0.5rem;
    background: #2563eb; border: none; color: #fff;
    padding: 0.85rem 1.75rem; border-radius: 10px;
    font-family: 'DM Sans', sans-serif; font-size: 1rem; font-weight: 700;
    cursor: pointer; transition: all 0.25s;
    box-shadow: 0 8px 32px rgba(37,99,235,0.45), 0 0 0 0 rgba(37,99,235,0);
  }
  .lp-btn-hero:hover {
    background: #1d4ed8; transform: translateY(-2px);
    box-shadow: 0 16px 48px rgba(37,99,235,0.55), 0 0 0 4px rgba(37,99,235,0.15);
  }

  .lp-btn-hero-ghost {
    display: inline-flex; align-items: center; gap: 0.5rem;
    background: transparent; border: 1px solid var(--lp-border2); color: var(--lp-muted);
    padding: 0.85rem 1.75rem; border-radius: 10px;
    font-family: 'DM Sans', sans-serif; font-size: 1rem; font-weight: 600;
    cursor: pointer; transition: all 0.2s;
  }
  .lp-btn-hero-ghost:hover { color: var(--lp-text); border-color: rgba(255,255,255,0.3); }

  .lp-btn-outline {
    display: inline-flex; align-items: center; gap: 0.5rem;
    background: transparent; border: 1px solid var(--lp-border2); color: var(--lp-muted);
    padding: 0.75rem 1.5rem; border-radius: 10px;
    font-family: 'DM Sans', sans-serif; font-size: 0.9rem; font-weight: 600;
    cursor: pointer; transition: all 0.2s;
  }
  .lp-btn-outline:hover { color: var(--lp-text); border-color: rgba(255,255,255,0.3); background: rgba(255,255,255,0.04); }

  /* ── HERO ── */
  .lp-hero {
    min-height: 100vh;
    background: var(--lp-bg);
    position: relative; overflow: hidden;
    display: flex; flex-direction: column;
    padding: 120px 2rem 0;
  }
  .lp-hero-grid {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(59,130,246,0.04) 1px, transparent 1px),
      linear-gradient(90deg, rgba(59,130,246,0.04) 1px, transparent 1px);
    background-size: 60px 60px;
    mask-image: radial-gradient(ellipse 80% 60% at 50% 0%, black 40%, transparent 100%);
  }
  .lp-orb {
    position: absolute; border-radius: 50%;
    filter: blur(80px); pointer-events: none;
  }
  .lp-orb-1 { width: 600px; height: 600px; background: rgba(37,99,235,0.18); top: -200px; left: -100px; }
  .lp-orb-2 { width: 400px; height: 400px; background: rgba(124,58,237,0.12); top: 100px; right: -80px; }
  .lp-orb-3 { width: 300px; height: 300px; background: rgba(245,158,11,0.08); bottom: 0; left: 40%; }

  .lp-hero-inner {
    position: relative; z-index: 1;
    max-width: 760px; margin: 0 auto;
    text-align: center;
  }

  .lp-hero-badge {
    display: inline-flex; align-items: center; gap: 0.5rem;
    background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.25);
    color: #10b981; padding: 0.35rem 0.875rem; border-radius: 20px;
    font-family: 'DM Mono', monospace; font-size: 0.72rem; font-weight: 500;
    letter-spacing: 0.05em; text-transform: uppercase;
    margin-bottom: 2rem;
    animation: fadeUp 0.6s ease both;
  }

  .lp-live-dot {
    width: 7px; height: 7px; border-radius: 50%;
    background: #10b981; display: inline-block;
    animation: pulse 2s ease-in-out infinite;
  }

  @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.5; transform:scale(.8); } }
  @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:none; } }

  .lp-hero-h1 {
    font-family: 'Syne', sans-serif; font-weight: 800;
    font-size: clamp(2.8rem, 6vw, 4.5rem);
    line-height: 1.05; letter-spacing: -0.03em;
    color: var(--lp-text);
    margin-bottom: 1.5rem;
    animation: fadeUp 0.7s 0.1s ease both;
  }
  .lp-hero-h1-accent {
    background: linear-gradient(135deg, #60a5fa 0%, #a78bfa 50%, #f59e0b 100%);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .lp-hero-sub {
    font-family: 'DM Sans', sans-serif; font-size: 1.15rem; font-weight: 400;
    color: var(--lp-muted); max-width: 580px; margin: 0 auto 2.5rem;
    line-height: 1.7;
    animation: fadeUp 0.7s 0.2s ease both;
  }

  .lp-hero-actions {
    display: flex; align-items: center; justify-content: center; gap: 1rem; flex-wrap: wrap;
    margin-bottom: 1rem;
    animation: fadeUp 0.7s 0.3s ease both;
  }

  .lp-hero-note {
    font-family: 'DM Mono', monospace; font-size: 0.72rem; color: var(--lp-muted);
    letter-spacing: 0.03em; margin-bottom: 3rem;
    animation: fadeUp 0.7s 0.35s ease both;
  }

  /* ── TICKER ── */
  .lp-ticker {
    background: rgba(255,255,255,0.03);
    border: 1px solid var(--lp-border2);
    border-radius: 14px; padding: 1rem 1.5rem;
    display: flex; align-items: center; gap: 1.5rem;
    max-width: 680px; margin: 0 auto 4rem;
    animation: fadeUp 0.7s 0.45s ease both;
    backdrop-filter: blur(8px);
  }
  .lp-ticker-label {
    display: flex; align-items: center; gap: 0.4rem;
    font-family: 'DM Mono', monospace; font-size: 0.65rem; font-weight: 500;
    color: #10b981; text-transform: uppercase; letter-spacing: 0.08em;
    white-space: nowrap;
  }
  .lp-ticker-items { display: flex; gap: 1.5rem; flex: 1; justify-content: space-around; flex-wrap: wrap; }
  .lp-ticker-item {
    text-align: center; transition: all 0.3s;
  }
  .lp-ticker-item.flash-up  { background: rgba(16,185,129,0.08); border-radius: 8px; }
  .lp-ticker-item.flash-down{ background: rgba(239,68,68,0.08);  border-radius: 8px; }
  .lp-ticker-sym  { font-family: 'DM Mono', monospace; font-size: 0.65rem; font-weight: 500; color: var(--lp-muted); text-transform: uppercase; margin-bottom: 2px; }
  .lp-ticker-name { font-family: 'DM Sans', sans-serif; font-size: 0.75rem; font-weight: 600; color: var(--lp-text); margin-bottom: 3px; }
  .lp-ticker-price{ font-family: 'DM Mono', monospace; font-size: 1.1rem; font-weight: 700; color: var(--lp-accent2); transition: color 0.3s; }
  .flash-up .lp-ticker-price   { color: #10b981; }
  .flash-down .lp-ticker-price { color: #ef4444; }
  .lp-ticker-unit { font-family: 'DM Mono', monospace; font-size: 0.6rem; color: var(--lp-muted); }

  /* ── HERO MOCKUP ── */
  .lp-hero-mockup {
    position: relative; z-index: 1;
    max-width: 900px; margin: 0 auto;
    background: rgba(13,17,23,0.9);
    border: 1px solid var(--lp-border2);
    border-radius: 16px 16px 0 0;
    overflow: hidden;
    box-shadow: 0 -20px 80px rgba(37,99,235,0.15), 0 0 0 1px rgba(255,255,255,0.05) inset;
    animation: fadeUp 0.8s 0.5s ease both;
  }
  .lp-mockup-bar {
    background: rgba(255,255,255,0.03);
    border-bottom: 1px solid var(--lp-border);
    padding: 0.75rem 1rem;
    display: flex; align-items: center; gap: 0.375rem;
  }
  .lp-mockup-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  .lp-mockup-body { padding: 1.25rem 1.5rem 0; }
  .lp-mock-stats {
    display: grid; grid-template-columns: repeat(4,1fr); gap: 0.75rem; margin-bottom: 1.25rem;
  }
  .lp-mock-stat {
    background: rgba(255,255,255,0.03); border: 1px solid var(--lp-border); border-radius: 8px; padding: 0.75rem;
  }
  .lp-mock-stat-label { font-family: 'DM Mono',monospace; font-size: 0.6rem; color: var(--lp-muted); text-transform: uppercase; margin-bottom: 4px; }
  .lp-mock-stat-val   { font-family: 'DM Mono',monospace; font-size: 1rem; font-weight: 700; color: var(--lp-accent2); }
  .lp-mock-part-header{ font-family: 'DM Sans',sans-serif; font-size: 0.8rem; font-weight: 700; color: var(--lp-muted); margin-bottom: 0.75rem; border-bottom: 1px solid var(--lp-border); padding-bottom: 0.5rem; }
  .lp-mock-row {
    display: grid; grid-template-columns: 70px 1fr 70px 60px 70px 60px;
    gap: 0.5rem; align-items: center;
    padding: 0.5rem 0; border-bottom: 1px solid rgba(255,255,255,0.04);
    font-family: 'DM Mono',monospace; font-size: 0.75rem;
  }
  .lp-mock-id    { color: var(--lp-accent2); font-weight: 600; }
  .lp-mock-name  { color: var(--lp-text); font-weight: 500; font-family: 'DM Sans',sans-serif; }
  .lp-mock-qty   { color: var(--lp-muted); text-align: right; }
  .lp-mock-price { color: var(--lp-muted); text-align: right; }
  .lp-mock-price.live { color: #10b981; }
  .lp-mock-total { color: var(--lp-accent2); font-weight: 700; text-align: right; }
  .lp-mock-live-badge { background: rgba(16,185,129,0.15); color: #10b981; padding: 0.1rem 0.4rem; border-radius: 4px; font-size: 0.6rem; font-weight: 700; text-align: center; }
  .lp-mock-cost-bar {
    display: flex; height: 36px; margin: 1rem -1.5rem 0; border-radius: 0;
    overflow: hidden; font-family: 'DM Mono',monospace; font-size: 0.65rem;
    font-weight: 700; color: rgba(255,255,255,0.8);
  }
  .lp-mock-cost-bar > div {
    display: flex; align-items: center; justify-content: center;
    transition: flex 0.5s ease;
  }

  /* ── PROOF STRIP ── */
  .lp-proof-strip {
    background: rgba(255,255,255,0.02);
    border-top: 1px solid var(--lp-border); border-bottom: 1px solid var(--lp-border);
    padding: 1rem 0; overflow: hidden;
  }
  .lp-proof-inner {
    display: flex; gap: 4rem; padding: 0 4rem; align-items: center;
    animation: marquee 20s linear infinite;
    white-space: nowrap;
  }
  @keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
  .lp-proof-item {
    font-family: 'DM Sans',sans-serif; font-size: 0.8rem; font-weight: 600;
    color: var(--lp-muted); text-transform: uppercase; letter-spacing: 0.08em;
    white-space: nowrap;
  }

  /* ── SECTIONS ── */
  .lp-section { padding: 7rem 2rem; background: #0a0d14; }
  .lp-section-dark { background: var(--lp-bg); }
  .lp-section-inner { max-width: 1200px; margin: 0 auto; }
  .lp-section-label {
    font-family: 'DM Mono',monospace; font-size: 0.72rem; font-weight: 500;
    color: var(--lp-accent2); text-transform: uppercase; letter-spacing: 0.12em;
    margin-bottom: 1rem;
  }
  .lp-label-light { color: rgba(96,165,250,0.7); }
  .lp-section-h2 {
    font-family: 'Syne',sans-serif; font-weight: 800;
    font-size: clamp(2rem, 4vw, 3rem);
    color: var(--lp-text); line-height: 1.1; letter-spacing: -0.02em;
    margin-bottom: 1rem;
  }
  .lp-h2-light { color: var(--lp-text); }
  .lp-section-sub {
    font-family: 'DM Sans',sans-serif; font-size: 1.05rem;
    color: var(--lp-muted); max-width: 540px; line-height: 1.7;
    margin-bottom: 4rem;
  }

  /* ── FEATURES GRID ── */
  .lp-features-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 1.25rem; }
  .lp-feature-card {
    background: rgba(255,255,255,0.025);
    border: 1px solid var(--lp-border);
    border-radius: 16px; padding: 2rem;
    transition: all 0.3s; position: relative; overflow: hidden;
  }
  .lp-feature-card::before {
    content: ''; position: absolute; inset: 0; border-radius: 16px;
    background: linear-gradient(135deg, rgba(59,130,246,0.06) 0%, transparent 60%);
    opacity: 0; transition: opacity 0.3s;
  }
  .lp-feature-card:hover { border-color: rgba(59,130,246,0.3); transform: translateY(-3px); box-shadow: 0 16px 48px rgba(37,99,235,0.12); }
  .lp-feature-card:hover::before { opacity: 1; }
  .lp-feature-icon  { font-size: 2rem; margin-bottom: 0.5rem; }
  .lp-feature-stat  { font-family: 'DM Mono',monospace; font-size: 0.7rem; color: var(--lp-accent2); font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 0.875rem; }
  .lp-feature-title { font-family: 'Syne',sans-serif; font-size: 1.15rem; font-weight: 700; color: var(--lp-text); margin-bottom: 0.75rem; }
  .lp-feature-desc  { font-family: 'DM Sans',sans-serif; font-size: 0.9rem; color: var(--lp-muted); line-height: 1.65; }

  /* ── STEPS ── */
  .lp-steps { display: grid; grid-template-columns: repeat(4,1fr); gap: 2rem; }
  .lp-step { position: relative; }
  .lp-step-connector {
    position: absolute; top: 1.5rem; left: calc(100% - 1rem); right: -1rem; height: 1px;
    background: linear-gradient(90deg, rgba(59,130,246,0.5), transparent);
  }
  .lp-step-num {
    font-family: 'DM Mono',monospace; font-size: 2.5rem; font-weight: 400;
    color: rgba(59,130,246,0.25); line-height: 1; margin-bottom: 1rem;
  }
  .lp-step-title { font-family: 'Syne',sans-serif; font-size: 1rem; font-weight: 700; color: var(--lp-text); margin-bottom: 0.5rem; }
  .lp-step-desc  { font-family: 'DM Sans',sans-serif; font-size: 0.875rem; color: var(--lp-muted); line-height: 1.6; }

  /* ── SPLIT SECTION ── */
  .lp-split { display: grid; grid-template-columns: 1fr 1fr; gap: 5rem; align-items: center; }
  .lp-split-text .lp-section-h2 { font-size: 2.2rem; }

  .lp-cost-row { display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem; }
  .lp-cost-label { font-family: 'DM Sans',sans-serif; font-size: 0.82rem; font-weight: 600; color: var(--lp-muted); min-width: 200px; }
  .lp-cost-bar-wrap { flex: 1; background: rgba(255,255,255,0.05); border-radius: 4px; height: 8px; overflow: hidden; }
  .lp-cost-bar-fill {
    height: 100%; width: 0; background: var(--color);
    border-radius: 4px; transition: width 1.2s cubic-bezier(.22,1,.36,1);
  }
  .revealed .lp-cost-bar-fill { width: var(--w); }
  .lp-cost-pct { font-family: 'DM Mono',monospace; font-size: 0.85rem; font-weight: 700; min-width: 40px; text-align: right; }

  /* ── TESTIMONIALS ── */
  .lp-testimonials { display: grid; grid-template-columns: repeat(3,1fr); gap: 1.5rem; }
  .lp-testimonial {
    background: rgba(255,255,255,0.025); border: 1px solid var(--lp-border);
    border-radius: 16px; padding: 2rem; position: relative;
  }
  .lp-quote-mark { font-family: 'Syne',sans-serif; font-size: 4rem; line-height: 1; color: rgba(59,130,246,0.2); margin-bottom: -0.5rem; }
  .lp-testimonial-text { font-family: 'DM Sans',sans-serif; font-size: 0.925rem; color: var(--lp-muted); line-height: 1.7; margin-bottom: 1.5rem; }
  .lp-testimonial-author { display: flex; align-items: center; gap: 0.875rem; }
  .lp-author-avatar {
    width: 40px; height: 40px; border-radius: 10px;
    background: linear-gradient(135deg, #2563eb, #7c3aed);
    display: flex; align-items: center; justify-content: center;
    font-family: 'DM Sans',sans-serif; font-size: 0.8rem; font-weight: 800; color: #fff;
    flex-shrink: 0;
  }
  .lp-author-name { font-family: 'DM Sans',sans-serif; font-size: 0.875rem; font-weight: 700; color: var(--lp-text); }
  .lp-author-role { font-family: 'DM Mono',monospace; font-size: 0.7rem; color: var(--lp-muted); margin-top: 2px; }

  /* ── PRICING ── */
  .lp-pricing-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 1.5rem; }
  .lp-plan {
    background: rgba(255,255,255,0.025); border: 1px solid var(--lp-border);
    border-radius: 20px; padding: 2rem; position: relative;
    transition: all 0.3s;
  }
  .lp-plan:hover { border-color: var(--lp-border2); transform: translateY(-3px); }
  .lp-plan-featured {
    background: rgba(37,99,235,0.06);
    border-color: rgba(59,130,246,0.4);
    box-shadow: 0 0 0 1px rgba(59,130,246,0.2) inset, 0 24px 64px rgba(37,99,235,0.15);
  }
  .lp-plan-badge {
    position: absolute; top: -13px; left: 50%; transform: translateX(-50%);
    background: #2563eb; color: #fff; padding: 0.25rem 1rem; border-radius: 20px;
    font-family: 'DM Mono',monospace; font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
    white-space: nowrap;
  }
  .lp-plan-name { font-family: 'Syne',sans-serif; font-size: 1.1rem; font-weight: 700; color: var(--lp-text); margin-bottom: 0.75rem; }
  .lp-plan-price { font-family: 'Syne',sans-serif; font-size: 2.5rem; font-weight: 800; color: var(--lp-text); line-height: 1; margin-bottom: 0.75rem; }
  .lp-plan-period { font-family: 'DM Sans',sans-serif; font-size: 0.875rem; font-weight: 400; color: var(--lp-muted); }
  .lp-plan-desc { font-family: 'DM Sans',sans-serif; font-size: 0.875rem; color: var(--lp-muted); line-height: 1.6; }
  .lp-plan-divider { height: 1px; background: var(--lp-border); margin: 1.25rem 0; }
  .lp-plan-features { list-style: none; padding: 0; margin: 0; }
  .lp-plan-features li {
    display: flex; align-items: center; gap: 0.625rem;
    font-family: 'DM Sans',sans-serif; font-size: 0.875rem; color: var(--lp-muted);
    padding: 0.35rem 0;
  }
  .lp-plan-features li svg { color: #10b981; flex-shrink: 0; }

  /* ── CTA ── */
  .lp-cta {
    background: var(--lp-bg); padding: 8rem 2rem;
    text-align: center; position: relative; overflow: hidden;
  }
  .lp-orb-cta1 { width: 500px; height: 500px; background: rgba(37,99,235,0.14); top: -200px; left: -100px; }
  .lp-orb-cta2 { width: 400px; height: 400px; background: rgba(124,58,237,0.1);  bottom: -100px; right: -80px; }
  .lp-cta-inner { position: relative; z-index: 1; max-width: 700px; margin: 0 auto; }
  .lp-cta-h2 {
    font-family: 'Syne',sans-serif; font-weight: 800;
    font-size: clamp(2rem, 4vw, 3.5rem);
    color: var(--lp-text); line-height: 1.1; letter-spacing: -0.02em;
    margin-bottom: 1.25rem;
  }
  .lp-cta-sub { font-family: 'DM Sans',sans-serif; font-size: 1.1rem; color: var(--lp-muted); line-height: 1.7; margin-bottom: 2.5rem; }
  .lp-cta-note { font-family: 'DM Mono',monospace; font-size: 0.72rem; color: var(--lp-muted); margin-top: 1.25rem; letter-spacing: 0.03em; }

  /* ── FOOTER ── */
  .lp-footer { background: #04050a; border-top: 1px solid var(--lp-border); padding: 4rem 2rem 2rem; }
  .lp-footer-inner { max-width: 1200px; margin: 0 auto; display: flex; justify-content: space-between; align-items: flex-start; gap: 4rem; margin-bottom: 3rem; }
  .lp-footer-tagline { font-family: 'DM Sans',sans-serif; font-size: 0.82rem; color: var(--lp-muted); line-height: 1.6; margin-top: 0.875rem; }
  .lp-footer-links { display: flex; gap: 4rem; }
  .lp-footer-col { display: flex; flex-direction: column; gap: 0.625rem; }
  .lp-footer-col-title { font-family: 'DM Sans',sans-serif; font-size: 0.75rem; font-weight: 700; color: var(--lp-text); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.25rem; }
  .lp-footer-col a { font-family: 'DM Sans',sans-serif; font-size: 0.875rem; color: var(--lp-muted); text-decoration: none; transition: color 0.2s; }
  .lp-footer-col a:hover { color: var(--lp-text); }
  .lp-footer-bottom { max-width: 1200px; margin: 0 auto; padding-top: 2rem; border-top: 1px solid var(--lp-border); font-family: 'DM Mono',monospace; font-size: 0.72rem; color: var(--lp-muted); }

  /* ── RESPONSIVE ── */
  @media (max-width: 1024px) {
    .lp-features-grid { grid-template-columns: repeat(2,1fr); }
    .lp-steps { grid-template-columns: repeat(2,1fr); }
    .lp-split { grid-template-columns: 1fr; gap: 3rem; }
    .lp-testimonials { grid-template-columns: 1fr; }
    .lp-pricing-grid { grid-template-columns: 1fr; max-width: 480px; margin: 0 auto; }
    .lp-step-connector { display: none !important; }
  }
  @media (max-width: 768px) {
    .lp-nav-links { display: none; }
    .lp-hero { padding: 100px 1.25rem 0; }
    .lp-features-grid { grid-template-columns: 1fr; }
    .lp-steps { grid-template-columns: 1fr; }
    .lp-ticker { flex-direction: column; gap: 1rem; }
    .lp-hero-mockup { display: none; }
    .lp-section { padding: 5rem 1.25rem; }
    .lp-footer-inner { flex-direction: column; gap: 2rem; }
    .lp-mock-stats { grid-template-columns: repeat(2,1fr); }
    .lp-cost-label { min-width: 140px; font-size: 0.75rem; }
  }
`;
