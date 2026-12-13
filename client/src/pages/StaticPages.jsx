import { useState } from 'react';
import { apiRequest } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Reveal from '../components/Reveal';

export function AboutPage() {
  return (
    <div className="container page-shell">
      <Reveal>
      <div className="card card-padded" style={{ maxWidth: 860, margin: '0 auto' }}>
        <h1>About Roomora</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.02rem' }}>
          <strong>Roomora — Find Your Space. Find Your People.</strong> is a full-stack student and
          young-professional accommodation platform for discovering rooms near colleges and workplaces.
        </p>
        <h3>Core Design Principles</h3>
        <ul style={{ color: 'var(--text-secondary)', display: 'grid', gap: 8 }}>
          <li>
            <strong>Real Database Persistence:</strong> Every listing, enquiry, favourite, report,
            and audit record is stored in MongoDB with role-based access control.
          </li>
          <li>
            <strong>Privacy-First Defaults:</strong> Exact residential street addresses and private
            phone/email contacts are withheld from public pages unless an owner explicitly opts in.
          </li>
          <li>
            <strong>Transparent Verification & Moderation:</strong> Identity/property documents are
            stored outside public static routes and reviewed manually by administrators.
          </li>
          <li>
            <strong>Real Listings Only:</strong> Roomora ships with an empty database — every room you
            see was published by a registered owner through the same flows you use.
          </li>
        </ul>
      </div>
      </Reveal>
    </div>
  );
}

export function ContactPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/contact', { method: 'POST', body: JSON.stringify(form) });
      setDone(true);
      setForm({ name: '', email: '', subject: '', message: '' });
      showToast('Your support message has been saved.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-shell">
      <div className="card card-padded" style={{ maxWidth: 680, margin: '0 auto' }}>
        <h1>Contact Roomora Support</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Questions about the platform, reporting safety concerns, or feedback? Send
          a message directly to the Roomora support inbox.
        </p>
        {done && (
          <div className="notice notice-info" style={{ marginBottom: 16 }}>
            Message recorded in our support database! Thank you for reaching out.
          </div>
        )}
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label htmlFor="c-name">Your Name</label>
            <input
              id="c-name"
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="c-email">Email Address</label>
            <input
              id="c-email"
              type="email"
              className="input"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="field full">
            <label htmlFor="c-subject">Subject</label>
            <input
              id="c-subject"
              className="input"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
          </div>
          <div className="field full">
            <label htmlFor="c-msg">Message</label>
            <textarea
              id="c-msg"
              rows={4}
              className="textarea"
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </div>
          <div className="field full">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Sending...' : 'Send Support Message'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="container page-shell">
      <Reveal>
      <div className="card card-padded" style={{ maxWidth: 860, margin: '0 auto' }}>
        <h1>Privacy Policy</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Roomora collects only the account details necessary to operate room discovery, in-app
          enquiries, and trust moderation.
        </p>
        <ul style={{ color: 'var(--text-secondary)', display: 'grid', gap: 10 }}>
          <li>
            <strong>Location Privacy:</strong> Public listing pages display only city, locality,
            nearby landmarks, and an approximate ~1 km zone. Exact street addresses are omitted.
          </li>
          <li>
            <strong>Contact Privacy:</strong> Personal phone numbers and emails are hidden unless an
            owner explicitly toggles contact visibility on a listing.
          </li>
          <li>
            <strong>Verification Documents:</strong> Uploaded verification files are stored in a
            non-public folder and accessible strictly to authenticated administrators during review.
          </li>
          <li>
            <strong>AI Privacy:</strong> If external AI phrasing is configured, personal user details
            (names, emails, phones) are never transmitted to the AI provider.
          </li>
          <li>
            <strong>Account Controls:</strong> Users can update visibility settings or request
            account deletion at any time from Profile & Privacy Settings.
          </li>
        </ul>
      </div>
      </Reveal>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="container page-shell">
      <Reveal>
      <div className="card card-padded" style={{ maxWidth: 860, margin: '0 auto' }}>
        <h1>Terms & Conditions</h1>
        <ul style={{ color: 'var(--text-secondary)', display: 'grid', gap: 10 }}>
          <li>
            <strong>Accurate Listings:</strong> Room owners publishing listings must provide
            truthful rent, deposit, availability, and occupancy details.
          </li>
          <li>
            <strong>Verification Disclaimer:</strong> A “Verified Host” badge confirms an
            administrator reviewed submitted documents; it does not constitute a legal guarantee of
            safety or property ownership. Always inspect rooms in person before paying deposits.
          </li>
          <li>
            <strong>Acceptable Conduct:</strong> Spamming, harassment, or fraudulent payment
            requests are prohibited and subject to listing removal or account suspension.
          </li>
        </ul>
      </div>
      </Reveal>
    </div>
  );
}
