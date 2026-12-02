import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import { AnimatedNotificationIcon } from './AnimatedStateIcons';
import { GOLD, GOLD_DARK, ON_GOLD, goldInk} from '../theme';

const DROPDOWN_LIMIT = 8;

const timeAgo = (dateStr) => {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
};

// Bell icon + unread badge + dropdown, used in both the client/consignor
// Navbar and the admin top bar. Notification data itself comes from
// NotificationContext (shared with any nav item badges), not fetched here.
// viewAllTo: where "View All" should go, when there is somewhere to go.
//
// The renter navbar passes /notifications and gets the page. The admin
// top bar passes nothing and keeps the old behaviour of expanding this
// panel, because the admin's own design is a separate piece of work and
// half-moving them would leave the admin with a link to a page written
// for somebody else's problem.
const NotificationBell = ({ isDark, iconColor, btnBg, btnBorder, viewAllTo }) => {
  const navigate = useNavigate();
  const { notifications, unreadCount, markRead, markAllRead, deleteNotification } = useNotifications();
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setShowAll(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleItemClick = async (n) => {
    setOpen(false);
    if (!n.read) markRead(n._id);
    if (n.link) navigate(n.link);
  };

  const handleDelete = (e, id) => {
    e.stopPropagation();
    deleteNotification(id);
  };

  const handleViewAll = () => {
    if (viewAllTo) { setOpen(false); navigate(viewAllTo); return; }
    setShowAll(true);
  };

  const s = {
    wrap: { position: 'relative' },
    btn: {
      position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '8px', borderRadius: '8px', border: `1px solid ${btnBorder}`, background: btnBg,
      color: iconColor, cursor: 'pointer',
    },
    badge: {
      position: 'absolute', top: '-4px', right: '-4px', minWidth: '16px', height: '16px',
      borderRadius: '20px', background: '#dc2626', color: '#fff', fontSize: '10px', fontWeight: '700',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 3px',
    },
    panel: {
      position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: '320px', maxHeight: '400px',
      overflowY: 'auto', background: 'var(--rd-surface)', border: '1px solid var(--rd-line)',
      borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.16)', zIndex: 300,
    },
    header: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px',
      borderBottom: '1px solid var(--rd-chip)',
    },
    headerTitle: { fontSize: '13px', fontWeight: '700', color: 'var(--rd-ink)' },
    markAllBtn: { background: 'none', border: 'none', color: goldInk(isDark), fontSize: '11px', cursor: 'pointer', fontWeight: '600' },
    item: (read) => ({
      display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', border: 'none',
      borderBottom: '1px solid var(--rd-chip)', cursor: 'pointer',
      background: read ? 'transparent' : (isDark ? 'rgba(140, 192, 122,0.08)' : 'rgba(63, 111, 58,0.06)'),
    }),
    itemTitleRow: { display: 'flex', alignItems: 'center', gap: '6px' },
    dot: { width: '6px', height: '6px', borderRadius: '50%', background: isDark ? GOLD_DARK : GOLD, flexShrink: 0 },
    itemTitle: { fontSize: '12px', fontWeight: '600', color: 'var(--rd-ink)', flex: 1 },
    itemMsg: { fontSize: '11px', color: 'var(--rd-ink-muted)', marginTop: '2px' },
    itemTime: { fontSize: '10px', color: 'var(--rd-ink-faint)', marginTop: '4px' },
    deleteBtn: {
      background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', flexShrink: 0,
      color: 'var(--rd-ink-faint)', fontSize: '14px', lineHeight: 1,
    },
    empty: { padding: '24px 14px', textAlign: 'center', fontSize: '12px', color: 'var(--rd-ink-muted)' },
    viewAllBtn: {
      display: 'block', width: '100%', textAlign: 'center', padding: '10px', border: 'none', background: 'none',
      color: goldInk(isDark), fontSize: '12px', fontWeight: '700', cursor: 'pointer',
    },
  };

  return (
    <div ref={ref} style={s.wrap}>
      <button style={s.btn} onClick={() => { setOpen((v) => !v); setShowAll(false); }} aria-label="Notifications">
        <AnimatedNotificationIcon active={unreadCount > 0} showDot={false} size={20} />
        {unreadCount > 0 && <span style={s.badge}>{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      <AnimatePresence>
      {open && (
        <motion.div
          style={s.panel}
          initial={{ opacity: 0, scale: 0.96, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -6 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
        >
          <div style={s.header}>
            <span style={s.headerTitle}>Notifications</span>
            {unreadCount > 0 && <button className="text-link-btn" style={s.markAllBtn} onClick={markAllRead}>Mark all read</button>}
          </div>
          {notifications.length === 0 ? (
            <div style={s.empty}>No notifications yet.</div>
          ) : (
            <>
              {(showAll ? notifications : notifications.slice(0, DROPDOWN_LIMIT)).map((n) => (
                <div
                  key={n._id}
                  style={s.item(n.read)}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleItemClick(n)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) handleItemClick(n); }}
                >
                  <div style={s.itemTitleRow}>
                    {!n.read && <span style={s.dot} />}
                    <span style={s.itemTitle}>{n.title}</span>
                    <button
                      type="button"
                      className="icon-toggle-btn"
                      style={s.deleteBtn}
                      onClick={(e) => handleDelete(e, n._id)}
                      aria-label="Delete notification"
                    >
                      ×
                    </button>
                  </div>
                  {n.message && <div style={s.itemMsg}>{n.message}</div>}
                  <div style={s.itemTime}>{timeAgo(n.createdAt)}</div>
                </div>
              ))}
              {!showAll && notifications.length > DROPDOWN_LIMIT && (
                <button className="text-link-btn" style={s.viewAllBtn} onClick={handleViewAll}>View All</button>
              )}
            </>
          )}
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationBell;
