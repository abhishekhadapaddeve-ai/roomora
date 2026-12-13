import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Edit3,
  Trash2,
  PauseCircle,
  PlayCircle,
  EyeOff,
  Upload,
  ShieldCheck,
  MessageSquare,
  Star,
  X
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, roomTypeLabel } from '../lib/format';
import Reveal from '../components/Reveal';

const ALL_FACILITIES = ['Wi-Fi', 'Kitchen', 'Laundry', 'Parking', 'AC', 'Attached Bathroom'];
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_MB = 5;

const emptyForm = {
  title: '',
  description: '',
  rentMonthly: '',
  securityDeposit: '',
  city: '',
  locality: '',
  nearbyLandmarks: '',
  collegeArea: '',
  workplaceArea: '',
  roomType: 'private',
  furnishing: 'furnished',
  tenantSuitability: 'any',
  genderPreference: 'any',
  availableBeds: 1,
  totalOccupancy: 1,
  facilities: ['Wi-Fi'],
  availableFrom: new Date().toISOString().slice(0, 10),
  showContactDetails: false,
  contactNote: ''
};

export default function OwnerDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [listings, setListings] = useState([]);
  const [stats, setStats] = useState({ totalListings: 0, availableListings: 0, totalViews: 0, totalSaves: 0, totalEnquiries: 0 });
  const [loading, setLoading] = useState(true);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [existingPhotos, setExistingPhotos] = useState([]);
  const [saving, setSaving] = useState(false);

  const [verifStatus, setVerifStatus] = useState(null);
  const [verifDocType, setVerifDocType] = useState('Government Photo ID + Utility Bill');
  const [verifNotes, setVerifNotes] = useState('');
  const [verifFile, setVerifFile] = useState(null);
  const [submittingVerif, setSubmittingVerif] = useState(false);

  const loadOwnerData = useCallback(async () => {
    try {
      const [listData, verData] = await Promise.all([
        apiRequest('/listings/owner/mine'),
        apiRequest('/verification/my-status')
      ]);
      setListings(listData.listings || []);
      setStats(listData.stats || {});
      setVerifStatus(verData);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOwnerData();
  }, [loadOwnerData]);

  useEffect(() => {
    const urls = selectedFiles.map((f) => URL.createObjectURL(f));
    setPreviewUrls(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [selectedFiles]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setExistingPhotos([]);
    setSelectedFiles([]);
    setEditorOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description,
      rentMonthly: item.rentMonthly,
      securityDeposit: item.securityDeposit,
      city: item.city,
      locality: item.locality,
      nearbyLandmarks: item.nearbyLandmarks || '',
      collegeArea: item.collegeArea || '',
      workplaceArea: item.workplaceArea || '',
      roomType: item.roomType,
      furnishing: item.furnishing,
      tenantSuitability: item.tenantSuitability,
      genderPreference: item.genderPreference,
      availableBeds: item.availableBeds,
      totalOccupancy: item.totalOccupancy,
      facilities: item.facilities || [],
      availableFrom: item.availableFrom || new Date().toISOString().slice(0, 10),
      showContactDetails: Boolean(item.showContactDetails),
      contactNote: item.contactNote || ''
    });
    setExistingPhotos(item.photos || []);
    setSelectedFiles([]);
    setEditorOpen(true);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    const valid = [];
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        showToast(`"${file.name}" rejected: only JPG, PNG, and WebP images are allowed.`, 'error');
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        showToast(`"${file.name}" exceeds the ${MAX_MB} MB size limit.`, 'error');
        continue;
      }
      valid.push(file);
    }
    setSelectedFiles((prev) => [...prev, ...valid].slice(0, 6));
  };

  const handleSaveListing = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let targetId = editingId;
      if (editingId) {
        await apiRequest(`/listings/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(form)
        });
      } else {
        const created = await apiRequest('/listings', {
          method: 'POST',
          body: JSON.stringify(form)
        });
        targetId = created.listing.id;
      }

      if (selectedFiles.length > 0 && targetId) {
        const fd = new FormData();
        selectedFiles.forEach((f) => fd.append('photos', f));
        await apiRequest(`/listings/${targetId}/photos`, {
          method: 'POST',
          body: fd
        });
      }

      showToast(editingId ? 'Listing updated!' : 'New room listing published!', 'success');
      setEditorOpen(false);
      setSelectedFiles([]);
      await loadOwnerData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (listingId, availabilityStatus) => {
    try {
      await apiRequest(`/listings/${listingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ availabilityStatus })
      });
      showToast(`Listing marked as ${availabilityStatus}.`, 'info');
      loadOwnerData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteListing = async (listingId) => {
    if (!window.confirm('Delete this listing permanently?')) return;
    try {
      await apiRequest(`/listings/${listingId}`, { method: 'DELETE' });
      showToast('Listing deleted.', 'info');
      loadOwnerData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSetCover = async (photoId) => {
    if (!editingId) return;
    try {
      await apiRequest(`/listings/${editingId}/photos/${photoId}/cover`, { method: 'PATCH' });
      setExistingPhotos((prev) => prev.map((p) => ({ ...p, isCover: p.id === photoId })));
      showToast('Cover photo updated.', 'success');
      loadOwnerData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (!editingId) return;
    try {
      await apiRequest(`/listings/${editingId}/photos/${photoId}`, { method: 'DELETE' });
      setExistingPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showToast('Photo removed.', 'info');
      loadOwnerData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();
    if (!verifFile) {
      showToast('Please select a verification document (JPG, PNG, WebP, or PDF).', 'error');
      return;
    }
    setSubmittingVerif(true);
    try {
      const fd = new FormData();
      fd.append('documentType', verifDocType);
      fd.append('notes', verifNotes);
      fd.append('document', verifFile);
      const res = await apiRequest('/verification/request', { method: 'POST', body: fd });
      showToast(res.message, 'success');
      setVerifFile(null);
      setVerifNotes('');
      loadOwnerData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingVerif(false);
    }
  };

  const toggleFacility = (fac) => {
    setForm((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(fac)
        ? prev.facilities.filter((f) => f !== fac)
        : [...prev.facilities, fac]
    }));
  };

  return (
    <div className="container page-shell">
      <Reveal>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 style={{ marginBottom: 4 }}>Owner Studio — {user?.name}</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Publish rooms, upload photographs, manage availability, and reply to seeker enquiries.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/inbox" className="btn btn-secondary btn-sm">
            <MessageSquare size={15} /> Enquiries ({stats.totalEnquiries || 0})
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <Plus size={16} /> Add New Listing
          </button>
        </div>
      </div>
      </Reveal>

      {/* Owner Statistics */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-value">{stats.totalListings || 0}</div>
          <div className="stat-label">Total Listings ({stats.availableListings || 0} available)</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.totalViews || 0}</div>
          <div className="stat-label">Listing Page Views</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.totalSaves || 0}</div>
          <div className="stat-label">Saved by Seekers</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.totalEnquiries || 0}</div>
          <div className="stat-label">Enquiry Threads</div>
        </div>
      </div>

      {/* Create / Edit Modal or Inline Panel */}
      {editorOpen && (
        <div className="card card-padded" style={{ marginBottom: 26, border: '2px solid var(--accent-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>{editingId ? 'Edit Room Listing' : 'Publish a New Room Listing'}</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditorOpen(false)}>
              <X size={18} /> Close
            </button>
          </div>

          <div className="notice notice-info" style={{ marginBottom: 16 }}>
            <strong>Privacy & Storage Note:</strong> Provide only locality and nearby landmarks (no
            exact street/flat numbers). Room photos are stored locally in development mode (`STORAGE_MODE=local`);
            Cloudinary credentials are optional.
          </div>

          <form onSubmit={handleSaveListing} className="form-grid">
            <div className="field full">
              <label htmlFor="l-title">Listing Title</label>
              <input
                id="l-title"
                className="input"
                required
                minLength={6}
                placeholder="e.g. Sunlit Furnished Private Room near Christ University"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-rent">Monthly Rent (₹)</label>
              <input
                id="l-rent"
                type="number"
                min="500"
                required
                className="input"
                value={form.rentMonthly}
                onChange={(e) => setForm({ ...form, rentMonthly: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-deposit">Security Deposit (₹)</label>
              <input
                id="l-deposit"
                type="number"
                min="0"
                required
                className="input"
                value={form.securityDeposit}
                onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-city">City</label>
              <input
                id="l-city"
                className="input"
                required
                placeholder="Bengaluru, Pune, Delhi..."
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-locality">Locality / Neighbourhood (Approximate)</label>
              <input
                id="l-locality"
                className="input"
                required
                placeholder="e.g. Koramangala 4th Block"
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
              />
            </div>

            <div className="field full">
              <label htmlFor="l-landmarks">Nearby Landmarks</label>
              <input
                id="l-landmarks"
                className="input"
                placeholder="e.g. 5 mins walk from Metro station"
                value={form.nearbyLandmarks}
                onChange={(e) => setForm({ ...form, nearbyLandmarks: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-college">Nearby College / University Area</label>
              <input
                id="l-college"
                className="input"
                placeholder="Optional"
                value={form.collegeArea}
                onChange={(e) => setForm({ ...form, collegeArea: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-workplace">Nearby Workplace / Tech Park Area</label>
              <input
                id="l-workplace"
                className="input"
                placeholder="Optional"
                value={form.workplaceArea}
                onChange={(e) => setForm({ ...form, workplaceArea: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-type">Room Type</label>
              <select id="l-type" className="select" value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value })}>
                <option value="private">Private Room</option>
                <option value="shared">Shared Room</option>
                <option value="pg">Paying Guest (PG)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="l-furnishing">Furnishing</label>
              <select id="l-furnishing" className="select" value={form.furnishing} onChange={(e) => setForm({ ...form, furnishing: e.target.value })}>
                <option value="furnished">Furnished</option>
                <option value="semi-furnished">Semi-Furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="l-suit">Tenant Suitability</label>
              <select id="l-suit" className="select" value={form.tenantSuitability} onChange={(e) => setForm({ ...form, tenantSuitability: e.target.value })}>
                <option value="any">Students & Professionals</option>
                <option value="students">Students Preferred</option>
                <option value="professionals">Working Professionals Preferred</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="l-avail-date">Available From</label>
              <input
                id="l-avail-date"
                type="date"
                className="input"
                value={form.availableFrom}
                onChange={(e) => setForm({ ...form, availableFrom: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-beds">Available Beds</label>
              <input
                id="l-beds"
                type="number"
                min="1"
                max="12"
                className="input"
                value={form.availableBeds}
                onChange={(e) => setForm({ ...form, availableBeds: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="l-occ">Total Room Occupancy</label>
              <input
                id="l-occ"
                type="number"
                min="1"
                max="12"
                className="input"
                value={form.totalOccupancy}
                onChange={(e) => setForm({ ...form, totalOccupancy: e.target.value })}
              />
            </div>

            <div className="field full">
              <label>Facilities</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {ALL_FACILITIES.map((fac) => {
                  const active = form.facilities.includes(fac);
                  return (
                    <button
                      key={fac}
                      type="button"
                      className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => toggleFacility(fac)}
                    >
                      {fac}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field full">
              <label htmlFor="l-desc">Detailed Description</label>
              <textarea
                id="l-desc"
                rows={4}
                required
                minLength={20}
                className="textarea"
                placeholder="Describe room sunlight, rules, utility sharing, transit access..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="field full">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={form.showContactDetails}
                  onChange={(e) => setForm({ ...form, showContactDetails: e.target.checked })}
                />
                Show my contact details on this listing (requires direct contact enabled in Settings)
              </label>
            </div>

            {form.showContactDetails && (
              <div className="field full">
                <label htmlFor="l-contact-note">Preferred Contact Hours / Note</label>
                <input
                  id="l-contact-note"
                  className="input"
                  placeholder="e.g. Call 10 AM – 7 PM or message via Roomora inbox"
                  value={form.contactNote}
                  onChange={(e) => setForm({ ...form, contactNote: e.target.value })}
                />
              </div>
            )}

            {/* Existing Photos Management */}
            {existingPhotos.length > 0 && (
              <div className="field full">
                <label>Uploaded Photographs</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {existingPhotos.map((p) => (
                    <div key={p.id} className="card" style={{ width: 140, padding: 6 }}>
                      <img src={p.url} alt="" style={{ width: '100%', height: 84, objectFit: 'cover', borderRadius: 6 }} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, gap: 4 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${p.isCover ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ padding: '3px 6px', fontSize: '0.72rem' }}
                          onClick={() => handleSetCover(p.id)}
                          disabled={p.isCover}
                        >
                          <Star size={11} /> {p.isCover ? 'Cover' : 'Set Cover'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '3px 6px', color: 'var(--danger)' }}
                          onClick={() => handleDeletePhoto(p.id)}
                          aria-label="Delete photo"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* New Photo Upload + Previews */}
            <div className="field full">
              <label htmlFor="l-photos">Upload Room Photographs (JPG, PNG, WebP — max 5 MB each, up to 6)</label>
              <input
                id="l-photos"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
              />
              {previewUrls.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
                  {previewUrls.map((url, idx) => (
                    <div key={url} style={{ position: 'relative', width: 110, height: 78 }}>
                      <img src={url} alt={`Preview ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} />
                      <button
                        type="button"
                        onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                        style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          background: 'rgba(19,34,56,0.8)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '50%',
                          width: 22,
                          height: 22,
                          cursor: 'pointer'
                        }}
                        aria-label="Remove selected photo"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="field full" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexDirection: 'row' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditorOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Upload size={16} /> {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Listing'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Owner Listings Table */}
      <div className="card" style={{ marginBottom: 28, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>My Room Listings</h2>
        </div>

        {loading ? (
          <div className="card-padded">Loading your listings...</div>
        ) : listings.length === 0 ? (
          <div className="card-padded">
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              You haven’t published any rooms yet. Click <strong>Add New Listing</strong> above to get started.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Listing</th>
                  <th>Rent</th>
                  <th>Status</th>
                  <th>Stats</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link to={`/rooms/${item.id}`} style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {item.title}
                      </Link>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {item.locality}, {item.city} • {roomTypeLabel(item.roomType)}
                      </div>
                      {item.moderationStatus !== 'approved' && (
                        <div className="badge badge-danger" style={{ marginTop: 4 }}>
                          Moderation: {item.moderationStatus} {item.moderationReason ? `(${item.moderationReason})` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong style={{ fontFamily: 'var(--font-mono)' }}>{formatINR(item.rentMonthly)}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.availabilityStatus === 'available'
                            ? 'badge-success'
                            : item.availabilityStatus === 'paused'
                            ? 'badge-warning'
                            : 'badge-neutral'
                        }`}
                      >
                        {item.availabilityStatus}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                      {item.viewsCount} views • {item.savesCount} saves • {item.enquiriesCount} enquiries
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(item)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        {item.availabilityStatus === 'available' ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleStatusChange(item.id, 'paused')}
                          >
                            <PauseCircle size={13} /> Pause
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleStatusChange(item.id, 'available')}
                          >
                            <PlayCircle size={13} /> Mark Available
                          </button>
                        )}
                        {item.availabilityStatus !== 'unavailable' && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleStatusChange(item.id, 'unavailable')}
                          >
                            <EyeOff size={13} /> Unavailable
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => handleDeleteListing(item.id)}
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Owner Verification Request */}
      <div className="card card-padded">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            <ShieldCheck size={19} style={{ verticalAlign: 'middle', color: 'var(--accent-primary)' }} /> Owner Verification
          </h2>
          {verifStatus?.ownerVerified ? (
            <span className="badge badge-teal">Verified Host</span>
          ) : (
            <span className="badge badge-neutral">Not Verified Yet</span>
          )}
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: 0 }}>
          Submitted documents are stored in restricted non-public storage and reviewed solely by
          administrators. Document numbers and files are never shown publicly. Verification is not a
          guarantee of safety.
        </p>

        {verifStatus?.latestRequest && (
          <div className="notice notice-info" style={{ marginBottom: 14 }}>
            Latest request ({verifStatus.latestRequest.document_type}):{' '}
            <strong>{verifStatus.latestRequest.status.toUpperCase()}</strong>
            {verifStatus.latestRequest.review_note ? ` — ${verifStatus.latestRequest.review_note}` : ''}
          </div>
        )}

        {!verifStatus?.ownerVerified && verifStatus?.latestRequest?.status !== 'pending' && (
          <form onSubmit={handleVerificationSubmit} className="form-grid">
            <div className="field">
              <label htmlFor="v-type">Document Type</label>
              <select
                id="v-type"
                className="select"
                value={verifDocType}
                onChange={(e) => setVerifDocType(e.target.value)}
              >
                <option value="Government Photo ID + Utility Bill">Government Photo ID + Utility Bill</option>
                <option value="Rental / Ownership Agreement">Rental / Ownership Agreement</option>
                <option value="Property Tax / Society Receipt">Property Tax / Society Receipt</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="v-file">Document File (JPG, PNG, WebP, or PDF, max 5 MB)</label>
              <input
                id="v-file"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                onChange={(e) => setVerifFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="field full">
              <label htmlFor="v-notes">Notes for Moderator (optional)</label>
              <input
                id="v-notes"
                className="input"
                placeholder="e.g. Utility bill matches Koramangala property locality"
                value={verifNotes}
                onChange={(e) => setVerifNotes(e.target.value)}
              />
            </div>
            <div className="field full">
              <button type="submit" className="btn btn-primary btn-sm" style={{ width: 'fit-content' }} disabled={submittingVerif}>
                {submittingVerif ? 'Uploading Securely...' : 'Submit Verification Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
