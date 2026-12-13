import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import ListingCard from '../components/ListingCard';
import EmptyState from '../components/EmptyState';
import SkeletonCard from '../components/SkeletonCard';
import Reveal from '../components/Reveal';

export default function SavedRoomsPage() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/favourites')
      .then((data) => setListings(data.listings || []))
      .catch(() => setListings([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container page-shell">
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ marginBottom: 4 }}>Saved Rooms</h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          Rooms you bookmarked for quick review and comparison.
        </p>
      </div>

      {loading ? (
        <div className="listings-grid">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          title="No saved rooms yet"
          description="Tap the heart icon on any listing while browsing to save it here."
          action={
            <Link to="/browse" className="btn btn-primary btn-sm">
              Browse Rooms
            </Link>
          }
        />
      ) : (
        <div className="listings-grid">
          {listings.map((item, i) => (
            <Reveal key={item.id} delay={Math.min(i, 8) * 60} style={{ height: '100%' }}>
              <ListingCard
                listing={item}
                onSavedChange={(id, isSaved) => {
                  if (!isSaved) setListings((prev) => prev.filter((l) => l.id !== id));
                }}
              />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
