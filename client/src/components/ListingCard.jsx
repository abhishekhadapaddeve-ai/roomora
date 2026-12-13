import { Link, useNavigate } from 'react-router-dom';
import { Heart, MapPin, ShieldCheck, GitCompare, Users, BedDouble } from 'lucide-react';
import { formatINR, roomTypeLabel, furnishingLabel } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { useState } from 'react';
import Tilt from './Tilt';

export default function ListingCard({ listing, onSavedChange }) {
  const { user } = useAuth();
  const { compareIds, toggleCompare } = useCompare();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [isSaved, setIsSaved] = useState(Boolean(listing.isSaved));
  const [saving, setSaving] = useState(false);

  const isCompared = compareIds.includes(listing.id);

  const handleToggleSave = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast('Please sign in to save rooms to your favourites.', 'info');
      navigate('/signin');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      if (isSaved) {
        await apiRequest(`/favourites/${listing.id}`, { method: 'DELETE' });
        setIsSaved(false);
        showToast('Removed from saved rooms.', 'info');
        onSavedChange?.(listing.id, false);
      } else {
        await apiRequest(`/favourites/${listing.id}`, { method: 'POST' });
        setIsSaved(true);
        showToast('Room saved to your favourites!', 'success');
        onSavedChange?.(listing.id, true);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCompare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare(listing.id);
  };

  return (
    <Tilt maxTilt={5} lift={5} style={{ height: '100%', borderRadius: 'var(--radius-lg)' }}>
    <article className="listing-card" style={{ height: '100%' }}>
      <Link to={`/rooms/${listing.id}`} className="listing-media" aria-label={`View ${listing.title}`}>
        {listing.coverImage ? (
          <img src={listing.coverImage} alt={`${listing.title} room photograph`} loading="lazy" />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-muted)',
              fontSize: '0.88rem'
            }}
          >
            No photo uploaded
          </div>
        )}

        <div className="listing-badges-top">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <span className="badge badge-navy">{roomTypeLabel(listing.roomType)}</span>
          </div>

          <div className="listing-actions-float">
            <button
              type="button"
              onClick={handleCompare}
              className={`icon-pill-btn ${isCompared ? 'compared' : ''}`}
              title={isCompared ? 'Remove from comparison' : 'Add to comparison'}
              aria-label={isCompared ? 'Remove from comparison' : 'Add to comparison'}
            >
              <GitCompare size={15} />
            </button>
            <button
              type="button"
              onClick={handleToggleSave}
              className={`icon-pill-btn ${isSaved ? 'saved' : ''}`}
              title={isSaved ? 'Remove from saved' : 'Save room'}
              aria-label={isSaved ? 'Remove from saved' : 'Save room'}
              disabled={saving}
            >
              <Heart size={16} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </Link>

      <div className="listing-body">
        <div className="listing-price-row">
          <div>
            <span className="price-figure">{formatINR(listing.rentMonthly)}</span>
            <span className="price-unit"> / month</span>
          </div>
          <span
            className={`badge ${
              listing.availabilityStatus === 'available' ? 'badge-success' : 'badge-neutral'
            }`}
          >
            {listing.availabilityStatus === 'available' ? 'Available' : listing.availabilityStatus}
          </span>
        </div>

        <Link to={`/rooms/${listing.id}`} style={{ textDecoration: 'none' }}>
          <h3 className="listing-title">{listing.title}</h3>
        </Link>

        <div className="listing-location">
          <MapPin size={14} style={{ flexShrink: 0, color: 'var(--accent-primary)' }} />
          <span>
            {listing.locality}, {listing.city}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <BedDouble size={13} /> {furnishingLabel(listing.furnishing)}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Users size={13} /> {listing.availableBeds} of {listing.totalOccupancy} bed(s) open
          </span>
          {listing.owner?.verified && (
            <span
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent-primary)', fontWeight: 600 }}
              title="Owner documents reviewed by Roomora admin (not a guarantee of safety)"
            >
              <ShieldCheck size={13} /> Verified Host
            </span>
          )}
        </div>

        <div className="facility-chips">
          {(listing.facilities || []).slice(0, 4).map((fac) => (
            <span key={fac} className="chip">
              {fac}
            </span>
          ))}
          {(listing.facilities || []).length > 4 && (
            <span className="chip">+{listing.facilities.length - 4} more</span>
          )}
        </div>
      </div>
    </article>
    </Tilt>
  );
}
