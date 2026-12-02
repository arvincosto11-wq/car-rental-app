import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import { useAdminPendingCounts } from '../context/AdminPendingCountsContext';
import { AnimatedNotificationIcon } from './AnimatedStateIcons';

// The admin bell: what is waiting on the office, not what has happened.
//
// It replaces a list of every notification ever sent with a short list of
// live problems. The difference is not presentation — the two answer
// different questions. "Vehicle not returned" was sent three times about
// one late car and stayed in the list after the car came back; the card
// below is one card, and it is gone on the next poll once the vehicle is
// marked returned, because the query that produced it stops matching.
//
// The cards come from /admin/pending-counts, the same endpoint that
// already feeds the sidebar badges and is already polled from every admin
// page. See server/utils/needsYou.js for why they are derived from live
// state rather than from the notifications table.
//
// Past events still have a place — they are under "Recent activity" at
// the bottom, which is what the notification list was always good for.

const LIMIT = 6;

const timeAgo = (iso) => {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
};

// Severity is never colour alone. Each one carries a shape and a phrase,
// so it survives being printed, being colour-blind, and being glanced at.
const SEVERITY = {
  red: {
    label: 'Act today',
    fill: 'var(--rd-danger)',
    text: 'var(--rd-danger)',
    Icon: () => (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="7" x2="12" y2="13" strokeLinecap="round" />
        <line x1="12" y1="16.5" x2="12" y2="17" strokeLinecap="round" />
      </svg>
    ),
  },
  amber: {
    label: 'Needs a decision',
    fill: 'var(--rd-amber)',
    text: 'var(--rd-amber-text)',
    Icon: () => (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 4 L21 19 H3 Z" />
        <line x1="12" y1="10" x2="12" y2="14" strokeLinecap="round" />
        <line x1="12" y1="16.5" x2="12" y2="17" strokeLinecap="round" />
      </svg>
    ),
  },
};

