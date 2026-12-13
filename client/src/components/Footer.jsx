import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div className="brand-mark" style={{ width: 34, height: 34, fontSize: '1rem' }}>
                R
              </div>
              <strong style={{ fontSize: '1.1rem', color: '#fff' }}>Roomora</strong>
            </div>
            <p style={{ fontSize: '0.88rem', color: '#b9c6d8', margin: '0 0 10px' }}>
              Find Your Space. Find Your People.               Privacy-first room discovery and roommate accommodation platform for students and working professionals.
            </p>
            <span
              style={{
                display: 'inline-block',
                fontSize: '0.76rem',
                padding: '4px 10px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.08)',
                color: '#cbd5e1'
              }}
            >
              Every listing is published by a registered room owner
            </span>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 10 }}>Discover</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.87rem' }}>
              <Link to="/browse">Browse Rooms</Link>
              <Link to="/compare">Compare Rooms</Link>
              <Link to="/calculator">Rent & Expense Calculator</Link>
              <Link to="/assistant">AI Rental Assistant</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 10 }}>Accounts</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.87rem' }}>
              <Link to="/register">Create Account</Link>
              <Link to="/signin">Sign In</Link>
              <Link to="/owner">List a Room (Owners)</Link>
              <Link to="/about">About Roomora</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 10 }}>Trust & Legal</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.87rem' }}>
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms & Conditions</Link>
              <Link to="/contact">Contact & Support</Link>
            </div>
          </div>
        </div>

        <div
          style={{
            paddingTop: 18,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: '0.8rem',
            color: '#94a3b8'
          }}
        >
          <span>© {new Date().getFullYear()} Roomora. Built privacy-by-default.</span>
          <span>Exact home addresses and unshared contact numbers are never exposed publicly.</span>
        </div>
      </div>
    </footer>
  );
}
