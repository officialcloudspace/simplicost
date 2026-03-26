import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button, Input, Select } from '../components/ui';
import toast from 'react-hot-toast';

export default function AuthPage({ mode = 'login' }) {
  const [tab,    setTab]    = useState(mode);
  const [loading, setLoading] = useState(false);
  const [errors,  setErrors]  = useState({});
  const { login, register } = useAuth();
  const navigate = useNavigate();

  // Login form
  const [loginForm, setLoginForm] = useState({ email: 'arjun@simplicost.com', password: 'Password123!' });

  // Register form
  const [regForm, setRegForm] = useState({ name: '', email: '', password: '', orgAction: 'create', orgName: '', joinOrgId: '' });

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      await login(loginForm.email, loginForm.password);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed';
      setErrors({ general: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!regForm.name.trim())  errs.name = 'Name is required';
    if (!regForm.email.trim()) errs.email = 'Email is required';
    if (regForm.password.length < 8) errs.password = 'Min 8 characters';
    if (regForm.orgAction === 'create' && !regForm.orgName.trim()) errs.orgName = 'Organization name required';
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      const payload = {
        name:     regForm.name.trim(),
        email:    regForm.email.trim(),
        password: regForm.password,
        ...(regForm.orgAction === 'create'
          ? { orgName: regForm.orgName.trim() }
          : { joinOrgId: regForm.joinOrgId }
        ),
      };
      await register(payload);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed';
      setErrors({ general: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={S.page}>
      {/* Background grid pattern */}
      <div style={S.bgPattern} />

      <div style={S.card}>
        {/* Logo */}
        <div style={S.logo}>
          <div style={S.logoIcon}>
            <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5">
              <rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
              <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
            </svg>
          </div>
          <div>
            <div style={S.logoName}>SIMPLICOST</div>
            <div style={S.logoSub}>Enterprise Cost Intelligence</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={S.tabs}>
          {['login', 'register'].map(t => (
            <button key={t} style={{ ...S.tabBtn, ...(tab === t ? S.tabBtnActive : {}) }} onClick={() => { setTab(t); setErrors({}); }}>
              {t === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          ))}
        </div>

        {/* Error banner */}
        {errors.general && (
          <div style={S.errorBanner}>{errors.general}</div>
        )}

        {/* Login form */}
        {tab === 'login' && (
          <form onSubmit={handleLogin}>
            <AuthField label="Email Address">
              <input style={S.input} type="email" placeholder="you@company.com" value={loginForm.email}
                onChange={e => setLoginForm(f => ({ ...f, email: e.target.value }))} autoFocus />
            </AuthField>
            <AuthField label="Password">
              <input style={S.input} type="password" placeholder="••••••••" value={loginForm.password}
                onChange={e => setLoginForm(f => ({ ...f, password: e.target.value }))} />
            </AuthField>
            <button type="submit" disabled={loading} style={S.submitBtn}>
              {loading ? 'Signing in…' : 'Sign In to SimpliCost'}
            </button>
            <div style={S.divider}>— Demo accounts —</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              {[
                { label: 'Admin Login',  email: 'arjun@simplicost.com' },
                { label: 'Member Login', email: 'priya@simplicost.com' },
              ].map(d => (
                <button key={d.email} type="button" style={{ ...S.submitBtn, marginTop: 0, background: 'rgba(255,255,255,0.1)', fontSize: '0.78rem', padding: '0.6rem' }}
                  onClick={() => { setLoginForm({ email: d.email, password: 'Password123!' }); }}>
                  {d.label}
                </button>
              ))}
            </div>
          </form>
        )}

        {/* Register form */}
        {tab === 'register' && (
          <form onSubmit={handleRegister}>
            <AuthField label="Full Name" error={errors.name}>
              <input style={{ ...S.input, ...(errors.name ? S.inputError : {}) }} type="text" placeholder="John Smith"
                value={regForm.name} onChange={e => setRegForm(f => ({ ...f, name: e.target.value }))} autoFocus />
            </AuthField>
            <AuthField label="Work Email" error={errors.email}>
              <input style={{ ...S.input, ...(errors.email ? S.inputError : {}) }} type="email" placeholder="you@company.com"
                value={regForm.email} onChange={e => setRegForm(f => ({ ...f, email: e.target.value }))} />
            </AuthField>
            <AuthField label="Password" error={errors.password}>
              <input style={{ ...S.input, ...(errors.password ? S.inputError : {}) }} type="password" placeholder="Min 8 characters"
                value={regForm.password} onChange={e => setRegForm(f => ({ ...f, password: e.target.value }))} />
            </AuthField>
            <AuthField label="Organization">
              <select style={S.input} value={regForm.orgAction} onChange={e => setRegForm(f => ({ ...f, orgAction: e.target.value }))}>
                <option value="create">Create new organization</option>
              </select>
            </AuthField>
            {regForm.orgAction === 'create' && (
              <AuthField label="Organization Name" error={errors.orgName}>
                <input style={{ ...S.input, ...(errors.orgName ? S.inputError : {}) }} type="text" placeholder="Acme Manufacturing Co."
                  value={regForm.orgName} onChange={e => setRegForm(f => ({ ...f, orgName: e.target.value }))} />
              </AuthField>
            )}
            <button type="submit" disabled={loading} style={S.submitBtn}>
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

const AuthField = ({ label, children, error }) => (
  <div style={{ marginBottom: '1rem' }}>
    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'rgba(255,255,255,0.6)', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</label>
    {children}
    {error && <div style={{ fontSize: '0.73rem', color: '#fca5a5', marginTop: '0.25rem', fontWeight: 500 }}>{error}</div>}
  </div>
);

const S = {
  page:        { minHeight: '100vh', background: 'linear-gradient(145deg, #0d1526 0%, #1a2d5a 50%, #0f1f3d 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  bgPattern:   { position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(37,99,235,0.12) 1px, transparent 0)', backgroundSize: '48px 48px', pointerEvents: 'none' },
  card:        { position: 'relative', zIndex: 1, background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 24, padding: '3rem', width: 460, boxShadow: '0 32px 80px rgba(0,0,0,0.4)' },
  logo:        { display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2.5rem' },
  logoIcon:    { background: 'var(--accent)', borderRadius: 12, padding: '0.6rem', boxShadow: '0 8px 24px rgba(37,99,235,0.4)' },
  logoName:    { fontSize: '1.6rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' },
  logoSub:     { fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase' },
  tabs:        { display: 'flex', background: 'rgba(255,255,255,0.06)', borderRadius: 10, padding: 4, marginBottom: '2rem' },
  tabBtn:      { flex: 1, padding: '0.65rem', border: 'none', borderRadius: 8, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', fontSize: '0.875rem', fontWeight: 600, transition: 'all var(--transition)', background: 'transparent', color: 'rgba(255,255,255,0.5)' },
  tabBtnActive:{ background: 'var(--accent)', color: '#fff', boxShadow: '0 4px 12px rgba(37,99,235,0.35)' },
  input:       { width: '100%', padding: '0.8rem 1rem', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#fff', fontFamily: 'DM Sans, sans-serif', fontSize: '0.9rem', outline: 'none', transition: 'all var(--transition)' },
  inputError:  { borderColor: 'rgba(220,38,38,0.6)', background: 'rgba(220,38,38,0.08)' },
  errorBanner: { background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 8, padding: '0.75rem 1rem', color: '#fca5a5', fontSize: '0.85rem', fontWeight: 500, marginBottom: '1rem' },
  submitBtn:   { width: '100%', padding: '0.9rem', marginTop: '1.5rem', background: 'var(--accent)', border: 'none', borderRadius: 12, color: '#fff', fontFamily: 'DM Sans, sans-serif', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', boxShadow: '0 8px 24px rgba(37,99,235,0.4)', transition: 'all var(--transition)' },
  divider:     { textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: '0.8rem', margin: '1rem 0', fontWeight: 500 },
};
