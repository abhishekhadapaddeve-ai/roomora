import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calculator } from 'lucide-react';
import { formatINR } from '../lib/format';
import Reveal from '../components/Reveal';

export default function CalculatorPage() {
  const [searchParams] = useSearchParams();
  const [rent, setRent] = useState(searchParams.get('rent') || '9000');
  const [electricity, setElectricity] = useState('1200');
  const [water, setWater] = useState('400');
  const [internet, setInternet] = useState('799');
  const [maintenance, setMaintenance] = useState('800');
  const [roommates, setRoommates] = useState(() => {
    const p = Number(searchParams.get('people'));
    return p >= 1 && p <= 8 ? p : 2;
  });

  const [unequalMode, setUnequalMode] = useState(false);
  const [shares, setShares] = useState([50, 50, 0, 0, 0, 0, 0, 0]);

  const handleRoommatesChange = (count) => {
    const n = Math.min(8, Math.max(1, Number(count) || 1));
    setRoommates(n);
    const even = Number((100 / n).toFixed(2));
    const next = Array.from({ length: 8 }, (_, idx) => {
      if (idx >= n) return 0;
      if (idx === n - 1) return Number((100 - even * (n - 1)).toFixed(2));
      return even;
    });
    setShares(next);
  };

  const parseField = (val) => {
    if (val === '') return { valid: true, num: 0 };
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return { valid: false, num: 0 };
    return { valid: true, num: n };
  };

  const parsed = useMemo(() => {
    const fields = {
      rent: parseField(rent),
      electricity: parseField(electricity),
      water: parseField(water),
      internet: parseField(internet),
      maintenance: parseField(maintenance)
    };
    const hasError = Object.values(fields).some((f) => !f.valid);
    const total =
      fields.rent.num +
      fields.electricity.num +
      fields.water.num +
      fields.internet.num +
      fields.maintenance.num;

    const activeShares = shares.slice(0, roommates).map((s) => (Number.isFinite(Number(s)) && Number(s) >= 0 ? Number(s) : 0));
    const shareSum = activeShares.reduce((a, b) => a + b, 0);
    const sharesValid = !unequalMode || Math.abs(shareSum - 100) <= 0.5;

    const breakdown = Array.from({ length: roommates }, (_, idx) => {
      const pct = unequalMode ? activeShares[idx] : 100 / roommates;
      return {
        person: idx + 1,
        pct,
        amount: (total * pct) / 100
      };
    });

    return { fields, hasError, total, shareSum, sharesValid, breakdown };
  }, [rent, electricity, water, internet, maintenance, roommates, unequalMode, shares]);

  return (
    <div className="container page-shell">
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <Reveal>
        <div style={{ marginBottom: 22 }}>
          <h1 style={{ marginBottom: 4 }}>Rent & Shared-Expense Calculator</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Plan monthly accommodation expenses in Indian Rupees (₹) across roommates — equally or
            with custom share percentages.
          </p>
        </div>
        </Reveal>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 22, alignItems: 'start' }}>
          <div className="card card-padded">
            <h3 style={{ marginBottom: 14 }}>Monthly Expense Inputs</h3>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="calc-rent">Monthly Rent (₹)</label>
                <input
                  id="calc-rent"
                  type="number"
                  min="0"
                  className="input"
                  value={rent}
                  onChange={(e) => setRent(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-elec">Electricity Bill (₹)</label>
                <input
                  id="calc-elec"
                  type="number"
                  min="0"
                  className="input"
                  value={electricity}
                  onChange={(e) => setElectricity(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-water">Water Charges (₹)</label>
                <input
                  id="calc-water"
                  type="number"
                  min="0"
                  className="input"
                  value={water}
                  onChange={(e) => setWater(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-wifi">Internet / Wi-Fi (₹)</label>
                <input
                  id="calc-wifi"
                  type="number"
                  min="0"
                  className="input"
                  value={internet}
                  onChange={(e) => setInternet(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-maint">Maintenance / Society (₹)</label>
                <input
                  id="calc-maint"
                  type="number"
                  min="0"
                  className="input"
                  value={maintenance}
                  onChange={(e) => setMaintenance(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-people">Number of Roommates</label>
                <select
                  id="calc-people"
                  className="select"
                  value={roommates}
                  onChange={(e) => handleRoommatesChange(e.target.value)}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Person (Solo)' : 'People'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {roommates > 1 && (
              <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={unequalMode}
                    onChange={(e) => setUnequalMode(e.target.checked)}
                  />
                  Use unequal expense shares (%)
                </label>

                {unequalMode && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginTop: 12 }}>
                    {Array.from({ length: roommates }, (_, idx) => (
                      <div key={idx} className="field">
                        <label htmlFor={`share-${idx}`}>Roommate {idx + 1} Share (%)</label>
                        <input
                          id={`share-${idx}`}
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          className="input"
                          value={shares[idx]}
                          onChange={(e) => {
                            const next = [...shares];
                            next[idx] = e.target.value;
                            setShares(next);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="card card-padded" style={{ background: 'var(--bg-elevated)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Calculator size={20} color="var(--accent-primary)" />
              <h3 style={{ margin: 0 }}>Monthly Cost Summary</h3>
            </div>

            {parsed.hasError && (
              <div className="notice notice-danger" style={{ marginBottom: 12 }}>
                Expense values cannot be negative or invalid.
              </div>
            )}
            {!parsed.sharesValid && (
              <div className="notice notice-warm" style={{ marginBottom: 12 }}>
                Unequal percentages currently total <strong>{parsed.shareSum.toFixed(1)}%</strong>. Adjust
                them so they add up to <strong>100%</strong>.
              </div>
            )}

            <div style={{ padding: 16, borderRadius: 'var(--radius-md)', background: 'var(--text-primary)', color: '#fff', marginBottom: 18 }}>
              <div style={{ fontSize: '0.78rem', opacity: 0.8 }}>TOTAL MONTHLY COST</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '2rem', fontWeight: 700 }}>
                {formatINR(parsed.total)}
              </div>
              {!unequalMode && roommates > 1 && (
                <div style={{ marginTop: 6, fontSize: '0.9rem', color: '#99f6e4' }}>
                  Equal share per person: <strong>{formatINR(parsed.total / roommates)} / month</strong>
                </div>
              )}
            </div>

            <h4 style={{ marginBottom: 8 }}>Expense Breakdown</h4>
            <div style={{ display: 'grid', gap: 6, fontSize: '0.9rem', marginBottom: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Base Rent</span>
                <strong>{formatINR(parsed.fields.rent.num)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Electricity</span>
                <strong>{formatINR(parsed.fields.electricity.num)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Water</span>
                <strong>{formatINR(parsed.fields.water.num)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Internet / Wi-Fi</span>
                <strong>{formatINR(parsed.fields.internet.num)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Maintenance</span>
                <strong>{formatINR(parsed.fields.maintenance.num)}</strong>
              </div>
            </div>

            <h4 style={{ marginBottom: 8 }}>Per-Person Breakdown</h4>
            <div style={{ display: 'grid', gap: 8 }}>
              {parsed.breakdown.map((b) => (
                <div
                  key={b.person}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    background: '#fff',
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <span>
                    Roommate {b.person} ({Number(b.pct).toFixed(1)}%)
                  </span>
                  <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-primary)' }}>
                    {formatINR(b.amount)}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
