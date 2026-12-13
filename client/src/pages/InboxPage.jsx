import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Send, Ban, Flag, MessageSquare } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDateTime } from '../lib/format';
import EmptyState from '../components/EmptyState';

export default function InboxPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('conversation') || '';

  const [conversations, setConversations] = useState([]);
  const [activeConvo, setActiveConvo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyBody, setReplyBody] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    try {
      const data = await apiRequest('/enquiries/conversations');
      const list = data.conversations || [];
      setConversations(list);
      if (!selectedId && list.length > 0) {
        setSearchParams({ conversation: list[0].id }, { replace: true });
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingList(false);
    }
  }, [selectedId, setSearchParams, showToast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadThread = useCallback(async (convoId) => {
    if (!convoId) return;
    try {
      const data = await apiRequest(`/enquiries/conversations/${convoId}`);
      setActiveConvo(data.conversation);
      setMessages(data.messages || []);
      setConversations((prev) =>
        prev.map((c) => (c.id === convoId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    if (selectedId) loadThread(selectedId);
  }, [selectedId, loadThread]);

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyBody.trim() || !activeConvo) return;
    setSending(true);
    try {
      const res = await apiRequest(`/enquiries/conversations/${activeConvo.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: replyBody })
      });
      setMessages((prev) => [...prev, res.message]);
      setReplyBody('');
      loadConversations();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!activeConvo) return;
    const isOwner = user.id === activeConvo.ownerId;
    const currentlyBlockedByMe = isOwner ? activeConvo.isBlockedByOwner : activeConvo.isBlockedBySeeker;
    try {
      await apiRequest(`/enquiries/conversations/${activeConvo.id}/block`, {
        method: 'PATCH',
        body: JSON.stringify({ blocked: !currentlyBlockedByMe })
      });
      showToast(currentlyBlockedByMe ? 'Conversation unblocked.' : 'Conversation blocked.', 'info');
      loadThread(activeConvo.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReportParticipant = async () => {
    if (!activeConvo) return;
    const targetId = user.id === activeConvo.ownerId ? activeConvo.seekerId : activeConvo.ownerId;
    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'user',
          targetId,
          reason: 'Harassment or inappropriate messages',
          details: `Reported from conversation ${activeConvo.id} on listing "${activeConvo.listingTitle}".`
        })
      });
      showToast('User reported to administrators.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="container page-shell">
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ marginBottom: 4 }}>Enquiries & Private Inbox</h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          All enquiries and owner replies stay private inside Roomora. External SMS/email alerts are not enabled.
        </p>
      </div>

      {loadingList ? (
        <div className="card card-padded">Loading conversations...</div>
      ) : conversations.length === 0 ? (
        <EmptyState
          title="Your inbox is empty"
          description={
            user?.role === 'owner'
              ? 'When seekers enquire about your rooms, their messages will appear here.'
              : 'Send an enquiry on any room listing page to start a private conversation with the owner.'
          }
          action={
            <Link to="/browse" className="btn btn-primary btn-sm">
              Browse Rooms
            </Link>
          }
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)',
            gap: 18,
            alignItems: 'start'
          }}
        >
          {/* Thread List */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '12px 16px', background: 'var(--bg-subtle)', fontWeight: 700, fontSize: '0.88rem' }}>
              Conversations ({conversations.length})
            </div>
            <div style={{ display: 'grid' }}>
              {conversations.map((c) => {
                const active = c.id === selectedId;
                const otherName = user.id === c.ownerId ? c.seekerName : c.ownerName;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSearchParams({ conversation: c.id })}
                    style={{
                      textAlign: 'left',
                      padding: '14px 16px',
                      border: 'none',
                      borderBottom: '1px solid var(--border-subtle)',
                      background: active ? 'var(--accent-primary-soft)' : 'transparent',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>{otherName}</strong>
                      {c.unreadCount > 0 && (
                        <span className="badge badge-warm">{c.unreadCount} new</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', fontWeight: 600, marginTop: 2 }}>
                      {c.listingTitle}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {c.lastMessage}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Thread */}
          <div className="card card-padded" style={{ minHeight: 420, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {activeConvo ? (
              <>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, paddingBottom: 12, borderBottom: '1px solid var(--border-subtle)' }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px' }}>
                      {user.id === activeConvo.ownerId ? activeConvo.seekerName : activeConvo.ownerName}
                    </h3>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      Listing:{' '}
                      <Link to={`/rooms/${activeConvo.listingId}`}>
                        {activeConvo.listingTitle}
                      </Link>{' '}
                      • {formatINR(activeConvo.listingRent)}/mo
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleToggleBlock}>
                      <Ban size={14} />{' '}
                      {(user.id === activeConvo.ownerId ? activeConvo.isBlockedByOwner : activeConvo.isBlockedBySeeker)
                        ? 'Unblock'
                        : 'Block'}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={handleReportParticipant}>
                      <Flag size={14} /> Report User
                    </button>
                  </div>
                </div>

                {activeConvo.ownerDirectContact && (
                  <div className="notice notice-info">
                    Owner enabled contact sharing: {activeConvo.ownerDirectContact.phone || ''} •{' '}
                    {activeConvo.ownerDirectContact.email || ''}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, maxHeight: 380, overflowY: 'auto', paddingRight: 4 }}>
                  {messages.map((m) => {
                    const mine = m.sender_id === user.id;
                    return (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: mine ? 'flex-end' : 'flex-start',
                          maxWidth: '78%',
                          background: mine ? 'var(--accent-primary)' : 'var(--bg-subtle)',
                          color: mine ? '#fff' : 'var(--text-primary)',
                          padding: '10px 14px',
                          borderRadius: 12
                        }}
                      >
                        <div style={{ fontSize: '0.75rem', opacity: 0.85, marginBottom: 3 }}>
                          {m.sender_name} • {formatDateTime(m.created_at)}
                        </div>
                        <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.92rem' }}>{m.body}</div>
                      </div>
                    );
                  })}
                </div>

                {activeConvo.isBlockedByOwner || activeConvo.isBlockedBySeeker ? (
                  <div className="notice notice-danger">
                    Messaging is disabled because this conversation is currently blocked.
                  </div>
                ) : (
                  <form onSubmit={handleSendReply} style={{ display: 'flex', gap: 10, marginTop: 'auto' }}>
                    <input
                      className="input"
                      placeholder="Write a reply..."
                      aria-label="Reply message"
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary" disabled={sending || !replyBody.trim()}>
                      <Send size={15} /> {sending ? 'Sending...' : 'Reply'}
                    </button>
                  </form>
                )}
              </>
            ) : (
              <div style={{ display: 'grid', placeItems: 'center', flex: 1, color: 'var(--text-muted)' }}>
                <div style={{ textAlign: 'center' }}>
                  <MessageSquare size={28} />
                  <p>Select a conversation from the left to read and reply.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
