import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import useRenterFocus from '../hooks/useRenterFocus';
import { AnimatedNotificationIcon } from './AnimatedStateIcons';
import { WarnGlyph } from './Glyphs';
import { formatPhDate } from '../utils/phTime';

// The renter's bell: a panel, and a way through to the whole page.
//
// Same shape as the admin's, which is deliberate — one bell, one idea of
// what opening it does. What differs is what goes in it, because the two
// are asked different questions. The admin's lists everybody's live
// problems; this one holds the single thing waiting on this person and a
// few recent updates, then gets out of the way.
//
// The action card is the point of opening it. Somebody with an unpaid
// booking should see that without reading a list, which is why the panel
// is not simply the first few notifications.
//
// What needs them is decided by useRenterFocus, shared with the page, so
// the two cannot contradict each other.

const SHOWN = 3;

const timeAgo = (iso) => {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d`;
  return formatPhDate(iso, { day: 'numeric', month: 'short' });
};

const RenterBell = ({ iconColor, btnBg, btnBorder }) => {
  const navigate = useNavigate();
  const { notifications, loaded, unreadCount, markRead, markAllRead } = useNotifications();
  const { action, needsYou } = useRenterFocus();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const s = {
    wrap: { position: 'relative' },
    btn: {
      position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '8px', borderRadius: '8px', border: `1px solid ${btnBorder}`, background: btnBg,
      color: iconColor, cursor: 'pointer',
    },
    badge: {
      position: 'absolute', top: '-5px', right: '-5px', minWidth: '18px', height: '18px',
      padding: '0 5px', borderRadius: '9px', fontSize: '11px', fontWeight: 800,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--rd-danger)', color: '#ffffff',
    },
    panel: {
      position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: '380px',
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
    linkBtn: { border: 'none', background: 'none', padding: 0, font: 'inherit', fontSize: '12px', fontWeight: 600, color: 'var(--rd-accent-text)', cursor: 'pointer' },
    body: { padding: '12px' },

    // Amber is never the only signal: the glyph and the words carry it too.
    card: {
      background: 'var(--rd-bg)', border: '1px solid var(--rd-line)',
      borderLeft: '4px solid var(--rd-amber)', borderRadius: '12px',
      padding: '14px 16px', marginBottom: '10px',
    },
    cardHead: { display: 'flex', alignItems: 'center', gap: '7px', color: 'var(--rd-amber-text)', fontSize: '11px', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase' },
    cardTitle: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '16px', color: 'var(--rd-ink)', margin: '7px 0 4px' },
    cardWhy: { fontSize: '13px', color: 'var(--rd-ink-muted)', margin: '0 0 12px' },
    primary: {
      display: 'block', width: '100%', minHeight: '40px', border: 'none', borderRadius: '8px',
      background: 'var(--rd-accent)', color: 'var(--rd-on-accent)',
      font: 'inherit', fontSize: '14px', fontWeight: 700, cursor: 'pointer',
    },

    section: {
      padding: '14px 4px 8px', borderTop: needsYou ? '1px solid var(--rd-line)' : 'none',
      marginTop: needsYou ? '6px' : 0,
      fontSize: '12px', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase',
      color: 'var(--rd-ink-faint)',
    },
    row: (read) => ({
      display: 'block', width: '100%', textAlign: 'left', padding: '9px 10px',
      borderRadius: '8px', border: 'none', font: 'inherit', cursor: 'pointer',
      background: read ? 'transparent' : 'var(--rd-unread)',
    }),
    rowTop: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px' },
    rowTitle: { fontSize: '13px', fontWeight: 700, color: 'var(--rd-ink)' },
    rowTime: { fontSize: '11px', color: 'var(--rd-ink-faint)', flexShrink: 0 },
    rowMsg: { fontSize: '12px', color: 'var(--rd-ink-muted)', marginTop: '2px' },
    empty: { padding: '22px 12px', textAlign: 'center', fontSize: '13px', color: 'var(--rd-ink-muted)' },
    // Pinned to the bottom of the panel rather than sitting after the
    // list. With an action card and three updates the panel is already
    // taller than it is allowed to be, and a way out that you have to
    // scroll to find is one most people will not find.
    foot: {
      position: 'sticky', bottom: 0, padding: '10px 12px',
      background: 'var(--rd-surface)', borderTop: '1px solid var(--rd-line)',
    },
    more: {
      width: '100%', minHeight: '40px',
      border: '1px solid var(--rd-line-strong)', background: 'transparent',
      borderRadius: '10px', font: 'inherit', fontSize: '13px', fontWeight: 700,
      color: 'var(--rd-ink)', cursor: 'pointer',
    },
  };

  const go = (to) => { setOpen(false); navigate(to); };

  return (
    <div ref={ref} style={s.wrap}>
      <button
        type="button"
        style={s.btn}
        onClick={() => setOpen((v) => !v)}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
      >
        <AnimatedNotificationIcon active={unreadCount > 0} showDot={false} size={20} />
        {unreadCount > 0 && <span style={s.badge}>{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      {open && (
        <div style={s.panel}>
          <div style={s.head}>
            <span style={s.headTitle}>Notifications</span>
            {unreadCount > 0 && (
              <button type="button" className="text-link-btn" style={s.linkBtn} onClick={markAllRead}>
                Mark all read
              </button>
            )}
          </div>

          <div style={s.body}>
            {needsYou && (
              <div style={s.card}>
                <div style={s.cardHead}>
                  <WarnGlyph size={14} />
                  Needs you
                </div>
                <div style={s.cardTitle}>{action.label}</div>
                <p style={s.cardWhy}>{action.why}</p>
                <button type="button" style={s.primary} onClick={() => go(action.to)}>
                  {action.label}
                </button>
              </div>
            )}

            {/* Only once the first fetch has come back: "Nothing yet" in
                the meantime is a lie to somebody who has fifty. */}
            {loaded && notifications.length === 0 ? (
              <div style={s.empty}>Nothing new.</div>
            ) : (
              <>
                <div style={s.section}>Recent activity</div>
                {notifications.slice(0, SHOWN).map((n) => (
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

          {/* Always offered, even with nothing in the list: the page
              carries the booking and its progress, which this does not,
              so there is something there either way. */}
          <div style={s.foot}>
            <button type="button" style={s.more} onClick={() => go('/notifications')}>
              View more
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RenterBell;
