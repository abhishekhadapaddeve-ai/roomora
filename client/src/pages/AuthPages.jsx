import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShieldCheck, Lock, MapPin, Calculator, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import Reveal from '../components/Reveal';

function AuthVisualPanel() {
  return (
    <div className="auth-visual" aria-hidden="true">
      <div style={{ position: 'relative', marginBottom: 'auto' }}>
        <span className="badge" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', backdropFilter: 'blur(6px)' }}>
          Roomora — Find Your Space. Find Your People.
        </span>
      </div>
      <h2>Rooms near your college. Homes near your work.</h2>
      <p>
        One account for searching, saving, comparing, and messaging — with your exact address and
        contact details kept private by default.
      </p>
      <ul>
        <li>
          <ShieldCheck size={17} /> Role-based dashboards for seekers, owners, and admins
        </li>
        <li>
          <MapPin size={17} /> Search by campus, workplace, budget, and facilities
        </li>
        <li>
          <Calculator size={17} /> Split rent and bills with roommates in ₹
        </li>
        <li>
          <Sparkles size={17} /> AI assistant grounded in real listings only
        </li>
      </ul>
    </div>
  );
}

export function SignInPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetNotice, setResetNotice] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`, 'success');
      const fallback =
        user.role === 'admin' ? '/admin' : user.role === 'owner' ? '/owner' : '/seeker';
      navigate(location.state?.from || fallback, { replace: true });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      setResetNotice(data.message);
      if (data.devResetToken) {
        setResetToken(data.devResetToken);
      }
      showToast('Password reset token prepared.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCompleteReset = async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      showToast(data.message, 'success');
      setResetMode(false);
      setEmail(resetEmail);
      setPassword('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="container page-shell">
      <Reveal>
        <div className="auth-shell">
          <AuthVisualPanel />
          <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <h1 style={{ fontSize: '1.65rem', marginBottom: 6 }}>
              {resetMode ? 'Reset Your Password' : 'Sign In to Roomora'}
            </h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: 0, fontSize: '0.92rem' }}>
              {resetMode
                ? 'Request a reset token for your account email, then choose a new password.'
                : 'Access your saved rooms, inbox, owner studio, or admin dashboard.'}
            </p>

            {!resetMode ? (
              <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
                <div className="field">
                  <label htmlFor="signin-email">Email Address</label>
                  <input
                    id="signin-email"
                    type="email"
                    className="input"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="signin-pass">Password</label>
                  <input
                    id="signin-pass"
                    type="password"
                    className="input"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <Lock size={16} /> {submitting ? 'Signing in...' : 'Sign In'}
                </button>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: 0 }}
                    onClick={() => setResetMode(true)}
                  >
                    Forgot password?
                  </button>
                  <Link to="/register">Need an account? Register</Link>
                </div>
              </form>
            ) : (
              <div style={{ display: 'grid', gap: 16 }}>
                <form onSubmit={handleRequestReset} style={{ display: 'grid', gap: 10 }}>
                  <div className="field">
                    <label htmlFor="reset-email">Account Email</label>
                    <input
                      id="reset-email"
                      type="email"
                      className="input"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-secondary btn-sm">
                    1. Request Reset Token
                  </button>
                </form>

                {resetNotice && <div className="notice notice-info">{resetNotice}</div>}

                <form onSubmit={handleCompleteReset} style={{ display: 'grid', gap: 10 }}>
                  <div className="field">
                    <label htmlFor="reset-token">Reset Token</label>
                    <input
                      id="reset-token"
                      className="input"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="reset-new-pass">New Password (min 8 chars)</label>
                    <input
                      id="reset-new-pass"
                      type="password"
                      className="input"
                      minLength={8}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">
                    2. Update Password
                  </button>
                </form>

                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setResetMode(false)}>
                  Back to Sign In
                </button>
              </div>
            )}
          </div>
        </div>
      </Reveal>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'seeker',
    seekerType: 'student',
    city: '',
    institutionOrWorkplace: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await register(form);
      showToast('Account created! Welcome to Roomora.', 'success');
      navigate(user.role === 'owner' ? '/owner' : '/seeker', { replace: true });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-shell">
      <Reveal>
        <div className="auth-shell">
          <AuthVisualPanel />
          <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <h1 style={{ fontSize: '1.65rem', marginBottom: 6 }}>Create Your Roomora Account</h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: 0, fontSize: '0.92rem' }}>
              Choose whether you are searching for a room or listing accommodation as an owner.
              Administrator accounts are created by the platform operator only.
            </p>

            <form onSubmit={handleSubmit} className="form-grid">
              <div className="field full">
                <label>I am joining as a:</label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${form.role === 'seeker' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1 }}
                    onClick={() => setForm({ ...form, role: 'seeker' })}
                  >
                    Room Seeker
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${form.role === 'owner' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1 }}
                    onClick={() => setForm({ ...form, role: 'owner' })}
                  >
                    Room Owner / Host
                  </button>
                </div>
              </div>

              {form.role === 'seeker' && (
                <div className="field full">
                  <label htmlFor="reg-seeker-type">Seeker Category</label>
                  <select
                    id="reg-seeker-type"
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
                <label htmlFor="reg-name">Full Name</label>
                <input
                  id="reg-name"
                  className="input"
                  autoComplete="name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="reg-email">Email Address</label>
                <input
                  id="reg-email"
                  type="email"
                  className="input"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="reg-city">City</label>
                <input
                  id="reg-city"
                  className="input"
                  placeholder="e.g. Bengaluru, Pune"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="reg-org">
                  {form.role === 'owner' ? 'Neighbourhood / Area' : 'College or Workplace'}
                </label>
                <input
                  id="reg-org"
                  className="input"
                  placeholder={form.role === 'owner' ? 'e.g. Koramangala' : 'e.g. Christ University'}
                  value={form.institutionOrWorkplace}
                  onChange={(e) => setForm({ ...form, institutionOrWorkplace: e.target.value })}
                />
              </div>

              <div className="field full">
                <label htmlFor="reg-pass">Password (minimum 8 characters)</label>
                <input
                  id="reg-pass"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              <div className="field full">
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating Account...' : 'Create Account'}
                </button>
              </div>
            </form>

            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 0 }}>
              Already have an account? <Link to="/signin">Sign in here</Link>.
            </p>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
