import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageSquare, GitCompare, Calculator, Sparkles, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';
import { apiRequest } from '../lib/api';
import ListingCard from '../components/ListingCard';
import Reveal from '../components/Reveal';

export default function SeekerDashboardPage() {
  const { user } = useAuth();
  const { compareIds } = useCompare();
  const [saved, setSaved] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([apiRequest('/favourites'), apiRequest('/enquiries/conversations')])
      .then(([favData, convoData]) => {
        setSaved(favData.listings || []);
        setConversations(convoData.conversations || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const unreadTotal = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <div className="container page-shell">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 style={{ marginBottom: 4 }}>Welcome, {user?.name}</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            {user?.seekerType === 'professional' ? 'Working Professional' : 'Student'} Seeker Dashboard
            {user?.city ? ` • ${user.city}` : ''}
            {user?.institutionOrWorkplace ? ` • ${user.institutionOrWorkplace}` : ''}
          </p>
        </div>
        <Link to="/browse" className="btn btn-primary btn-sm">
          <Search size={15} /> Find Rooms
        </Link>
      </div>

      <div className="stats-grid" style={{ marginBottom: 28 }}>
        <Link to="/saved" className="stat-card" style={{ textDecoration: 'none' }}>
          <div className="stat-value">{saved.length}</div>
          <div className="stat-label">
            <Heart size={13} style={{ verticalAlign: 'middle' }} /> Saved Rooms
          </div>
        </Link>
        <Link to="/inbox" className="stat-card" style={{ textDecoration: 'none' }}>
          <div className="stat-value">{conversations.length}</div>
          <div className="stat-label">
            <MessageSquare size={13} style={{ verticalAlign: 'middle' }} /> Active Enquiries ({unreadTotal} unread)
          </div>
        </Link>
        <Link to="/compare" className="stat-card" style={{ textDecoration: 'none' }}>
          <div className="stat-value">{compareIds.length}/3</div>
          <div className="stat-label">
            <GitCompare size={13} style={{ verticalAlign: 'middle' }} /> Rooms in Comparison
          </div>
        </Link>
        <Link to="/calculator" className="stat-card" style={{ textDecoration: 'none' }}>
          <div className="stat-value">₹ Split</div>
          <div className="stat-label">
            <Calculator size={13} style={{ verticalAlign: 'middle' }} /> Open Expense Calculator
          </div>
        </Link>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>Your Recently Saved Rooms</h2>
        <Link to="/assistant" className="btn btn-secondary btn-sm">
          <Sparkles size={15} /> Ask AI Assistant
        </Link>
      </div>

      {loading ? (
        <div className="card card-padded">Loading your saved rooms...</div>
      ) : saved.length === 0 ? (
        <div className="card card-padded">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            You haven’t saved any rooms yet. <Link to="/browse">Browse available rooms</Link> and click
            the heart icon to bookmark favourites.
          </p>
        </div>
      ) : (
        <div className="listings-grid">
          {saved.slice(0, 3).map((item, i) => (
            <Reveal key={item.id} delay={i * 70} style={{ height: '100%' }}>
              <ListingCard
                listing={item}
                onSavedChange={(id, nowSaved) => {
                  if (!nowSaved) setSaved((prev) => prev.filter((x) => x.id !== id));
                }}
              />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
