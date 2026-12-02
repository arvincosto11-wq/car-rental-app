import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import { AnimatedNotificationIcon } from './AnimatedStateIcons';

// The renter's bell: a way to the notifications page, not a panel.
//
// It replaces a 320px dropdown that hung off this corner. On a phone that
// panel was almost as wide as the screen and had to hold a booking, a
// thing to do about it and a list of updates — which is a page, and is
// now pages/Notifications.jsx.
//
// So this is deliberately almost nothing: an icon, a count, and a
// destination. Everything the dropdown used to do happens there, with
// room to do it in.
//
// The count is capped at 9+, which is honest here in a way it was not on
// the admin bell. A renter's unread notifications are all about their own
// bookings, so a small number is a real number; the admin's counted
// everybody's and sat at 9+ forever, which is why that one now counts
// live problems instead.
const RenterBell = ({ iconColor, btnBg, btnBorder }) => {
  const navigate = useNavigate();
  const { unreadCount } = useNotifications();

  const s = {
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
  };

  return (
    <button
      type="button"
      style={s.btn}
      onClick={() => navigate('/notifications')}
      aria-label={unreadCount > 0
        ? `Notifications, ${unreadCount} unread`
        : 'Notifications'}
    >
      <AnimatedNotificationIcon active={unreadCount > 0} showDot={false} size={20} />
      {unreadCount > 0 && <span style={s.badge}>{unreadCount > 9 ? '9+' : unreadCount}</span>}
    </button>
  );
};

export default RenterBell;
