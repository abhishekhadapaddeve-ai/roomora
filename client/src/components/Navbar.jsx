import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Search,
  Calculator,
  Sparkles,
  Heart,
  MessageSquare,
  LayoutDashboard,
  ShieldCheck,
  LogOut,
  User,
  GitCompare
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { compareIds } = useCompare();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'owner'
      ? '/owner'
      : '/seeker';

  const closeMobile = () => setMobileOpen(false);

  return (
    <header className="navbar">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={closeMobile}>
          <div className="brand-mark" aria-hidden="true">
            R
          </div>
          <div className="brand-text">
            <span className="brand-name">Roomora</span>
            <span className="brand-tag">Find Your Space. Find Your People.</span>
          </div>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          <NavLink to="/browse" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Search size={16} /> Browse Rooms
          </NavLink>
          <NavLink to="/calculator" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Calculator size={16} /> Rent Calculator
          </NavLink>
          <NavLink to="/assistant" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Sparkles size={16} /> AI Assistant
          </NavLink>
          <NavLink to="/compare" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <GitCompare size={16} /> Compare
            {compareIds.length > 0 && (
              <span className="badge badge-teal" style={{ padding: '1px 7px' }}>
                {compareIds.length}
              </span>
            )}
          </NavLink>
          {user && (
            <>
              <NavLink to="/saved" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Heart size={16} /> Saved
              </NavLink>
              <NavLink to="/inbox" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <MessageSquare size={16} /> Inbox
              </NavLink>
            </>
          )}
        </nav>

        <div className="nav-actions nav-actions-desktop">
          {user ? (
            <>
              <Link to={dashboardPath} className="btn btn-secondary btn-sm">
                {user.role === 'admin' ? <ShieldCheck size={15} /> : <LayoutDashboard size={15} />}
                {user.role === 'admin'
                  ? 'Admin Panel'
                  : user.role === 'owner'
                  ? 'Owner Studio'
                  : 'My Dashboard'}
              </Link>
              <Link to="/settings" className="btn btn-ghost btn-sm" title="Profile & Privacy Settings">
                <User size={15} />
                {user.name.split(' ')[0]}
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm" aria-label="Sign out">
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <>
              <Link to="/signin" className="btn btn-ghost btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((o) => !o)}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      <div className={`mobile-drawer ${mobileOpen ? 'open' : ''}`}>
        <NavLink to="/browse" className="nav-link" onClick={closeMobile}>
          <Search size={16} /> Browse Rooms
        </NavLink>
        <NavLink to="/calculator" className="nav-link" onClick={closeMobile}>
          <Calculator size={16} /> Rent Calculator
        </NavLink>
        <NavLink to="/assistant" className="nav-link" onClick={closeMobile}>
          <Sparkles size={16} /> AI Assistant
        </NavLink>
        <NavLink to="/compare" className="nav-link" onClick={closeMobile}>
          <GitCompare size={16} /> Compare ({compareIds.length}/3)
        </NavLink>
        {user ? (
          <>
            <NavLink to="/saved" className="nav-link" onClick={closeMobile}>
              <Heart size={16} /> Saved Rooms
            </NavLink>
            <NavLink to="/inbox" className="nav-link" onClick={closeMobile}>
              <MessageSquare size={16} /> Inbox
            </NavLink>
            <NavLink to={dashboardPath} className="nav-link" onClick={closeMobile}>
              <LayoutDashboard size={16} /> Dashboard
            </NavLink>
            <NavLink to="/settings" className="nav-link" onClick={closeMobile}>
              <User size={16} /> Profile & Privacy
            </NavLink>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={15} /> Sign Out
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <Link to="/signin" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={closeMobile}>
              Sign In
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={closeMobile}>
              Register
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
