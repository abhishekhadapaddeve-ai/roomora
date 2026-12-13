import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container page-shell">
        <div className="card card-padded">Loading your session...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container page-shell">
        <div className="card card-padded">
          <h2>Access Restricted</h2>
          <p style={{ color: 'var(--text-secondary)' }}>
            Your account role (<strong>{user.role}</strong>) does not have permission to view this page.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
