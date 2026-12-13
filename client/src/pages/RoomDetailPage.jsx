import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Heart,
  GitCompare,
  Flag,
  MapPin,
  ShieldCheck,
  Calendar,
  Users,
  Send,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Phone,
  Mail,
  GraduationCap,
  Briefcase
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';
import { useToast } from '../context/ToastContext';
import {
  formatINR,
  roomTypeLabel,
  furnishingLabel,
  suitabilityLabel,
  formatDateShort
} from '../lib/format';
import ApproxMapCard from '../components/ApproxMapCard';
import ListingCard from '../components/ListingCard';
import Reveal from '../components/Reveal';

const REPORT_REASONS = [
  'Inaccurate details',
  'Duplicate content',
  'Suspicious payment request',
  'Unavailable room still listed',
  'Other concern'
];

export default function RoomDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { compareIds, toggleCompare } = useCompare();
  const { showToast } = useToast();

  const [listing, setListing] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [mapsEnabled, setMapsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [enquiryText, setEnquiryText] = useState('');
  const [sendingEnquiry, setSendingEnquiry] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setActivePhotoIdx(0);
    apiRequest(`/listings/${id}`)
      .then((data) => {
        if (!active) return;
        setListing(data.listing);
        setSimilar(data.similarListings || []);
        setMapsEnabled(data.mapsEnabled);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight' && listing?.photos?.length) {
        setActivePhotoIdx((idx) => (idx + 1) % listing.photos.length);
      }
      if (e.key === 'ArrowLeft' && listing?.photos?.length) {
        setActivePhotoIdx((idx) => (idx - 1 + listing.photos.length) % listing.photos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, listing]);

  const handleToggleSave = async () => {
    if (!user) {
      showToast('Please sign in to save rooms.', 'info');
      navigate('/signin');
      return;
    }
    try {
      if (listing.isSaved) {
        await apiRequest(`/favourites/${listing.id}`, { method: 'DELETE' });
        setListing((prev) => ({ ...prev, isSaved: false }));
        showToast('Removed from saved rooms.', 'info');
      } else {
        await apiRequest(`/favourites/${listing.id}`, { method: 'POST' });
        setListing((prev) => ({ ...prev, isSaved: true }));
        showToast('Saved to your favourites!', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSendEnquiry = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to send an enquiry to the owner.', 'info');
      navigate('/signin');
      return;
    }
    if (enquiryText.trim().length < 5) {
      showToast('Please write at least 5 characters in your enquiry.', 'error');
      return;
    }
    setSendingEnquiry(true);
    try {
      const res = await apiRequest('/enquiries/conversations', {
        method: 'POST',
        body: JSON.stringify({ listingId: listing.id, message: enquiryText })
      });
      showToast('Enquiry sent via Roomora In-App Inbox!', 'success');
      navigate(`/inbox?conversation=${res.conversationId}`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingEnquiry(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to report a listing.', 'info');
      navigate('/signin');
      return;
    }
    setSubmittingReport(true);
    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'listing',
          targetId: listing.id,
          reason: reportReason,
          details: reportDetails
        })
      });
      showToast('Report submitted for admin review.', 'success');
      setReportOpen(false);
      setReportDetails('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-shell">
        <div className="card card-padded">Loading room details...</div>
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="container page-shell">
        <div className="card card-padded">
          <h2>Room Not Available</h2>
          <p style={{ color: 'var(--text-secondary)' }}>{error || 'Listing could not be found.'}</p>
          <Link to="/browse" className="btn btn-primary btn-sm">
            Back to Browse Rooms
          </Link>
        </div>
      </div>
    );
  }

  const photos = listing.photos || [];
  const activePhoto = photos[activePhotoIdx] || null;
  const isCompared = compareIds.includes(listing.id);

  return (
    <div className="container page-shell">
      <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <Link to="/browse" className="btn btn-ghost btn-sm">
          <ChevronLeft size={16} /> Back to Browse
        </Link>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleToggleSave}>
            <Heart size={15} fill={listing.isSaved ? 'var(--accent-warm)' : 'none'} color={listing.isSaved ? 'var(--accent-warm)' : 'currentColor'} />
            {listing.isSaved ? 'Saved' : 'Save Room'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${isCompared ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => toggleCompare(listing.id)}
          >
            <GitCompare size={15} /> {isCompared ? 'In Comparison' : 'Compare'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReportOpen(true)}>
            <Flag size={15} /> Report Listing
          </button>
        </div>
      </div>

      {/* Gallery */}
      <Reveal>
      <div className="card" style={{ overflow: 'hidden', marginBottom: 24 }}>
        <div style={{ position: 'relative', height: 'clamp(260px, 44vw, 440px)', background: 'var(--bg-subtle)' }}>
          {activePhoto ? (
            <img
              src={activePhoto.url}
              alt={`${listing.title} photo ${activePhotoIdx + 1}`}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}>
              No photographs uploaded for this listing.
            </div>
          )}

          {photos.length > 0 && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="btn btn-secondary btn-sm"
              style={{ position: 'absolute', right: 14, bottom: 14 }}
              aria-label="Open full-screen image viewer"
            >
              <Maximize2 size={15} /> Full-Screen View
            </button>
          )}
        </div>

        {photos.length > 1 && (
          <div style={{ display: 'flex', gap: 10, padding: 12, overflowX: 'auto', background: 'var(--bg-elevated)' }}>
            {photos.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePhotoIdx(idx)}
                style={{
                  border: idx === activePhotoIdx ? '2px solid var(--accent-primary)' : '2px solid transparent',
                  borderRadius: 8,
                  padding: 0,
                  overflow: 'hidden',
                  width: 92,
                  height: 62,
                  flexShrink: 0,
                  cursor: 'pointer'
                }}
                aria-label={`View photo ${idx + 1}`}
              >
                <img src={p.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </button>
            ))}
          </div>
        )}
      </div>
      </Reveal>

      {/* Main Content Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 24, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card card-padded">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <span className="badge badge-navy">{roomTypeLabel(listing.roomType)}</span>
              <span className="badge badge-teal">{furnishingLabel(listing.furnishing)}</span>
              <span className={`badge ${listing.availabilityStatus === 'available' ? 'badge-success' : 'badge-warning'}`}>
                {listing.availabilityStatus.toUpperCase()}
              </span>
            </div>

            <h1 style={{ fontSize: 'clamp(1.45rem, 2.6vw, 2rem)', marginBottom: 10 }}>{listing.title}</h1>

            <p style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', marginBottom: 16 }}>
              <MapPin size={16} color="var(--accent-primary)" />
              <strong>
                {listing.locality}, {listing.city}
              </strong>
              {listing.nearbyLandmarks ? ` — ${listing.nearbyLandmarks}` : ''}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 12,
                padding: 14,
                background: 'var(--bg-subtle)',
                borderRadius: 'var(--radius-md)',
                marginBottom: 18
              }}
            >
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>MONTHLY RENT</div>
                <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '1.2rem' }}>{formatINR(listing.rentMonthly)}</strong>
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>SECURITY DEPOSIT</div>
                <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '1.2rem' }}>{formatINR(listing.securityDeposit)}</strong>
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>BEDS / OCCUPANCY</div>
                <strong>
                  <Users size={14} style={{ verticalAlign: 'middle' }} /> {listing.availableBeds} of {listing.totalOccupancy} open
                </strong>
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>AVAILABLE FROM</div>
                <strong>
                  <Calendar size={14} style={{ verticalAlign: 'middle' }} /> {formatDateShort(listing.availableFrom)}
                </strong>
              </div>
            </div>

            <h3>About This Room</h3>
            <p style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>{listing.description}</p>

            <div style={{ display: 'grid', gap: 8, marginTop: 16, fontSize: '0.9rem' }}>
              <div>
                <strong>Tenant Suitability:</strong> {suitabilityLabel(listing.tenantSuitability)}
                {listing.genderPreference !== 'any' ? ` (${listing.genderPreference} preferred)` : ''}
              </div>
              {listing.collegeArea && (
                <div>
                  <GraduationCap size={15} style={{ verticalAlign: 'middle', color: 'var(--accent-primary)' }} />{' '}
                  <strong>Nearby College/University:</strong> {listing.collegeArea}
                </div>
              )}
              {listing.workplaceArea && (
                <div>
                  <Briefcase size={15} style={{ verticalAlign: 'middle', color: 'var(--accent-primary)' }} />{' '}
                  <strong>Nearby Workplace/Hub:</strong> {listing.workplaceArea}
                </div>
              )}
            </div>

            <h3 style={{ marginTop: 22, marginBottom: 10 }}>Included Facilities</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(listing.facilities || []).length > 0 ? (
                listing.facilities.map((fac) => (
                  <span key={fac} className="badge badge-teal">
                    {fac}
                  </span>
                ))
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>No specific facilities listed.</span>
              )}
            </div>
          </div>

          <ApproxMapCard listing={listing} mapsEnabled={mapsEnabled} />
        </div>

        {/* Right Sidebar: Owner & Enquiry */}
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card card-padded">
            <h3 style={{ marginBottom: 12 }}>Room Owner</h3>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
              <div>
                <strong style={{ fontSize: '1.05rem' }}>{listing.owner?.name}</strong>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>{listing.owner?.city}</div>
              </div>
              {listing.owner?.verified && (
                <span className="badge badge-teal">
                  <ShieldCheck size={14} /> Verified Host
                </span>
              )}
            </div>

            {listing.owner?.verified && (
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 0 }}>
                Verification indicates an administrator reviewed submitted documents; it is not a guarantee of safety.
              </p>
            )}

            {listing.showContactDetails && (listing.owner?.phone || listing.owner?.email || listing.contactNote) ? (
              <div className="notice notice-info" style={{ marginBottom: 14 }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>Owner Contact Preferences</strong>
                {listing.owner?.phone && (
                  <div style={{ fontSize: '0.85rem' }}>
                    <Phone size={13} style={{ verticalAlign: 'middle' }} /> {listing.owner.phone}
                  </div>
                )}
                {listing.owner?.email && (
                  <div style={{ fontSize: '0.85rem' }}>
                    <Mail size={13} style={{ verticalAlign: 'middle' }} /> {listing.owner.email}
                  </div>
                )}
                {listing.contactNote && <div style={{ fontSize: '0.82rem', marginTop: 4 }}>{listing.contactNote}</div>}
              </div>
            ) : (
              <div className="notice" style={{ marginBottom: 14 }}>
                Owner keeps direct phone/email private. Use the Roomora enquiry box below to message securely.
              </div>
            )}

            {user?.id === listing.ownerId ? (
              <Link to="/owner" className="btn btn-secondary" style={{ width: '100%' }}>
                Manage This Listing in Owner Studio
              </Link>
            ) : (
              <form onSubmit={handleSendEnquiry} style={{ display: 'grid', gap: 10 }}>
                <div className="field">
                  <label htmlFor="enquiry-body">Send In-App Enquiry</label>
                  <textarea
                    id="enquiry-body"
                    rows={4}
                    className="textarea"
                    placeholder="Introduce yourself, mention your move-in date, college/workplace, and any questions about rent or utilities..."
                    value={enquiryText}
                    onChange={(e) => setEnquiryText(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={sendingEnquiry}>
                  <Send size={16} /> {sendingEnquiry ? 'Sending...' : 'Send Enquiry to Owner'}
                </button>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Delivered inside your Roomora In-App Inbox. Keep conversations in-app for your safety.
                </span>
              </form>
            )}
          </div>

          <div className="card card-padded">
            <h4 style={{ marginBottom: 8 }}>Estimate Shared Monthly Cost</h4>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 0 }}>
              Want to calculate total rent + electricity + Wi-Fi split with roommates?
            </p>
            <Link to={`/calculator?rent=${listing.rentMonthly}&people=${listing.totalOccupancy}`} className="btn btn-secondary btn-sm">
              Calculate Cost for This Room
            </Link>
          </div>
        </div>
      </div>

      {/* Similar Listings */}
      {similar.length > 0 && (
        <section style={{ marginTop: 44 }}>
          <Reveal>
            <h2 style={{ marginBottom: 18 }}>Similar Available Rooms</h2>
          </Reveal>
          <div className="listings-grid">
            {similar.map((item, i) => (
              <Reveal key={item.id} delay={i * 70} style={{ height: '100%' }}>
                <ListingCard listing={item} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxOpen && activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Room photograph full-screen viewer"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(12, 20, 32, 0.94)',
            zIndex: 200,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="btn btn-secondary btn-sm"
            style={{ position: 'absolute', top: 18, right: 18 }}
            aria-label="Close full-screen viewer"
          >
            <X size={18} /> Close
          </button>

          <img
            src={activePhoto.url}
            alt={`${listing.title} enlarged view`}
            style={{ maxHeight: '78vh', maxWidth: '90vw', borderRadius: 12, objectFit: 'contain' }}
          />

          {photos.length > 1 && (
            <div style={{ display: 'flex', gap: 14, marginTop: 16, alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActivePhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                aria-label="Previous photograph"
              >
                <ChevronLeft size={16} /> Prev
              </button>
              <span style={{ color: '#e2e8f0', fontSize: '0.88rem' }}>
                {activePhotoIdx + 1} / {photos.length}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActivePhotoIdx((i) => (i + 1) % photos.length)}
                aria-label="Next photograph"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Report Listing Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report listing"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(19, 34, 56, 0.6)',
            zIndex: 180,
            display: 'grid',
            placeItems: 'center',
            padding: 20
          }}
        >
          <div className="card card-padded" style={{ width: '100%', maxWidth: 460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Report This Listing</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReportOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} style={{ display: 'grid', gap: 12 }}>
              <div className="field">
                <label htmlFor="report-reason">Reason</label>
                <select
                  id="report-reason"
                  className="select"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="report-details">Additional Details</label>
                <textarea
                  id="report-details"
                  rows={3}
                  className="textarea"
                  placeholder="Describe the issue clearly for our moderation team..."
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReportOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger btn-sm" disabled={submittingReport}>
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
