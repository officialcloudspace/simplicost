// =============================================================
// Versions Page
// =============================================================
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { versionsApi, orgApi, userApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Card, PageHeader, Badge, Button, Skeleton, EmptyState, Modal, Input, Select } from '../components/ui';
import toast from 'react-hot-toast';

export function Versions() {
  const { currentOrg } = useAuth();
  const [versions, setVersions] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [restoring, setRestoring] = useState(null);

  useEffect(() => {
    if (!currentOrg) return;
    versionsApi.listOrgAll().then(r => setVersions(r.data.data))
      .catch(() => toast.error('Failed to load versions'))
      .finally(() => setLoading(false));
  }, [currentOrg]);

  const restore = async (v) => {
    if (!window.confirm(`Restore ${v.part.partNumber} to ${v.tag}? This will replace the current BOM and routing.`)) return;
    setRestoring(v.id);
    try {
      await versionsApi.restore(v.partId, v.id);
      toast.success(`Restored to ${v.tag}`);
    } catch { toast.error('Restore failed'); }
    finally { setRestoring(null); }
  };

  const timeAgo = (d) => {
    const diff = Date.now() - new Date(d);
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
    return `${Math.floor(diff/86400000)}d ago`;
  };

  return (
    <div className="page-enter">
      <PageHeader title="Version History" subtitle={`All saved snapshots in ${currentOrg?.name}`} />
      {loading ? (
        Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} height={110} style={{ marginBottom: 12 }} />)
      ) : versions.length === 0 ? (
        <EmptyState icon={<span style={{ fontSize: 28 }}>🕐</span>} title="No versions saved" desc="Open the Cost Simulator, configure a part, and click Save Version to create a snapshot." />
      ) : (
        <div style={{ position: 'relative', paddingLeft: '1.5rem' }}>
          <div style={{ position: 'absolute', left: '0.5rem', top: 0, bottom: 0, width: 1, background: 'var(--border)' }} />
          {versions.map(v => (
            <div key={v.id} style={{ position: 'relative', marginBottom: '0.875rem' }}>
              <div style={{ position: 'absolute', left: '-1.5rem', top: '1.25rem', width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)', border: '2px solid var(--surface)', boxShadow: '0 0 0 3px var(--accent-light)' }} />
              <Card>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontFamily: 'DM Mono', fontWeight: 800, color: 'var(--accent)', fontSize: '0.9rem' }}>{v.part?.partNumber}</span>
                    <Badge color="blue">{v.tag}</Badge>
                    <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{v.part?.name}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{timeAgo(v.createdAt)}</span>
                    <Button variant="secondary" size="sm" disabled={restoring === v.id} onClick={() => restore(v)}>
                      {restoring === v.id ? 'Restoring…' : 'Restore'}
                    </Button>
                  </div>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                  {v.note} · by <strong>{v.savedByUser?.name}</strong>
                </div>
                <div style={{ display: 'flex', gap: '2rem' }}>
                  {[['RM Cost', v.rmCost], ['Processing', v.processingCost], ['Total CoP', v.totalCost]].map(([label, val]) => (
                    <div key={label}>
                      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{label}</div>
                      <div style={{ fontFamily: 'DM Mono', fontWeight: 700, fontSize: '0.95rem' }}>${parseFloat(val).toFixed(2)}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Team Page
// =============================================================

export function Team() {
  const { currentOrg, orgs, user, switchOrg, isAdmin, refreshOrgs } = useAuth();
  const [members,  setMembers]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole,  setInviteRole]  = useState('MEMBER');
  const [inviting,    setInviting]    = useState(false);

  useEffect(() => {
    if (!currentOrg) return;
    orgApi.getMembers(currentOrg.id).then(r => setMembers(r.data.data))
      .finally(() => setLoading(false));
  }, [currentOrg]);

  const sendInvite = async () => {
    if (!inviteEmail) return;
    setInviting(true);
    try {
      await orgApi.invite(currentOrg.id, { email: inviteEmail, role: inviteRole });
      toast.success(`Invite sent to ${inviteEmail}`);
      setInviteOpen(false); setInviteEmail(''); setInviteRole('MEMBER');
    } catch { toast.error('Invite failed'); }
    finally { setInviting(false); }
  };

  const avatarColors = ['#2563eb','#059669','#d97706','#7c3aed','#0891b2'];
  const roleColors   = { OWNER: 'amber', ADMIN: 'purple', MEMBER: 'blue', SUPER_ADMIN: 'red' };

  return (
    <div className="page-enter">
      <PageHeader title="Team" subtitle={`${currentOrg?.name} · ${members.length} member${members.length !== 1 ? 's' : ''}`}
        actions={isAdmin && <Button onClick={() => setInviteOpen(true)}>+ Invite Member</Button>} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '1.5rem' }}>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: '1.25rem' }}>Members</div>
          {loading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} height={60} style={{ marginBottom: 8 }} />) :
            members.map((m, i) => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', padding: '0.875rem 1rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', marginBottom: 8 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: avatarColors[i % avatarColors.length], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 800, color: '#fff', flexShrink: 0 }}>
                  {m.avatarInitials}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{m.name}{m.id === user?.id ? ' (You)' : ''}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{m.email}</div>
                </div>
                <Badge color={roleColors[m.role] || 'blue'}>{m.role}</Badge>
              </div>
            ))}
        </Card>

        <div>
          <Card style={{ marginBottom: '1rem' }}>
            <div style={{ fontWeight: 700, marginBottom: '1rem' }}>Organizations</div>
            {orgs.map(({ org, role }) => (
              <div key={org.id} onClick={() => switchOrg(org.id)} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', background: org.id === currentOrg?.id ? 'var(--accent-light)' : 'var(--surface2)', border: `1px solid ${org.id === currentOrg?.id ? 'rgba(37,99,235,0.2)' : 'var(--border)'}`, borderRadius: 'var(--radius)', marginBottom: 8, cursor: 'pointer', transition: 'all var(--transition)' }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 800, color: '#fff' }}>{org.shortName}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{org.name}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{role} · {org.plan}</div>
                </div>
                {org.id === currentOrg?.id && <Badge color="green">Active</Badge>}
              </div>
            ))}
          </Card>

          <Card>
            <div style={{ fontWeight: 700, marginBottom: '1rem' }}>Roles</div>
            {[['Owner', 'Full access · manage billing'], ['Admin', 'Manage users + data'], ['Member', 'View & edit parts']].map(([r, d]) => (
              <div key={r} style={{ padding: '0.75rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.2rem' }}>{r}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{d}</div>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member">
        <Input label="Email Address" type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="colleague@company.com" />
        <Select label="Role" value={inviteRole} onChange={e => setInviteRole(e.target.value)}>
          <option value="MEMBER">Member</option>
          <option value="ADMIN">Admin</option>
        </Select>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
          <Button variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button>
          <Button disabled={inviting} onClick={sendInvite}>{inviting ? 'Sending…' : 'Send Invite'}</Button>
        </div>
      </Modal>
    </div>
  );
}

// =============================================================
// Settings Page
// =============================================================

export function Settings() {
  const { user, currentOrg, orgRole, isOwner, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });

  const saveName = async () => {
    setSaving(true);
    try { await userApi.updateProfile({ name }); toast.success('Profile saved'); }
    catch {} finally { setSaving(false); }
  };

  const changePassword = async () => {
    if (pwForm.newPassword.length < 8) { toast.error('New password min 8 chars'); return; }
    try { await userApi.changePassword(pwForm); toast.success('Password changed — please log in again'); logout(); }
    catch {}
  };

  const plans = [
    { id: 'FREE',       name: 'Free',       price: '$0/mo',   features: ['5 parts', '1 user', 'Basic analytics', 'CSV export'] },
    { id: 'PRO',        name: 'Pro',        price: '$49/mo',  features: ['100 parts', '10 users', 'Full analytics', 'Version history', 'Export'] },
    { id: 'ENTERPRISE', name: 'Enterprise', price: '$199/mo', features: ['Unlimited parts', 'Unlimited users', 'SSO', 'Priority support'] },
  ];

  return (
    <div className="page-enter">
      <PageHeader title="Settings" subtitle="Account & organization configuration" />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: '1.25rem' }}>Profile</div>
          <Input label="Full Name" value={name} onChange={e => setName(e.target.value)} />
          <Input label="Email" value={user?.email} disabled style={{ background: 'var(--surface2)', color: 'var(--text-muted)' }} />
          <Button disabled={saving} onClick={saveName} style={{ marginBottom: '1.5rem' }}>{saving ? 'Saving…' : 'Save Profile'}</Button>
          <div style={{ height: 1, background: 'var(--border)', margin: '1rem 0' }} />
          <div style={{ fontWeight: 700, marginBottom: '1rem', fontSize: '0.9rem' }}>Change Password</div>
          <Input label="Current Password" type="password" value={pwForm.currentPassword} onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))} />
          <Input label="New Password" type="password" value={pwForm.newPassword} onChange={e => setPwForm(f => ({ ...f, newPassword: e.target.value }))} />
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <Button onClick={changePassword}>Update Password</Button>
            <Button variant="danger" onClick={logout}>Sign Out</Button>
          </div>
        </Card>

        <Card>
          <div style={{ fontWeight: 700, marginBottom: '1.25rem' }}>Organization</div>
          <Input label="Organization Name" value={currentOrg?.name} disabled={!isOwner} style={!isOwner ? { background: 'var(--surface2)' } : {}} />
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Current Plan</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.7rem 0.875rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8 }}>
              <Badge color={currentOrg?.plan === 'ENTERPRISE' ? 'amber' : currentOrg?.plan === 'PRO' ? 'purple' : 'gray'}>{currentOrg?.plan}</Badge>
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{currentOrg?.name}</span>
            </div>
          </div>
          <div style={{ fontWeight: 700, marginBottom: '0.75rem', fontSize: '0.9rem' }}>Your Role</div>
          <Badge color="blue">{orgRole}</Badge>
        </Card>
      </div>

      <Card>
        <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Subscription Plans</div>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>Upgrade anytime — connect Stripe in production</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
          {plans.map(p => (
            <div key={p.id} style={{ padding: '1.5rem', border: `2px solid ${p.id === currentOrg?.plan ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 'var(--radius-lg)', background: p.id === currentOrg?.plan ? 'var(--accent-light)' : 'var(--surface2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 800, fontSize: '1rem' }}>{p.name}</span>
                {p.id === currentOrg?.plan && <Badge color="blue">Current</Badge>}
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent)', marginBottom: '1rem' }}>{p.price}</div>
              {p.features.map(f => <div key={f} style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><span style={{ color: 'var(--green)' }}>✓</span>{f}</div>)}
              {p.id !== currentOrg?.plan && (
                <Button style={{ marginTop: '1rem', width: '100%', justifyContent: 'center' }} onClick={() => toast.info('Connect Stripe to enable billing')}>Upgrade</Button>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// =============================================================
// InvitePage
// =============================================================
export function InvitePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { token } = useParams();
  const [loading, setLoading] = useState(false);

  const accept = async () => {
    if (!user) { navigate(`/register`); return; }
    setLoading(true);
    try { await orgApi.acceptInvite(token); toast.success('Joined organization!'); navigate('/'); }
    catch { toast.error('Invite invalid or expired'); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <Card style={{ maxWidth: 400, width: '100%', textAlign: 'center' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🎉</div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.5rem' }}>You're invited!</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>You've been invited to join an organization on SimpliCost.</p>
        <Button onClick={accept} disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
          {loading ? 'Joining…' : user ? 'Accept Invite' : 'Sign up to Accept'}
        </Button>
      </Card>
    </div>
  );
}

// =============================================================
// NotFound
// =============================================================
export function NotFound() {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div style={{ fontSize: '5rem', fontWeight: 800, color: 'var(--accent)', fontFamily: 'DM Mono' }}>404</div>
      <div style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>Page not found</div>
      <div style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>The page you're looking for doesn't exist.</div>
      <Button onClick={() => navigate('/')}>Back to Dashboard</Button>
    </div>
  );
}


