// =============================================================
// AuthContext — Global auth + org state
// =============================================================

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { authApi, orgApi } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user,       setUser]       = useState(null);
  const [orgs,       setOrgs]       = useState([]);   // [{ org, role }]
  const [currentOrg, setCurrentOrg] = useState(null);
  const [orgRole,    setOrgRole]    = useState(null);
  const [loading,    setLoading]    = useState(true);  // initial auth check

  // ── Bootstrap: check stored tokens on mount ─────────────────
  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem('accessToken');
      if (!token) { setLoading(false); return; }

      try {
        const { data } = await authApi.me();
        setUser(data.data.user);
        setOrgs(data.data.orgs);

        // Restore last org or default to first
        const savedOrgId = localStorage.getItem('currentOrgId');
        const match = data.data.orgs.find(o => o.org.id === savedOrgId) || data.data.orgs[0];
        if (match) {
          setCurrentOrg(match.org);
          setOrgRole(match.role);
          localStorage.setItem('currentOrgId', match.org.id);
        }
      } catch {
        // Token invalid — clear
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('currentOrgId');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // ── Login ────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const { data } = await authApi.login({ email, password });
    const { accessToken, refreshToken, user, orgs: userOrgs, currentOrg: defaultOrg, orgRole: defaultRole } = data.data;

    localStorage.setItem('accessToken',  accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    localStorage.setItem('currentOrgId', defaultOrg.id);

    setUser(user);
    setOrgs(userOrgs);
    setCurrentOrg(defaultOrg);
    setOrgRole(defaultRole);

    toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
    return data.data;
  }, []);

  // ── Register ─────────────────────────────────────────────────
  const register = useCallback(async (formData) => {
    const { data } = await authApi.register(formData);
    const { accessToken, refreshToken, user, org, orgRole: role } = data.data;

    localStorage.setItem('accessToken',  accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    localStorage.setItem('currentOrgId', org.id);

    setUser(user);
    setOrgs([{ org, role }]);
    setCurrentOrg(org);
    setOrgRole(role);

    toast.success('Account created!');
    return data.data;
  }, []);

  // ── Logout ───────────────────────────────────────────────────
  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    try { await authApi.logout(refreshToken); } catch {}

    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('currentOrgId');

    setUser(null);
    setOrgs([]);
    setCurrentOrg(null);
    setOrgRole(null);

    toast.success('Signed out');
  }, []);

  // ── Switch org ───────────────────────────────────────────────
  const switchOrg = useCallback((orgId) => {
    const match = orgs.find(o => o.org.id === orgId);
    if (!match) return;

    localStorage.setItem('currentOrgId', orgId);
    setCurrentOrg(match.org);
    setOrgRole(match.role);
    toast.success(`Switched to ${match.org.name}`);
  }, [orgs]);

  // ── Refresh org data (after member invite etc.) ──────────────
  const refreshOrgs = useCallback(async () => {
    try {
      const { data } = await orgApi.getMyOrgs();
      const fresh = data.data;
      setOrgs(fresh);
      const match = fresh.find(o => o.org.id === currentOrg?.id);
      if (match) { setCurrentOrg(match.org); setOrgRole(match.role); }
    } catch {}
  }, [currentOrg]);

  // ── Feature flag helper ──────────────────────────────────────
  const hasFeature = useCallback((flag) => {
    return !!currentOrg?.featureFlags?.[flag];
  }, [currentOrg]);

  // ── Role helpers ─────────────────────────────────────────────
  const isOwner = orgRole === 'OWNER' || user?.platformRole === 'SUPER_ADMIN';
  const isAdmin = isOwner || orgRole === 'ADMIN';

  const value = {
    user, orgs, currentOrg, orgRole,
    loading, isOwner, isAdmin,
    login, register, logout,
    switchOrg, refreshOrgs, hasFeature,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
