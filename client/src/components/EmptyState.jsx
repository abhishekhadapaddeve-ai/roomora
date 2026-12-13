import { SearchX } from 'lucide-react';

export default function EmptyState({ title, description, action }) {
  return (
    <div
      className="card card-padded"
      style={{
        textAlign: 'center',
        padding: '44px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10
      }}
    >
      <div
        style={{
          width: 54,
          height: 54,
          borderRadius: '50%',
          background: 'var(--accent-primary-soft)',
          color: 'var(--accent-primary)',
          display: 'grid',
          placeItems: 'center',
          marginBottom: 4
        }}
      >
        <SearchX size={26} />
      </div>
      <h3 style={{ margin: 0 }}>{title}</h3>
      <p style={{ margin: 0, maxWidth: '48ch', color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
        {description}
      </p>
      {action && <div style={{ marginTop: 10 }}>{action}</div>}
    </div>
  );
}
