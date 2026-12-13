import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  MapPin,
  Calculator,
  Sparkles,
  MessageSquare,
  ArrowRight,
  GraduationCap,
  Briefcase,
  Home,
  KeyRound,
  Handshake,
  BadgeCheck,
  BedDouble,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatINR, roomTypeLabel, furnishingLabel } from '../lib/format';
import { prefersReducedMotion } from '../lib/motion';
import ListingCard from '../components/ListingCard';
import SkeletonCard from '../components/SkeletonCard';
import Reveal from '../components/Reveal';

function useCountUp(target, active) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    if (prefersReducedMotion()) {
      setValue(target);
      return undefined;
    }
    let raf;
    const start = performance.now();
    const duration = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active]);
  return value;
}

export default function HomePage() {
  const navigate = useNavigate();
  const sceneRef = useRef(null);
  const rafRef = useRef(null);

  const [q, setQ] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [roomType, setRoomType] = useState('');
  const [meta, setMeta] = useState({ totalAvailable: 0, cities: [], colleges: [], workplaces: [] });
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest('/listings/meta'), apiRequest('/listings?limit=6&sort=newest')])
      .then(([metaData, listingsData]) => {
        if (!active) return;
        setMeta(metaData);
        setFeatured(listingsData.listings || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const roomsCount = useCountUp(meta.totalAvailable || 0, !loading);
  const citiesCount = useCountUp((meta.cities || []).length, !loading);
  const collegesCount = useCountUp((meta.colleges || []).length, !loading);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (maxRent) params.set('maxRent', maxRent);
    if (roomType) params.set('roomType', roomType);
    navigate(`/browse?${params.toString()}`);
  };

  const handleSceneMove = (e) => {
    if (prefersReducedMotion() || !sceneRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const py = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!sceneRef.current) return;
      sceneRef.current.style.setProperty('--px', px.toFixed(3));
      sceneRef.current.style.setProperty('--py', py.toFixed(3));
    });
  };

  const heroListing = featured[0] || null;

  return (
    <div>
      {/* ============ HERO ============ */}
      <section className="hero" onMouseMove={handleSceneMove}>
        <div className="hero-orb hero-orb-a" aria-hidden="true" />
        <div className="hero-orb hero-orb-b" aria-hidden="true" />
        <div className="container">
          <div className="hero-grid">
            <div>
              <span className="badge badge-teal" style={{ marginBottom: 16 }}>
                <span className="live-dot" aria-hidden="true" />
                {loading ? 'Loading live listings…' : `${meta.totalAvailable} verified rooms available now`}
              </span>
              <h1 className="hero-title">
                Your Next Home
                <br />
                <span className="gradient-text">Starts Here.</span>
              </h1>
              <p className="hero-sub">
                Discover private rooms, shared flats, and PG stays near your college or workplace.
                Compare true monthly costs, protect your privacy, and message owners securely —
                all inside Roomora.
              </p>

              <form onSubmit={handleSearch} className="search-bar-panel" role="search" aria-label="Search rooms">
                <div>
                  <label htmlFor="hero-location" style={{ display: 'block', fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>
                    CITY, LOCALITY, OR CAMPUS
                  </label>
                  <input
                    id="hero-location"
                    className="input"
                    style={{ border: 'none', padding: '6px 0', boxShadow: 'none' }}
                    placeholder="e.g. Koramangala, Pune, DU North Campus"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="hero-budget" style={{ display: 'block', fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>
                    MAX MONTHLY RENT
                  </label>
                  <select
                    id="hero-budget"
                    className="select"
                    style={{ border: 'none', padding: '6px 0', boxShadow: 'none' }}
                    value={maxRent}
                    onChange={(e) => setMaxRent(e.target.value)}
                  >
                    <option value="">Any Budget</option>
                    <option value="6000">Up to ₹6,000</option>
                    <option value="8000">Up to ₹8,000</option>
                    <option value="10000">Up to ₹10,000</option>
                    <option value="15000">Up to ₹15,000</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="hero-type" style={{ display: 'block', fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>
                    ROOM TYPE
                  </label>
                  <select
                    id="hero-type"
                    className="select"
                    style={{ border: 'none', padding: '6px 0', boxShadow: 'none' }}
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value)}
                  >
                    <option value="">All Types</option>
                    <option value="private">Private Room</option>
                    <option value="shared">Shared Room</option>
                    <option value="pg">Paying Guest (PG)</option>
                  </select>
                </div>

                <button type="submit" className="btn btn-primary" style={{ height: 48 }}>
                  <Search size={17} /> Search
                </button>
              </form>

              {(meta.cities || []).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16, alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Popular right now:
                  </span>
                  {(meta.cities || []).slice(0, 5).map((c) => (
                    <Link
                      key={c.city}
                      to={`/browse?city=${encodeURIComponent(c.city)}`}
                      className="chip"
                      style={{ textDecoration: 'none', background: '#fff', border: '1px solid var(--border-subtle)' }}
                    >
                      <MapPin size={12} /> {c.city} ({c.count})
                    </Link>
                  ))}
                </div>
              )}

              <div className="hero-stats" aria-label="Platform statistics">
                <div>
                  <div className="hero-stat-value">{roomsCount}</div>
                  <div className="hero-stat-label">Rooms Available</div>
                </div>
                <div>
                  <div className="hero-stat-value">{citiesCount}</div>
                  <div className="hero-stat-label">Cities</div>
                </div>
                <div>
                  <div className="hero-stat-value">{collegesCount}</div>
                  <div className="hero-stat-label">College Areas</div>
                </div>
              </div>
            </div>

            {/* 3D floating scene — real listing + live feature cards */}
            <div className="scene-3d" ref={sceneRef} aria-label="Featured rooms preview">
              <div className="scene-layer">
                <Link to="/calculator" className="float-card float-card-chip-a" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="badge badge-teal" style={{ padding: 9, borderRadius: 10 }}>
                      <Calculator size={18} />
                    </span>
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.9rem' }}>Split any bill</strong>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Rent · electricity · Wi-Fi in ₹</span>
                    </div>
                  </div>
                </Link>

                <Link to="/assistant" className="float-card float-card-chip-b" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="badge badge-warm" style={{ padding: 9, borderRadius: 10 }}>
                      <Sparkles size={18} />
                    </span>
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.9rem' }}>Ask in plain words</strong>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>“Shared room near college under ₹8,000”</span>
                    </div>
                  </div>
                </Link>

                <span className="float-card float-card-chip-c" aria-hidden="true">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 600 }}>
                    <ShieldCheck size={16} style={{ color: 'var(--accent-primary)' }} /> Exact addresses hidden
                  </span>
                </span>

                {heroListing ? (
                  <Link
                    to={`/rooms/${heroListing.id}`}
                    className="float-card float-card-main"
                    style={{ textDecoration: 'none', color: 'inherit', padding: 0, overflow: 'hidden' }}
                  >
                    <div style={{ transform: 'translateZ(30px)' }}>
                      {heroListing.coverImage ? (
                        <img
                          src={heroListing.coverImage}
                          alt={`${heroListing.title} photograph`}
                          style={{ width: '100%', height: 168, objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ height: 168, display: 'grid', placeItems: 'center', background: 'var(--bg-subtle)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                          <BedDouble size={28} />
                        </div>
                      )}
                      <div style={{ padding: '14px 16px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                          <MapPin size={12} style={{ color: 'var(--accent-primary)' }} />
                          {heroListing.locality}, {heroListing.city} · {roomTypeLabel(heroListing.roomType)}
                        </div>
                        <strong style={{ display: 'block', fontSize: '0.98rem', lineHeight: 1.3, marginBottom: 8 }}>
                          {heroListing.title}
                        </strong>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem' }}>
                            {formatINR(heroListing.rentMonthly)}
                            <span style={{ fontFamily: 'var(--font-body)', fontWeight: 400, fontSize: '0.75rem', color: 'var(--text-muted)' }}> /month</span>
                          </span>
                          <span className="badge badge-success">{furnishingLabel(heroListing.furnishing)}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div className="float-card float-card-main" style={{ textAlign: 'center' }}>
                    <Home size={30} style={{ color: 'var(--accent-primary)', margin: '4px auto 8px' }} />
                    <strong style={{ display: 'block', marginBottom: 4 }}>New rooms are added by real owners</strong>
                    <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Register as an owner to publish the first listing on Roomora.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ FEATURED ============ */}
      <section className="container" style={{ padding: '52px 20px 20px' }}>
        <Reveal>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginBottom: 22 }}>
            <div>
              <h2 style={{ marginBottom: 6 }}>Featured Available Rooms</h2>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Real listings from owners on Roomora — inspect, save, compare, or enquire directly.
              </p>
            </div>
            <Link to="/browse" className="btn btn-secondary btn-sm">
              View All Rooms <ArrowRight size={15} />
            </Link>
          </div>
        </Reveal>

        {loading ? (
          <div className="listings-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : featured.length === 0 ? (
          <Reveal>
            <div className="card card-padded" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <KeyRound size={36} style={{ color: 'var(--accent-primary)', margin: '0 auto 12px' }} />
              <h3 style={{ marginBottom: 6 }}>No rooms listed yet</h3>
              <p style={{ color: 'var(--text-secondary)', maxWidth: '52ch', margin: '0 auto 18px' }}>
                Roomora starts empty by design — every listing you see here will be published by a real
                room owner. Are you an owner? Publish your first room in minutes.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Register as Owner <ArrowRight size={14} />
                </Link>
                <Link to="/browse" className="btn btn-secondary btn-sm">
                  Browse Rooms
                </Link>
              </div>
            </div>
          </Reveal>
        ) : (
          <div className="listings-grid">
            {featured.map((item, i) => (
              <Reveal key={item.id} delay={i * 70}>
                <ListingCard listing={item} />
              </Reveal>
            ))}
          </div>
        )}
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section className="container" style={{ padding: '36px 20px 8px' }}>
        <Reveal>
          <div style={{ textAlign: 'center', marginBottom: 26 }}>
            <h2 style={{ marginBottom: 6 }}>How Roomora Works</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Three simple steps from search to move-in — with your privacy protected at every step.
            </p>
          </div>
        </Reveal>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
          <Reveal delay={0}>
            <div className="card card-padded how-step" style={{ height: '100%' }}>
              <div className="how-step-num">1</div>
              <h3>Search near what matters</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', margin: 0 }}>
                Filter by college, workplace, budget, room type, furnishing, and facilities. Approximate
                areas only — exact addresses stay hidden until an owner chooses to share them.
              </p>
            </div>
          </Reveal>
          <Reveal delay={90}>
            <div className="card card-padded how-step" style={{ height: '100%' }}>
              <div className="how-step-num">2</div>
              <h3>Compare real costs</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', margin: 0 }}>
                Save favourites, compare up to three rooms side by side, and split rent + bills with the
                calculator before you commit to anything.
              </p>
            </div>
          </Reveal>
          <Reveal delay={180}>
            <div className="card card-padded how-step" style={{ height: '100%' }}>
              <div className="how-step-num">3</div>
              <h3>Message securely in-app</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', margin: 0 }}>
                Enquire through your private Roomora inbox. Phone numbers and emails stay hidden unless
                the owner explicitly opts to share them.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============ FEATURE CARDS ============ */}
      <section className="container" style={{ padding: '36px 20px 8px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
          <Reveal delay={0}>
            <div className="card card-padded how-step" style={{ height: '100%' }}>
              <div className="badge badge-teal" style={{ marginBottom: 10 }}>
                <Calculator size={14} /> Smart Budgeting
              </div>
              <h3>Rent & Shared-Expense Calculator</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Split monthly rent, electricity, water, Wi-Fi, and maintenance equally or with custom
                roommate percentages — calculated instantly in Indian Rupees (₹).
              </p>
              <Link to="/calculator" className="btn btn-secondary btn-sm">
                Open Calculator <ArrowRight size={14} />
              </Link>
            </div>
          </Reveal>

          <Reveal delay={90}>
            <div className="card card-padded how-step" style={{ height: '100%' }}>
              <div className="badge badge-warm" style={{ marginBottom: 10 }}>
                <Sparkles size={14} /> Natural-Language Search
              </div>
              <h3>Roomora AI Rental Assistant</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Ask in plain English like “furnished shared room near college under ₹8,000” and get real
                matching rooms straight from the database — never invented listings.
              </p>
              <Link to="/assistant" className="btn btn-secondary btn-sm">
                Try AI Assistant <ArrowRight size={14} />
              </Link>
            </div>
          </Reveal>

          <Reveal delay={180}>
            <div className="card card-padded how-step" style={{ height: '100%' }}>
              <div className="badge badge-navy" style={{ marginBottom: 10 }}>
                <Briefcase size={14} /> For Room Owners
              </div>
              <h3>Publish & Manage Your Listings</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Upload room photos, toggle availability anytime, control contact visibility, get verified,
                and reply to enquiries from one clean studio.
              </p>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register as Owner <ArrowRight size={14} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============ SAFETY / PRIVACY ============ */}
      <section className="container" style={{ padding: '36px 20px 64px' }}>
        <Reveal>
          <div
            className="card card-padded"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 28,
              background: 'linear-gradient(135deg, #ffffff, #eef4ff)',
              borderColor: 'rgba(37, 99, 235, 0.18)',
            }}
          >
            <div>
              <span className="badge badge-teal" style={{ marginBottom: 12 }}>
                <ShieldCheck size={14} /> Safety & Privacy
              </span>
              <h3 style={{ marginBottom: 8 }}>Privacy is the product</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem', margin: 0 }}>
                Roomora never publishes exact home addresses, personal phone numbers, or email addresses.
                Owners choose what to share; seekers control their own profiles and can request deletion
                at any time. Verification documents are stored privately and reviewed only by administrators.
              </p>
            </div>
            <div style={{ display: 'grid', gap: 14, alignContent: 'center' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <BadgeCheck size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ display: 'block', fontSize: '0.94rem' }}>Verified hosts, honestly labelled</strong>
                  <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    Badges appear only after an admin reviews an owner’s documents — never as a safety guarantee.
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <MessageSquare size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ display: 'block', fontSize: '0.94rem' }}>Moderated community</strong>
                  <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    Report suspicious listings or messages; administrators review, hide, or restore with a full audit trail.
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <Handshake size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ display: 'block', fontSize: '0.94rem' }}>No middleman fees</strong>
                  <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    You deal directly with owners inside Roomora. Always inspect a room in person before paying a deposit.
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link to="/privacy" className="btn btn-secondary btn-sm">
                  <ShieldCheck size={14} /> Privacy Policy
                </Link>
                <Link to="/browse" className="btn btn-primary btn-sm">
                  <Wallet size={14} /> Start Browsing <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
