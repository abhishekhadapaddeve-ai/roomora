export function formatINR(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '₹0';
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function roomTypeLabel(type) {
  const map = {
    private: 'Private Room',
    shared: 'Shared Room',
    pg: 'Paying Guest (PG)'
  };
  return map[type] || type;
}

export function furnishingLabel(val) {
  const map = {
    furnished: 'Furnished',
    'semi-furnished': 'Semi-Furnished',
    unfurnished: 'Unfurnished'
  };
  return map[val] || val;
}

export function suitabilityLabel(val) {
  const map = {
    students: 'Students Preferred',
    professionals: 'Working Professionals',
    any: 'Students & Professionals'
  };
  return map[val] || val;
}

export function formatDateShort(iso) {
  if (!iso) return 'Immediate';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}
