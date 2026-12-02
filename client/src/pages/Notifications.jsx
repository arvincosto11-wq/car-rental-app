import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import BackButton from '../components/BackButton';
import Skeleton from '../components/Skeleton';
import { WarnGlyph } from '../components/Glyphs';
import usePageTitle from '../hooks/usePageTitle';
import api from '../api';
import { isLive, stepOf, toneOf, sentenceFor, actionKeysFor } from '../utils/myBookings';
import { formatPhDate } from '../utils/phTime';

// What a renter sees when they tap the bell.
//
// A page rather than the 320px dropdown it replaces, because on a 390px
// phone that dropdown was a panel almost as wide as the screen, hanging
// off a bell in the corner.
//
// WHAT A RENTER GETS IS NOT A QUEUE. They have one booking that matters,
// at most one thing to do about it, and a short list of what has
// happened. No categories, no snooze, no triage — all of that belongs to
// the admin, who is looking at everybody's bookings rather than their
// own.
//
// EVERY RULE HERE IS BORROWED, NOT WRITTEN. isLive, stepOf, toneOf,
// sentenceFor and actionKeysFor already decide all of this for the
// bookings page, and the one thing worse than a renter seeing nothing is
// a renter seeing two screens that disagree about the same booking.

// The four steps a booking goes through, matching stepOf: 0 requested,
// 1 confirmed, 2 picked up, 3 back.
//
// The design asked for "booked, paid, picked up, returned". The second
// one is "Confirmed" here because that is what the system actually
// tracks — a booking can be paid and still unconfirmed, and showing a
// step the office has not taken yet would be a promise we did not make.
const STEPS = ['Booked', 'Confirmed', 'Picked up', 'Returned'];

// What the renter can do about a booking, in the words they need, with
// where it happens. Only keys actionKeysFor actually returns.
//
// NOTHING HERE INVENTS A FLOW. The reference design asked for "Add a
// driver licence photo" with an upload button; there is no licence
// upload in this system and there deliberately never was — only the
// expiry date is held, and the licence itself is read at the counter
// (see utils/documents.js). A button for a screen that does not exist
// is worse than no button.
const ACTIONS = {
  pay: { label: 'Finish paying', to: '/my-bookings', why: 'Your card payment did not finish.' },
  offer: { label: 'Choose new dates', to: '/my-bookings', why: 'Those dates are no longer free. Pick new ones or take a refund.' },
  rate: { label: 'Rate this trip', to: '/my-bookings/rate', why: 'Tell us how it went. It takes a minute.' },
};

// How many updates to show before asking. "A short list" in the design,
// and a real account is the reason it has to be a number: this renter has
// 51 notifications, which rendered as a 6,886px page — a scroll with no
// end rather than a list with news in it.
const SHOWN = 15;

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

