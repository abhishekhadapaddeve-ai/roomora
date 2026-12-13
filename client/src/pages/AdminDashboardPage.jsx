import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, CheckCircle2, EyeOff, FileText, Users, History, Home } from 'lucide-react';
import { apiRequest, getToken } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDateTime } from '../lib/format';
import Reveal from '../components/Reveal';

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('listings');
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [reasonDrafts, setReasonDrafts] = useState({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [st, ls, rp, us, vr, au] = await Promise.all([
        apiRequest('/admin/stats'),
        apiRequest('/admin/listings'),
        apiRequest('/admin/reports'),
        apiRequest('/admin/users'),
        apiRequest('/admin/verifications'),
        apiRequest('/admin/audit-logs')
      ]);
      setStats(st);
      setListings(ls.listings || []);
      setReports(rp.reports || []);
      setUsers(us.users || []);
      setVerifications(vr.verifications || []);
      setAuditLogs(au.logs || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const moderateListing = async (id, status) => {
    const reason = reasonDrafts[id] || (status === 'approved' ? 'Approved after admin review' : '');
    if ((status === 'hidden' || status === 'rejected') && reason.trim().length < 4) {
      showToast('Please enter a short moderation reason first.', 'error');
      return;
    }
    try {
      await apiRequest(`/admin/listings/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason })
      });
      showToast(`Listing marked as ${status}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateReport = async (id, status) => {
    const resolutionNote = reasonDrafts[`rep-${id}`] || `Marked ${status} by administrator`;
    try {
      await apiRequest(`/admin/reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNote })
      });
      showToast(`Report ${status}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleUserActive = async (u) => {
    try {
      await apiRequest(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          isActive: !u.is_active,
          reason: u.is_active ? 'Account deactivated by admin' : 'Account restored by admin'
        })
      });
      showToast(`User ${u.is_active ? 'deactivated' : 'activated'}.`, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const reviewVerification = async (id, status) => {
    const reviewNote = reasonDrafts[`ver-${id}`] || `Verification ${status} after document check`;
    try {
      await apiRequest(`/admin/verifications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reviewNote })
      });
      showToast(`Verification request ${status}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openVerificationDoc = async (id) => {
    try {
      const resp = await fetch(`/api/admin/verifications/${id}/document`, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      if (!resp.ok) throw new Error('Unable to load document');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="container page-shell">
      <Reveal>
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ marginBottom: 4 }}>Administrator Moderation Console</h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          Review listings, handle user reports, verify owners, manage accounts, and audit moderation actions.
        </p>
      </div>
      </Reveal>

      {stats && (
        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <div className="stat-card">
            <div className="stat-value">{stats.openReports}</div>
            <div className="stat-label">Open / In-Review Reports</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.pendingVerifications}</div>
            <div className="stat-label">Pending Owner Verifications</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.deletionRequests}</div>
            <div className="stat-label">Account Deletion Requests</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.totalConversations}</div>
            <div className="stat-label">Enquiry Conversations</div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        <button type="button" className={`btn btn-sm ${tab === 'listings' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('listings')}>
          <Home size={14} /> Listings ({listings.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'reports' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('reports')}>
          <ShieldAlert size={14} /> Reports ({reports.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'users' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('users')}>
          <Users size={14} /> Users ({users.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'verifications' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('verifications')}>
          <FileText size={14} /> Verifications ({verifications.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'audit' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('audit')}>
          <History size={14} /> Audit History ({auditLogs.length})
        </button>
      </div>

      {loading ? (
        <div className="card card-padded">Loading admin workspace...</div>
      ) : (
        <div className="card table-wrap">
          {tab === 'listings' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Listing</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Reason / Note</th>
                  <th>Moderation Actions</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <Link to={`/rooms/${l.id}`} style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {l.title}
                      </Link>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {l.locality}, {l.city} • {formatINR(l.rent_monthly)}
                        {l.open_reports > 0 && (
                          <span className="badge badge-danger" style={{ marginLeft: 6 }}>
                            {l.open_reports} open report(s)
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      {l.owner_name}
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{l.owner_email}</div>
                    </td>
                    <td>
                      <span className={`badge ${l.moderation_status === 'approved' ? 'badge-success' : 'badge-danger'}`}>
                        {l.moderation_status}
                      </span>
                      {l.moderation_reason && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                          {l.moderation_reason}
                        </div>
                      )}
                    </td>
                    <td>
                      <input
                        className="input"
                        style={{ minWidth: 180, padding: '6px 10px' }}
                        placeholder="Reason (required to hide/reject)"
                        value={reasonDrafts[l.id] || ''}
                        onChange={(e) => setReasonDrafts({ ...reasonDrafts, [l.id]: e.target.value })}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {l.moderation_status !== 'approved' && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => moderateListing(l.id, 'approved')}>
                            <CheckCircle2 size={13} /> Approve / Restore
                          </button>
                        )}
                        {l.moderation_status !== 'hidden' && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => moderateListing(l.id, 'hidden')}>
                            <EyeOff size={13} /> Hide
                          </button>
                        )}
                        {l.moderation_status !== 'rejected' && (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => moderateListing(l.id, 'rejected')}>
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'reports' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Target</th>
                  <th>Reason & Details</th>
                  <th>Reporter</th>
                  <th>Status & Note</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="badge badge-neutral">{r.target_type}</span>
                      <div style={{ fontWeight: 600, marginTop: 4 }}>{r.targetSummary}</div>
                    </td>
                    <td>
                      <strong>{r.reason}</strong>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{r.details}</div>
                    </td>
                    <td>
                      {r.reporter_name}
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{formatDateTime(r.created_at)}</div>
                    </td>
                    <td>
                      <span className={`badge ${r.status === 'open' ? 'badge-danger' : r.status === 'in_review' ? 'badge-warning' : 'badge-success'}`}>
                        {r.status}
                      </span>
                      <input
                        className="input"
                        style={{ marginTop: 6, padding: '6px 10px' }}
                        placeholder="Resolution note..."
                        value={reasonDrafts[`rep-${r.id}`] ?? r.resolution_note ?? ''}
                        onChange={(e) => setReasonDrafts({ ...reasonDrafts, [`rep-${r.id}`]: e.target.value })}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateReport(r.id, 'in_review')}>
                          Mark In Review
                        </button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => updateReport(r.id, 'resolved')}>
                          Resolve
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => updateReport(r.id, 'dismissed')}>
                          Dismiss
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'users' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Deletion Request</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{u.email} • {u.city || '—'}</div>
                    </td>
                    <td>
                      <span className="badge badge-teal">{u.role}</span>
                      {u.listing_count > 0 && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                          {u.listing_count} listing(s)
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                        {u.is_active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td>
                      {u.deletion_requested ? (
                        <span className="badge badge-warning">Requested</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>None</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-primary'}`}
                        onClick={() => toggleUserActive(u)}
                      >
                        {u.is_active ? 'Deactivate Account' : 'Restore Account'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'verifications' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Owner</th>
                  <th>Document Type & Notes</th>
                  <th>Status</th>
                  <th>Review Note</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {verifications.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.owner_name}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{v.owner_email}</div>
                    </td>
                    <td>
                      <strong>{v.document_type}</strong>
                      <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>{v.notes}</div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: 6 }}
                        onClick={() => openVerificationDoc(v.id)}
                      >
                        Inspect Private Document
                      </button>
                    </td>
                    <td>
                      <span className={`badge ${v.status === 'approved' ? 'badge-success' : v.status === 'rejected' ? 'badge-danger' : 'badge-warning'}`}>
                        {v.status}
                      </span>
                    </td>
                    <td>
                      <input
                        className="input"
                        style={{ padding: '6px 10px' }}
                        placeholder="Review note..."
                        value={reasonDrafts[`ver-${v.id}`] ?? v.review_note ?? ''}
                        onChange={(e) => setReasonDrafts({ ...reasonDrafts, [`ver-${v.id}`]: e.target.value })}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => reviewVerification(v.id, 'approved')}>
                          Approve
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => reviewVerification(v.id, 'rejected')}>
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'audit' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{formatDateTime(a.created_at)}</td>
                    <td>{a.actor_name} ({a.actor_role})</td>
                    <td><span className="badge badge-navy">{a.action}</span></td>
                    <td style={{ fontSize: '0.82rem' }}>{a.target_type}: {a.target_id}</td>
                    <td>{a.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