const NeedsYouBell = ({ iconColor, btnBg, btnBorder }) => {
  const navigate = useNavigate();
  const { counts } = useAdminPendingCounts();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const cards = Array.isArray(counts.needsYou) ? counts.needsYou : [];
  const badge = counts.badge || { count: 0, severity: null };

  const s = {
    wrap: { position: 'relative' },
    btn: {
      position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '8px', borderRadius: '8px', border: `1px solid ${btnBorder}`, background: btnBg,
      color: iconColor, cursor: 'pointer',
    },
    // A number when something needs doing, in the colour of the worst of
    // it. Never a total and never "9+": see badgeFor.
    badge: {
      position: 'absolute', top: '-5px', right: '-5px', minWidth: '18px', height: '18px',
      padding: '0 5px', borderRadius: '9px', fontSize: '11px', fontWeight: 800,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: badge.severity === 'red' ? 'var(--rd-danger)' : 'var(--rd-amber)',
      color: '#ffffff',
    },
    // Nothing needs doing but something happened. A dot, not a number:
    // there is nothing to count down.
    dot: {
      position: 'absolute', top: '-2px', right: '-2px', width: '8px', height: '8px',
      borderRadius: '50%', background: 'var(--rd-accent)',
    },
    panel: {
      position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: '460px',
      maxHeight: '70vh', overflowY: 'auto', zIndex: 300,
      background: 'var(--rd-surface)', border: '1px solid var(--rd-line)',
      borderRadius: '16px', boxShadow: '0 12px 32px rgba(0,0,0,0.18)',
    },
    head: {
      position: 'sticky', top: 0, zIndex: 1, display: 'flex', alignItems: 'baseline',
      justifyContent: 'space-between', gap: '12px', padding: '14px 16px',
      background: 'var(--rd-surface)', borderBottom: '1px solid var(--rd-line)',
    },
    headTitle: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '17px', color: 'var(--rd-ink)' },
    body: { padding: '12px' },

    card: (sev) => ({
      position: 'relative', overflow: 'hidden',
      background: 'var(--rd-bg)', border: '1px solid var(--rd-line)',
      borderLeft: `4px solid ${SEVERITY[sev]?.fill || 'var(--rd-line)'}`,
      borderRadius: '12px', padding: '14px 16px', marginBottom: '10px',
    }),
    sevRow: { display: 'flex', alignItems: 'center', gap: '7px', fontSize: '11px', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase' },
    cardTitle: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '16px', color: 'var(--rd-ink)', margin: '7px 0 4px' },
    cardDetail: { fontSize: '13px', color: 'var(--rd-ink-muted)', margin: 0 },
    cardStatus: { fontSize: '12px', color: 'var(--rd-ink-faint)', margin: '6px 0 0' },
    cardActions: { display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' },
    primary: {
      minHeight: '36px', padding: '0 14px', borderRadius: '8px', border: 'none',
      background: 'var(--rd-accent)', color: 'var(--rd-on-accent)',
      font: 'inherit', fontSize: '13px', fontWeight: 700, cursor: 'pointer',
    },

    clear: { textAlign: 'center', padding: '28px 20px' },
    clearTitle: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '18px', color: 'var(--rd-ink)', marginBottom: '6px' },
    clearBody: { fontSize: '13px', color: 'var(--rd-ink-muted)', margin: 0 },

    section: {
      display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px',
      padding: '14px 4px 8px', borderTop: '1px solid var(--rd-line)', marginTop: '6px',
    },
    sectionTitle: { fontSize: '12px', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--rd-ink-faint)' },
    linkBtn: { border: 'none', background: 'none', padding: 0, font: 'inherit', fontSize: '12px', fontWeight: 600, color: 'var(--rd-accent-text)', cursor: 'pointer' },
    row: (read) => ({
      display: 'block', width: '100%', textAlign: 'left', padding: '9px 10px',
      borderRadius: '8px', border: 'none', font: 'inherit', cursor: 'pointer',
      background: read ? 'transparent' : 'var(--rd-unread)',
    }),
    rowTop: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px' },
    rowTitle: { fontSize: '13px', fontWeight: 700, color: 'var(--rd-ink)' },
    rowTime: { fontSize: '11px', color: 'var(--rd-ink-faint)', flexShrink: 0 },
    rowMsg: { fontSize: '12px', color: 'var(--rd-ink-muted)', marginTop: '2px' },
  };

  const go = (to) => { setOpen(false); navigate(to); };

  return (
    <div ref={ref} style={s.wrap}>
      <button
        type="button"
        style={s.btn}
        onClick={() => setOpen((v) => !v)}
        aria-label={badge.count
          ? `${badge.count} thing${badge.count === 1 ? '' : 's'} need${badge.count === 1 ? 's' : ''} you`
          : (unreadCount > 0 ? 'Recent activity' : 'Nothing needs you')}
      >
        <AnimatedNotificationIcon active={badge.count > 0} showDot={false} size={20} />
        {badge.count > 0 && <span style={s.badge}>{badge.count}</span>}
        {badge.count === 0 && unreadCount > 0 && <span style={s.dot} aria-hidden="true" />}
      </button>

      {open && (
        <div style={s.panel}>
          <div style={s.head}>
            <span style={s.headTitle}>Needs you</span>
            {unreadCount > 0 && (
              <button type="button" className="text-link-btn" style={s.linkBtn} onClick={markAllRead}>
                Mark activity read
              </button>
            )}
          </div>

          <div style={s.body}>
            {cards.length === 0 ? (
              <div style={s.clear}>
                <div style={s.clearTitle}>All clear</div>
                <p style={s.clearBody}>
                  Nothing is waiting on you. Anything that fixes itself, like a vehicle
                  coming back, will leave on its own.
                </p>
              </div>
            ) : (
              cards.map((c) => {
                const sev = SEVERITY[c.severity] || SEVERITY.amber;
                const { Icon } = sev;
                return (
                  <div key={c.key} style={s.card(c.severity)}>
                    <div style={{ ...s.sevRow, color: sev.text }}>
                      <Icon />
                      {sev.label}
                    </div>
                    <div style={s.cardTitle}>{c.title}</div>
                    {c.detail && <p style={s.cardDetail}>{c.detail}</p>}
                    {c.status && <p style={s.cardStatus}>{c.status}</p>}
                    {!!c.actions?.length && (
                      <div style={s.cardActions}>
                        {c.actions.map((a) => (
                          <button key={a.to} type="button" style={s.primary} onClick={() => go(a.to)}>
                            {a.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Past events, which is what the old list was for. Called
                "Recent activity" and not the design's "Since you last
                looked", because nothing records when anybody last
                looked — saying so would be inventing a fact. */}
            {notifications.length > 0 && (
              <>
                <div style={s.section}>
                  <span style={s.sectionTitle}>Recent activity</span>
                </div>
                {notifications.slice(0, LIMIT).map((n) => (
                  <button
                    key={n._id}
                    type="button"
                    style={s.row(n.read)}
                    onClick={() => { if (!n.read) markRead(n._id); if (n.link) go(n.link); }}
                  >
                    <span style={s.rowTop}>
                      <span style={s.rowTitle}>{n.title}</span>
                      <span style={s.rowTime}>{timeAgo(n.createdAt)}</span>
                    </span>
                    {n.message && <span style={s.rowMsg}>{n.message}</span>}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NeedsYouBell;
