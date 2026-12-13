import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, RotateCcw, Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import ListingCard from '../components/ListingCard';
import SkeletonCard from '../components/SkeletonCard';
import EmptyState from '../components/EmptyState';
import Reveal from '../components/Reveal';

const FACILITY_OPTIONS = ['Wi-Fi', 'Kitchen', 'Laundry', 'Parking', 'AC', 'Attached Bathroom'];

export default function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [collegeArea, setCollegeArea] = useState(searchParams.get('collegeArea') || '');
  const [workplaceArea, setWorkplaceArea] = useState(searchParams.get('workplaceArea') || '');
  const [minRent, setMinRent] = useState(searchParams.get('minRent') || '');
  const [maxRent, setMaxRent] = useState(searchParams.get('maxRent') || '');
  const [roomType, setRoomType] = useState(searchParams.get('roomType') || '');
  const [furnishing, setFurnishing] = useState(searchParams.get('furnishing') || '');
  const [tenantSuitability, setTenantSuitability] = useState(searchParams.get('tenantSuitability') || '');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'available');
  const [facilities, setFacilities] = useState(() => {
    const f = searchParams.get('facilities');
    return f ? f.split(',').filter(Boolean) : [];
  });
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');

  const [listings, setListings] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [availableCount, setAvailableCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city.trim()) params.set('city', city.trim());
    if (collegeArea.trim()) params.set('collegeArea', collegeArea.trim());
    if (workplaceArea.trim()) params.set('workplaceArea', workplaceArea.trim());
    if (minRent) params.set('minRent', minRent);
    if (maxRent) params.set('maxRent', maxRent);
    if (roomType) params.set('roomType', roomType);
    if (furnishing) params.set('furnishing', furnishing);
    if (tenantSuitability) params.set('tenantSuitability', tenantSuitability);
    if (availability) params.set('availability', availability);
    if (facilities.length) params.set('facilities', facilities.join(','));
    if (sort) params.set('sort', sort);

    setSearchParams(params, { replace: true });

    try {
      const data = await apiRequest(`/listings?${params.toString()}`);
      setListings(data.listings || []);
      setTotalCount(data.totalCount || 0);
      setAvailableCount(data.availableCount || 0);
    } catch {
      setListings([]);
      setTotalCount(0);
      setAvailableCount(0);
    } finally {
      setLoading(false);
    }
  }, [
    q,
    city,
    collegeArea,
    workplaceArea,
    minRent,
    maxRent,
    roomType,
    furnishing,
    tenantSuitability,
    availability,
    facilities,
    sort,
    setSearchParams
  ]);

  useEffect(() => {
    const timer = setTimeout(fetchListings, 180);
    return () => clearTimeout(timer);
  }, [fetchListings]);

  const toggleFacility = (fac) => {
    setFacilities((prev) => (prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]));
  };

  const resetFilters = () => {
    setQ('');
    setCity('');
    setCollegeArea('');
    setWorkplaceArea('');
    setMinRent('');
    setMaxRent('');
    setRoomType('');
    setFurnishing('');
    setTenantSuitability('');
    setAvailability('available');
    setFacilities([]);
    setSort('newest');
  };

  return (
    <div className="container page-shell">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ marginBottom: 4 }}>Browse Rooms</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Showing <strong>{availableCount}</strong> available room{availableCount === 1 ? '' : 's'}
            {totalCount !== availableCount ? ` (${totalCount} total matching)` : ''} based on your filters.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <label htmlFor="sort-select" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Sort by:
          </label>
          <select
            id="sort-select"
            className="select"
            style={{ width: 'auto', minWidth: 180 }}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Recently Added</option>
            <option value="lowest_rent">Lowest Rent</option>
            <option value="highest_rent">Highest Rent</option>
            <option value="relevance">Relevance</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal size={15} /> {filtersOpen ? 'Hide Filters' : 'More Filters'}
          </button>
        </div>
      </div>

      {/* Primary Search & Quick Filter Bar */}
      <div className="card card-padded" style={{ marginBottom: 24 }}>
        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
          <div className="field">
            <label htmlFor="filter-q">Location / Partial Name</label>
            <div style={{ position: 'relative' }}>
              <input
                id="filter-q"
                className="input"
                placeholder="e.g. Koramangala, Powai, Kothrud..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="filter-city">City</label>
            <input
              id="filter-city"
              className="input"
              placeholder="Bengaluru, Pune, Delhi..."
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="filter-max-rent">Max Rent (₹/mo)</label>
            <input
              id="filter-max-rent"
              type="number"
              min="500"
              step="500"
              className="input"
              placeholder="e.g. 10000"
              value={maxRent}
              onChange={(e) => setMaxRent(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="filter-type">Room Type</label>
            <select id="filter-type" className="select" value={roomType} onChange={(e) => setRoomType(e.target.value)}>
              <option value="">All Room Types</option>
              <option value="private">Private Room</option>
              <option value="shared">Shared Room</option>
              <option value="pg">Paying Guest (PG)</option>
            </select>
          </div>
        </div>

        {filtersOpen && (
          <div
            style={{
              marginTop: 18,
              paddingTop: 18,
              borderTop: '1px solid var(--border-subtle)',
              animation: 'fadeSlideUp 180ms ease-out'
            }}
          >
            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
              <div className="field">
                <label htmlFor="filter-college">College / University Area</label>
                <input
                  id="filter-college"
                  className="input"
                  placeholder="e.g. Christ, DU North, IIT"
                  value={collegeArea}
                  onChange={(e) => setCollegeArea(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="filter-workplace">Workplace / Tech Park Area</label>
                <input
                  id="filter-workplace"
                  className="input"
                  placeholder="e.g. Hinjewadi, HITEC City"
                  value={workplaceArea}
                  onChange={(e) => setWorkplaceArea(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="filter-min-rent">Min Rent (₹/mo)</label>
                <input
                  id="filter-min-rent"
                  type="number"
                  min="0"
                  step="500"
                  className="input"
                  placeholder="e.g. 4000"
                  value={minRent}
                  onChange={(e) => setMinRent(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="filter-furnishing">Furnishing</label>
                <select
                  id="filter-furnishing"
                  className="select"
                  value={furnishing}
                  onChange={(e) => setFurnishing(e.target.value)}
                >
                  <option value="">Any Furnishing</option>
                  <option value="furnished">Furnished</option>
                  <option value="semi-furnished">Semi-Furnished</option>
                  <option value="unfurnished">Unfurnished</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="filter-suitability">Tenant Suitability</label>
                <select
                  id="filter-suitability"
                  className="select"
                  value={tenantSuitability}
                  onChange={(e) => setTenantSuitability(e.target.value)}
                >
                  <option value="">Students & Professionals</option>
                  <option value="students">Students</option>
                  <option value="professionals">Working Professionals</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="filter-availability">Availability</label>
                <select
                  id="filter-availability"
                  className="select"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  <option value="available">Available Only</option>
                  <option value="all">Include Paused/Unavailable</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <span style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Required Facilities
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {FACILITY_OPTIONS.map((fac) => {
                  const active = facilities.includes(fac);
                  return (
                    <button
                      key={fac}
                      type="button"
                      onClick={() => toggleFacility(fac)}
                      className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                      aria-pressed={active}
                    >
                      {fac}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            <Search size={13} style={{ verticalAlign: 'middle' }} /> Partial location names supported (e.g. “Kora” matches Koramangala).
          </span>
          <button type="button" onClick={resetFilters} className="btn btn-ghost btn-sm">
            <RotateCcw size={14} /> Reset All Filters
          </button>
        </div>
      </div>

      {loading ? (
        <div className="listings-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          title="No matching rooms found"
          description="No listings currently match all of your selected location, budget, or facility filters. Try clearing one or two filters or raising your budget cap."
          action={
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              Clear Filters & Show All Available Rooms
            </button>
          }
        />
      ) : (
        <div className="listings-grid">
          {listings.map((item, i) => (
            <Reveal key={item.id} delay={Math.min(i, 8) * 60} style={{ height: '100%' }}>
              <ListingCard listing={item} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
