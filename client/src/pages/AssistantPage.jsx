import { useEffect, useState } from 'react';
import { Sparkles, Send, Info } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useCompare } from '../context/CompareContext';
import { useToast } from '../context/ToastContext';
import ListingCard from '../components/ListingCard';
import Reveal from '../components/Reveal';

const EXAMPLE_PROMPTS = [
  'Find a furnished shared room near Koramangala or Indiranagar under ₹8,500',
  'Show available rooms in Pune with Wi-Fi',
  'Find a PG for students in Delhi with AC',
  'Explain the monthly cost if three people share ₹9,500 rent'
];

export default function AssistantPage() {
  const { compareIds } = useCompare();
  const { showToast } = useToast();
  const [status, setStatus] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    apiRequest('/ai/status').then(setStatus).catch(() => {});
  }, []);

  const runPrompt = async (text) => {
    const q = text.trim();
    if (q.length < 3) return;
    setPrompt(q);
    setLoading(true);
    try {
      const data = await apiRequest('/ai/assist', {
        method: 'POST',
        body: JSON.stringify({ prompt: q, listingIds: compareIds })
      });
      setResult(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container page-shell">
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <Reveal>
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ marginBottom: 6 }}>
            <Sparkles size={26} color="var(--accent-warm)" style={{ verticalAlign: 'middle' }} /> Roomora AI Rental Assistant
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Ask in natural language to search available database listings, compare selected rooms,
            or calculate shared monthly costs. Never invents rooms, rents, or availability.
          </p>
        </div>
        </Reveal>

        {status && (
          <div className={`notice ${status.configured ? 'notice-info' : 'notice-warm'}`} style={{ marginBottom: 18 }}>
            <Info size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {status.notice}
          </div>
        )}

        <div className="card card-padded" style={{ marginBottom: 22 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runPrompt(prompt);
            }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
          >
            <input
              className="input"
              style={{ flex: 1, minWidth: 240 }}
              placeholder="Ask e.g. 'Find a furnished shared room under ₹8,000 with Wi-Fi'..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={loading || prompt.trim().length < 3}>
              <Send size={15} /> {loading ? 'Searching DB...' : 'Ask Assistant'}
            </button>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex}
                type="button"
                className="chip"
                style={{ border: '1px solid var(--border-subtle)', cursor: 'pointer', background: '#fff' }}
                onClick={() => runPrompt(ex)}
              >
                {ex}
              </button>
            ))}
            {compareIds.length >= 2 && (
              <button
                type="button"
                className="chip"
                style={{ border: '1px solid var(--accent-primary)', cursor: 'pointer', background: 'var(--accent-primary-soft)' }}
                onClick={() => runPrompt('Compare these selected rooms')}
              >
                Compare my {compareIds.length} selected rooms
              </button>
            )}
          </div>
        </div>

        {result && (
          <div style={{ display: 'grid', gap: 18 }}>
            <div className="card card-padded">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <strong>Assistant Response</strong>
                <span className="badge badge-teal">Grounded in Live Database</span>
              </div>
              <p style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)' }}>{result.summary}</p>
              {result.configurationNotice && (
                <p style={{ margin: '10px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {result.configurationNotice}
                </p>
              )}
            </div>

            {result.listings && result.listings.length > 0 && (
              <div>
                <h3 style={{ marginBottom: 14 }}>Matching Database Listings ({result.listings.length})</h3>
                <div className="listings-grid">
                  {result.listings.map((item) => (
                    <ListingCard key={item.id} listing={item} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
