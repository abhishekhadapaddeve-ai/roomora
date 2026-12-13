import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ShieldCheck, Trash2 } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import { apiRequest } from '../lib/api';
import { formatINR, roomTypeLabel, furnishingLabel, suitabilityLabel, formatDateShort } from '../lib/format';
import EmptyState from '../components/EmptyState';

export default function ComparePage() {
  const { compareIds, removeCompare, clearCompare } = useCompare();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (compareIds.length === 0) {
      setRooms([]);
      return;
    }
    setLoading(true);
    Promise.all(compareIds.map((id) => apiRequest(`/listings/${id}`).then((d) => d.listing).catch(() => null)))
      .then((res) => setRooms(res.filter(Boolean)))
      .finally(() => setLoading(false));
  }, [compareIds]);

  const allFacilities = Array.from(new Set(rooms.flatMap((r) => r.facilities || [])));

  return (
    <div className="container page-shell">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 style={{ marginBottom: 4 }}>Compare Rooms Side by Side</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Compare up to 3 rooms across rent, security deposit, facilities, location, and availability.
          </p>
        </div>
        {rooms.length > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={clearCompare}>
            <Trash2 size={15} /> Clear Comparison
          </button>
        )}
      </div>

      {loading ? (
        <div className="card card-padded">Loading comparison data...</div>
      ) : rooms.length === 0 ? (
        <EmptyState
          title="No rooms selected for comparison"
          description="Select the compare button on 2 or 3 room cards while browsing to view them side by side."
          action={
            <Link to="/browse" className="btn btn-primary btn-sm">
              Browse Rooms to Compare
            </Link>
          }
        />
      ) : (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 160 }}>Attribute</th>
                {rooms.map((r) => (
                  <th key={r.id} style={{ minWidth: 230, textTransform: 'none', letterSpacing: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <Link to={`/rooms/${r.id}`} style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {r.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeCompare(r.id)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: 4 }}
                        aria-label={`Remove ${r.title} from comparison`}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Photograph</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    {r.coverImage ? (
                      <img
                        src={r.coverImage}
                        alt={r.title}
                        style={{ width: '100%', height: 130, objectFit: 'cover', borderRadius: 8 }}
                      />
                    ) : (
                      'No photo'
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Monthly Rent</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '1.05rem', color: 'var(--accent-primary)' }}>
                      {formatINR(r.rentMonthly)} / mo
                    </strong>
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Security Deposit</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>{formatINR(r.securityDeposit)}</td>
                ))}
              </tr>
              <tr>
                <td><strong>Location (Approx.)</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    {r.locality}, {r.city}
                    {r.collegeArea && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Near {r.collegeArea}</div>}
                    {r.workplaceArea && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Near {r.workplaceArea}</div>}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Room Type & Furnishing</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    {roomTypeLabel(r.roomType)} • {furnishingLabel(r.furnishing)}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Availability</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    <span className={`badge ${r.availabilityStatus === 'available' ? 'badge-success' : 'badge-warning'}`}>
                      {r.availabilityStatus}
                    </span>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      From {formatDateShort(r.availableFrom)} ({r.availableBeds}/{r.totalOccupancy} beds open)
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Suitability</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>{suitabilityLabel(r.tenantSuitability)}</td>
                ))}
              </tr>
              <tr>
                <td><strong>Owner Status</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    {r.owner?.name}{' '}
                    {r.owner?.verified && (
                      <span className="badge badge-teal" style={{ marginLeft: 4 }}>
                        <ShieldCheck size={12} /> Verified
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Facilities</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {allFacilities.map((fac) => {
                        const has = (r.facilities || []).includes(fac);
                        return (
                          <span key={fac} style={{ fontSize: '0.84rem', color: has ? 'var(--success)' : 'var(--text-muted)' }}>
                            {has ? '✓' : '—'} {fac}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Action</strong></td>
                {rooms.map((r) => (
                  <td key={r.id}>
                    <Link to={`/rooms/${r.id}`} className="btn btn-primary btn-sm">
                      View & Enquire
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
