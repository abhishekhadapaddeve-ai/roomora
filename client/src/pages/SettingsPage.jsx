import { useState } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Reveal from '../components/Reveal';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    city: user?.city || '',
    seekerType: user?.seekerType || 'student',
    institutionOrWorkplace: user?.institutionOrWorkplace || '',
    bio: user?.bio || '',
    phone: user?.phone || '',
    showProfilePublicly: user?.showProfilePublicly ?? true,
    allowDirectContact: user?.allowDirectContact ?? false
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(form)
      });
      setUser(data.user);
      showToast('Profile and privacy settings saved.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDeletion = async () => {
    try {
      const data = await apiRequest('/auth/request-deletion', {
        method: 'POST',
        body: JSON.stringify({ reason: 'User initiated deletion request from settings' })
      });
      setUser(data.user);
      showToast(data.message, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelDeletion = async () => {
    try {
      const data = await apiRequest('/auth/cancel-deletion', { method: 'POST' });
      setUser(data.user);
      showToast(data.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="container page-shell">
      <div style={{ maxWidth: 740, margin: '0 auto', display: 'grid', gap: 22 }}>
        <Reveal>
          <div>
            <h1 style={{ marginBottom: 4 }}>Profile & Privacy Settings</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Manage your Roomora profile details, contact privacy defaults, and account controls.
            </p>
          </div>
        </Reveal>

        <Reveal delay={80}>
          <form onSubmit={handleSave} className="card card-padded form-grid">
          <div className="field">
            <label htmlFor="s-name">Full Name</label>
            <input
              id="s-name"
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="s-city">City</label>
            <input
              id="s-city"
              className="input"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>

          {user?.role === 'seeker' && (
            <div className="field">
              <label htmlFor="s-type">Seeker Account Type</label>
              <select
                id="s-type"
                className="select"
                value={form.seekerType}
                onChange={(e) => setForm({ ...form, seekerType: e.target.value })}
              >
                <option value="student">Student</option>
                <option value="professional">Working Professional</option>
              </select>
            </div>
          )}

          <div className="field">
            <label htmlFor="s-org">College / Workplace</label>
            <input
              id="s-org"
              className="input"
              value={form.institutionOrWorkplace}
              onChange={(e) => setForm({ ...form, institutionOrWorkplace: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="s-phone">Phone Number (Private by default)</label>
            <input
              id="s-phone"
              className="input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="field full">
            <label htmlFor="s-bio">Short Bio</label>
            <textarea
              id="s-bio"
              rows={3}
              className="textarea"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>

          <div className="field full" style={{ paddingTop: 8, borderTop: '1px solid var(--border-subtle)', gap: 10 }}>
            <strong>Privacy Controls</strong>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
              <input
                type="checkbox"
                checked={form.showProfilePublicly}
                onChange={(e) => setForm({ ...form, showProfilePublicly: e.target.checked })}
              />
              Display my first/display name and city on listings or enquiries
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
              <input
                type="checkbox"
                checked={form.allowDirectContact}
                onChange={(e) => setForm({ ...form, allowDirectContact: e.target.checked })}
              />
              Allow sharing my phone/email on listings where I explicitly enable “Show contact details”
            </label>
          </div>

          <div className="field full">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
          </form>
        </Reveal>

        <Reveal delay={140}>
        <div className="card card-padded" style={{ borderColor: 'rgba(185, 28, 28, 0.25)' }}>
          <h3 style={{ color: 'var(--danger)' }}>Account Deletion Request</h3>
          {user?.deletionRequested ? (
            <>
              <div className="notice notice-warm" style={{ marginBottom: 12 }}>
                Your account deletion request is pending administrator review.
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCancelDeletion}>
                Cancel Deletion Request
              </button>
            </>
          ) : (
            <>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Requesting deletion flags your account for administrator deactivation and removal of
                active listings.
              </p>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleRequestDeletion}>
                Request Account Deletion
              </button>
            </>
          )}
        </div>
        </Reveal>
      </div>
    </div>
  );
}