const Notifications = () => {
  usePageTitle('Notifications');
  const navigate = useNavigate();
  const { notifications, loaded, markRead, markAllRead, unreadCount } = useNotifications();
  const [bookings, setBookings] = useState([]);
  const [showAll, setShowAll] = useState(false);
  // Whether the bookings have been asked for yet, so the top of the page
  // can hold its shape instead of appearing a second late and pushing
  // everything down. On a cold server that second is nearer three.
  const [loadedBookings, setLoadedBookings] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get('/bookings/my')
      .then((res) => { if (alive) setBookings(Array.isArray(res.data) ? res.data : (res.data?.bookings || [])); })
      .catch(() => { if (alive) setBookings([]); })
      .finally(() => { if (alive) setLoadedBookings(true); });
    return () => { alive = false; };
  }, []);

  // The one booking worth putting at the top: live, and the soonest of
  // those. Somebody with three trips booked cares about the next one.
  const booking = useMemo(() => {
    const now = new Date();
    return bookings
      .filter((b) => isLive(b, now))
      .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0] || null;
  }, [bookings]);

  const tone = booking ? toneOf(booking) : null;
  const action = useMemo(() => {
    if (!booking) return null;
    const key = actionKeysFor(booking).find((k) => ACTIONS[k]);
    return key ? { key, ...ACTIONS[key] } : null;
  }, [booking]);

  const s = {
    page: { minHeight: '100vh', background: 'var(--rd-app-bg)' },
    wrap: { padding: '16px 16px 48px' },
    h1: {
      fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '26px',
      letterSpacing: '-0.015em', color: 'var(--rd-ink)', margin: '8px 0 18px',
    },
    card: {
      background: 'var(--rd-surface)', border: '1px solid var(--rd-line)',
      borderRadius: '12px', padding: '16px', marginBottom: '14px',
    },
    bookingRef: { fontSize: '12px', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--rd-ink-faint)', textTransform: 'uppercase' },
    vehicle: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '19px', color: 'var(--rd-ink)', margin: '4px 0 2px' },
    when: { fontSize: '13px', color: 'var(--rd-ink-muted)' },
    stepRow: { display: 'flex', gap: '6px', margin: '14px 0 8px' },
    stepBar: (done) => ({
      flex: 1, height: '4px', borderRadius: '999px',
      background: done ? 'var(--rd-accent)' : 'var(--rd-line)',
    }),
    stepLabels: { display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--rd-ink-faint)' },
    status: { fontSize: '13px', color: 'var(--rd-ink)', marginTop: '10px' },

    // Amber is never the only signal: the glyph and the words say it too.
    actionCard: {
      background: 'var(--rd-surface)', border: '1px solid var(--rd-amber-line)',
      borderLeft: '4px solid var(--rd-amber)', borderRadius: '12px',
      padding: '16px', marginBottom: '14px',
    },
    actionHead: { display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--rd-amber-text)', fontSize: '12px', fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' },
    actionTitle: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '17px', color: 'var(--rd-ink)', margin: '8px 0 4px' },
    actionWhy: { fontSize: '13px', color: 'var(--rd-ink-muted)', margin: '0 0 14px' },
    actionBtn: {
      display: 'block', width: '100%', minHeight: '44px', border: 'none',
      borderRadius: '8px', background: 'var(--rd-accent)', color: 'var(--rd-on-accent)',
      fontSize: '15px', fontWeight: 700, cursor: 'pointer',
    },

    sectionRow: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', margin: '22px 0 10px' },
    section: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '17px', color: 'var(--rd-ink)' },
    list: { display: 'flex', flexDirection: 'column', gap: '2px' },
    row: (read) => ({
      display: 'block', width: '100%', textAlign: 'left', minHeight: '44px',
      padding: '12px 14px', borderRadius: '10px', border: 'none', cursor: 'pointer',
      background: read ? 'transparent' : 'var(--rd-unread)',
      font: 'inherit',
    }),
    rowTop: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px' },
    rowTitle: { fontSize: '14px', fontWeight: 700, color: 'var(--rd-ink)' },
    rowTime: { fontSize: '12px', color: 'var(--rd-ink-faint)', flexShrink: 0 },
    rowMsg: { fontSize: '13px', color: 'var(--rd-ink-muted)', marginTop: '3px' },
    // .text-link-btn only handles the hover; the chrome has to come off
    // here, which is what every other caller of it does too.
    linkBtn: {
      border: 'none', background: 'none', padding: 0, font: 'inherit',
      fontSize: '13px', fontWeight: 600, color: 'var(--rd-accent-text)', cursor: 'pointer',
    },
    moreBtn: {
      width: '100%', minHeight: '44px', marginTop: '10px',
      border: '1px solid var(--rd-line-strong)', background: 'transparent',
      borderRadius: '10px', font: 'inherit', fontSize: '14px', fontWeight: 600,
      color: 'var(--rd-ink)', cursor: 'pointer',
    },
    empty: {
      textAlign: 'center', padding: '40px 20px', background: 'var(--rd-surface)',
      border: '1px solid var(--rd-line)', borderRadius: '12px',
    },
    emptyTitle: { fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '18px', color: 'var(--rd-ink)', marginBottom: '6px' },
    emptyBody: { fontSize: '13px', color: 'var(--rd-ink-muted)', margin: 0 },
  };

  const step = booking ? stepOf(booking) : -1;
  const shown = showAll ? notifications : notifications.slice(0, SHOWN);

  return (
    <div className="rd-page" style={s.page}>
      <div className="rd-notif" style={s.wrap}>
        <BackButton onClick={() => navigate(-1)} />
        <h1 style={s.h1}>Notifications</h1>

        <div className="rd-notif-top">
        {/* The booking's shape while it is on its way, so the updates
            below do not jump down when it lands. */}
        {!loadedBookings && (
          <div style={s.card} aria-hidden="true">
            <Skeleton width="90px" height="11px" />
            <Skeleton width="60%" height="21px" style={{ margin: '10px 0 8px' }} />
            <Skeleton width="80%" height="13px" />
            <Skeleton height="4px" style={{ margin: '18px 0 20px' }} />
            <Skeleton width="45%" height="13px" />
          </div>
        )}
        {loadedBookings && booking && (
          <div style={s.card}>
            <span style={s.bookingRef}>Your booking</span>
            <div style={s.vehicle}>
              {booking.car ? `${booking.car.brand} ${booking.car.model}` : 'Your vehicle'}
              {booking.locationName ? `, ${booking.locationName}` : ''}
            </div>
            <div style={s.when}>
              Pick-up {formatPhDate(booking.startDate, { weekday: 'short', day: 'numeric', month: 'short' })}
              {' · '}
              Return {formatPhDate(booking.endDate, { weekday: 'short', day: 'numeric', month: 'short' })}
            </div>

            <div style={s.stepRow} aria-hidden="true">
              {STEPS.map((label, i) => <div key={label} style={s.stepBar(i <= step)} />)}
            </div>
            <div style={s.stepLabels}>
              {STEPS.map((label) => <span key={label}>{label}</span>)}
            </div>
            <div style={s.status}>{sentenceFor(booking)}</div>
          </div>
        )}

        {loadedBookings && action && (tone === 'amber' || tone === 'red') && (
          <div style={s.actionCard}>
            <div style={s.actionHead}>
              <WarnGlyph size={15} />
              Needs you
            </div>
            <div style={s.actionTitle}>{action.label}</div>
            <p style={s.actionWhy}>{action.why}</p>
            <button type="button" style={s.actionBtn} onClick={() => navigate(action.to)}>
              {action.label}
            </button>
          </div>
        )}

        </div>

        <div className="rd-notif-updates">
        <div style={s.sectionRow}>
          <span style={s.section}>Updates</span>
          {unreadCount > 0 && (
            <button type="button" className="text-link-btn" style={s.linkBtn} onClick={markAllRead}>
              Mark all read
            </button>
          )}
        </div>

        {/* Only once we have actually asked. "Nothing new" during the
            first second is a lie to somebody with fifty of them. */}
        {!loaded ? null : notifications.length === 0 ? (
          <div style={s.empty}>
            <div style={s.emptyTitle}>Nothing new</div>
            <p style={s.emptyBody}>
              When your booking changes or a payment goes through, you will see it here.
            </p>
          </div>
        ) : (
          <div style={s.list}>
            {shown.map((n) => (
              <button
                key={n._id}
                type="button"
                style={s.row(n.read)}
                onClick={() => {
                  if (!n.read) markRead(n._id);
                  if (n.link) navigate(n.link);
                }}
              >
                <span style={s.rowTop}>
                  <span style={s.rowTitle}>{n.title}</span>
                  <span style={s.rowTime}>{timeAgo(n.createdAt)}</span>
                </span>
                {n.message && <span style={s.rowMsg}>{n.message}</span>}
              </button>
            ))}
            {!showAll && notifications.length > SHOWN && (
              <button type="button" style={s.moreBtn} onClick={() => setShowAll(true)}>
                Show all {notifications.length}
              </button>
            )}
          </div>
        )}
        </div>

      </div>
    </div>
  );
};

export default Notifications;
