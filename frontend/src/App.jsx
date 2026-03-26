import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout    from './layouts/AppLayout';
import LandingPage  from './pages/LandingPage';
import AuthPage     from './pages/AuthPage';
import Dashboard    from './pages/Dashboard';
import Simulator    from './pages/Simulator';
import Analytics    from './pages/Analytics';
import Versions     from './pages/Versions';
import Team         from './pages/Team';
import Settings     from './pages/Settings';
import InvitePage   from './pages/InvitePage';
import NotFound     from './pages/NotFound';

// ── Full-page spinner shown during initial auth check ────────
const FullPageSpinner = () => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    height: '100vh', background: '#07090f',
  }}>
    <div style={{
      width: 40, height: 40,
      border: '3px solid rgba(255,255,255,0.1)',
      borderTopColor: '#3b82f6',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite',
    }} />
  </div>
);

// ── Protected route — redirects to /login if not authed ──────
const Protected = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  if (!user)   return <Navigate to="/login" replace />;
  return children;
};

// ── Public-only route — redirects to /dashboard if authed ───
const PublicOnly = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  if (user)    return <Navigate to="/dashboard" replace />;
  return children;
};

const AppRoutes = () => (
  <Routes>
    {/* ── Landing page (public, root) ── */}
    <Route path="/" element={<PublicOnly><LandingPage /></PublicOnly>} />

    {/* ── Auth pages (public only) ── */}
    <Route path="/login"    element={<PublicOnly><AuthPage mode="login" /></PublicOnly>} />
    <Route path="/register" element={<PublicOnly><AuthPage mode="register" /></PublicOnly>} />

    {/* ── Invite (semi-public — works logged in or out) ── */}
    <Route path="/invite/:token" element={<InvitePage />} />

    {/* ── App shell (protected) — all nested routes share layout ── */}
    <Route path="/dashboard" element={<Protected><AppLayout /></Protected>}>
      <Route index                 element={<Dashboard />} />
    </Route>

    {/* Separate top-level app routes so URLs are clean (/simulator, /analytics…) */}
    <Route path="/" element={<Protected><AppLayout /></Protected>}>
      <Route path="simulator"  element={<Simulator />} />
      <Route path="analytics"  element={<Analytics />} />
      <Route path="versions"   element={<Versions />} />
      <Route path="team"       element={<Team />} />
      <Route path="settings"   element={<Settings />} />
    </Route>

    <Route path="*" element={<NotFound />} />
  </Routes>
);

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
