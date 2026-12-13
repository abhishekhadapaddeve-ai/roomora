import { MapPin, Shield, ExternalLink } from 'lucide-react';

export default function ApproxMapCard({ listing, mapsEnabled }) {
  if (!mapsEnabled) {
    return (
      <div className="notice">
        <strong>Approximate area:</strong> {listing.locality}, {listing.city}. Interactive map
        previews are disabled via server configuration (`ENABLE_APPROX_MAPS=false`).
      </div>
    );
  }

  const hasCoords =
    typeof listing.approxLat === 'number' && typeof listing.approxLng === 'number';
  const osmUrl = hasCoords
    ? `https://www.openstreetmap.org/?mlat=${listing.approxLat}&mlon=${listing.approxLng}#map=14/${listing.approxLat}/${listing.approxLng}`
    : null;

  return (
    <div className="card card-padded" style={{ background: 'var(--bg-elevated)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', marginBottom: 4 }}>Approximate Neighbourhood Zone</h3>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            {listing.locality}, {listing.city}
            {listing.nearbyLandmarks ? ` • ${listing.nearbyLandmarks}` : ''}
          </p>
        </div>
        <span className="badge badge-teal">
          <Shield size={12} /> Address Hidden
        </span>
      </div>

      {/* Privacy-preserving approximate radius visualization */}
      <div
        role="img"
        aria-label={`Approximate location circle around ${listing.locality}, ${listing.city}`}
        style={{
          position: 'relative',
          height: 190,
          borderRadius: 'var(--radius-md)',
          background:
            'radial-gradient(circle at 50% 50%, rgba(15, 110, 122, 0.22) 0 58px, rgba(15, 110, 122, 0.08) 59px 92px, transparent 93px), linear-gradient(90deg, rgba(19,34,56,0.04) 1px, transparent 1px), linear-gradient(rgba(19,34,56,0.04) 1px, transparent 1px), #eef4f4',
          backgroundSize: '100% 100%, 28px 28px, 28px 28px, 100% 100%',
          border: '1px solid var(--border-subtle)',
          display: 'grid',
          placeItems: 'center',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            textAlign: 'center',
            padding: '10px 16px',
            background: 'rgba(255, 255, 255, 0.92)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-sm)'
          }}
        >
          <MapPin size={20} color="var(--accent-primary)" />
          <strong style={{ fontSize: '0.9rem' }}>{listing.locality}</strong>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            ~1 km approximate radius {hasCoords ? `(${listing.approxLat}, ${listing.approxLng})` : ''}
          </span>
        </div>
      </div>

      <div
        style={{
          marginTop: 12,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          fontSize: '0.8rem',
          color: 'var(--text-muted)'
        }}
      >
        <span>
          Privacy default: Exact street addresses are never shown publicly. All landmarks & distances are estimates.
        </span>
        {osmUrl && (
          <a
            href={osmUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            Open Approximate Area in OSM <ExternalLink size={13} />
          </a>
        )}
      </div>
    </div>
  );
}
