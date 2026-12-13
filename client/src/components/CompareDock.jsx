import { Link } from 'react-router-dom';
import { GitCompare, X } from 'lucide-react';
import { useCompare } from '../context/CompareContext';

export default function CompareDock() {
  const { compareIds, clearCompare } = useCompare();

  if (compareIds.length === 0) return null;

  return (
    <div className="compare-dock" role="region" aria-label="Room comparison bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
        <GitCompare size={17} color="#2dd4bf" />
        <span>
          <strong>{compareIds.length}</strong> of 3 rooms selected
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Link to="/compare" className="btn btn-primary btn-sm">
          Compare Now
        </Link>
        <button
          type="button"
          onClick={clearCompare}
          className="btn btn-ghost btn-sm"
          style={{ color: '#cbd5e1', padding: '6px' }}
          aria-label="Clear selected comparison rooms"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
