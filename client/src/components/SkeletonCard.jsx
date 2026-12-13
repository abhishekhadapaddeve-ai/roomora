export default function SkeletonCard() {
  return (
    <div className="listing-card" aria-hidden="true">
      <div className="listing-media skeleton" />
      <div className="listing-body">
        <div className="skeleton" style={{ height: 22, width: '42%' }} />
        <div className="skeleton" style={{ height: 18, width: '90%' }} />
        <div className="skeleton" style={{ height: 15, width: '65%' }} />
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <div className="skeleton" style={{ height: 22, width: 60 }} />
          <div className="skeleton" style={{ height: 22, width: 70 }} />
        </div>
      </div>
    </div>
  );
}
