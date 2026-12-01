import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import BackButton from '../../components/BackButton';
import Skeleton from '../../components/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import usePageTitle from '../../hooks/usePageTitle';
import { GOLD, GOLD_DARK, ON_GOLD, goldInk} from '../../theme';
import api from '../../api';
import { phHour } from '../../utils/phTime';
import { fallsOn, sameSquare, todaySquare, monthSquare } from '../../utils/calendarDay';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Cancelled is neutral and struck through, never red: red on this page
// means something needs doing, and a booking called off last month does
// not. The edge colour is the 3px rule down the left of a chip.
const STATUS_ORDER = ['pending', 'confirmed', 'completed', 'cancelled'];

// Which square a booking belongs on is a rule, not a detail of this
// component, so it lives in utils/calendarDay.js where it can be tested.
// See the note at the top of that file for what it got wrong.

const buildGrid = (year, month) => {
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = startWeekday - 1; i >= 0; i--) {
    cells.push({ date: new Date(year, month - 1, daysInPrevMonth - i), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month, d), inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1].date;
    const next = new Date(last);
    next.setDate(last.getDate() + 1);
    cells.push({ date: next, inMonth: false });
  }
  return cells;
};

const CHIP_LIMIT = 2;

const BookingsCalendar = () => {
  usePageTitle('Bookings Calendar');
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(() => monthSquare(new Date()));
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const res = await api.get('/bookings/all');
        setBookings(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchBookings();
  }, []);

  // What MOVES on a day, rather than what is merely out on it. A vehicle
  // sitting with a client all week is not a thing anybody does something
  // about; the mornings it leaves and comes back are. Whether a given
  // vehicle is free on a date is still answered on its own calendar, in
  // Block Dates.
  const pickupsOn = (day) => bookings
    .filter((b) => fallsOn(b.startDate, day))
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
  const returnsOn = (day) => bookings
    .filter((b) => fallsOn(b.endDate, day))
    .sort((a, b) => new Date(a.endDate) - new Date(b.endDate));

  const hourLabel = (b, which) => {
    if (!b.hasPickupTime) return 'all day';
    const h = phHour(which === 'end' ? b.endDate : b.startDate);
    return `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`;
  };

  // Today's date where the business is, as a square, so it can be compared
  // against the ones the grid builds. Declared before the panel below,
  // which reads it — a const used above its own declaration is a blank
  // page, not a warning.
  const today = todaySquare();

  // The panel always has a day: the one picked, or today, or the first of
  // the month being looked at. An empty panel beside a full month is a
  // question nobody asked.
  const panelDay = selectedDay
    || (cursor.getMonth() === today.getMonth() && cursor.getFullYear() === today.getFullYear()
      ? today
      : new Date(cursor));
  const panelOut = pickupsOn(panelDay);
  const panelBack = returnsOn(panelDay);

  const grid = buildGrid(cursor.getFullYear(), cursor.getMonth());

  // Changing month clears the chosen day. The panel described a date the
  // grid was no longer showing — click the 11th, page forward to January,
  // and the panel still read 11 November.
  const goToMonth = (offset) => {
    setSelectedDay(null);
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + offset, 1));
  };
  // And "Today" means today, which it did not: it moved the grid and left
  // the panel on whatever had been clicked.
  const goToToday = () => {
    setSelectedDay(null);
    setCursor(monthSquare(new Date()));
  };

  const card = isDark ? '#242526' : '#ffffff';
  const line = isDark ? '#3a3b3c' : '#e3e5e8';
  const divider = isDark ? '#303132' : '#eef0f2';
  const text = isDark ? '#e4e6eb' : '#1a1a1a';
  const text2 = isDark ? '#b0b3b8' : '#4b5563';
  const text3 = isDark ? '#8a8d91' : '#6b7280';
  const ink = goldInk(isDark);
  const gold = isDark ? GOLD_DARK : GOLD;
  const goldTint = isDark ? 'rgba(140, 192, 122,0.12)' : '#e8f1e5';
  const goldLine = isDark ? 'rgba(140, 192, 122,0.45)' : '#bcd9b5';

  const s = {
    headerRow: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' },
    title: { fontSize: '22px', fontWeight: '700', color: isDark ? '#e4e6eb' : '#1a1a1a', marginTop: '10px', marginBottom: '4px' },
    subtitle: { fontSize: '13px', color: isDark ? '#b0b3b8' : '#6b7280', marginBottom: '18px' },
    navRow: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' },
    navBtn: { padding: '7px 12px', fontSize: '13px', fontWeight: '600', border: `1px solid ${isDark ? '#3a3b3c' : '#d1d5db'}`, borderRadius: '8px', background: isDark ? '#242526' : '#fff', color: isDark ? '#e4e6eb' : '#1a1a1a', cursor: 'pointer' },
    todayBtn: { padding: '7px 14px', fontSize: '12px', fontWeight: '700', border: 'none', borderRadius: '8px', background: isDark ? GOLD_DARK : GOLD, color: ON_GOLD, cursor: 'pointer' },
    monthLabel: { fontSize: '17px', fontWeight: '700', color: isDark ? '#e4e6eb' : '#1a1a1a', minWidth: '160px' },
    legendRow: { display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '14px' },
    legendItem: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: isDark ? '#b0b3b8' : '#6b7280' },
    legendDot: (color) => ({ width: '8px', height: '8px', borderRadius: '50%', background: color, flexShrink: 0 }),
    grid: { display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1px', background: isDark ? '#3a3b3c' : '#e5e7eb', border: `1px solid ${isDark ? '#3a3b3c' : '#e5e7eb'}`, borderRadius: '10px', overflow: 'hidden' },
    weekdayCell: { background: isDark ? '#242526' : '#f9fafb', padding: '8px', textAlign: 'center', fontSize: '11px', fontWeight: '700', color: isDark ? '#b0b3b8' : '#6b7280', textTransform: 'uppercase' },
    // The third argument is the one the cells have been passing all along
    // and this did not take, so picking a day changed nothing on the grid —
    // the only ring on screen was today's.
    dayCell: (inMonth, isToday, isSelected) => ({
      background: isSelected ? goldTint : card,
      minHeight: '112px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px',
      alignItems: 'stretch', textAlign: 'left', border: 'none', cursor: 'pointer',
      opacity: inMonth ? 1 : 0.45,
      boxShadow: isSelected
        ? `inset 0 0 0 2px ${gold}`
        : isToday ? `inset 0 0 0 1px ${goldLine}` : 'none',
    }),
    // A circle, filled when it is today, as the design draws it.
    dayNum: (isToday) => ({
      width: '24px', height: '24px', borderRadius: '50%', flexShrink: 0,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '12px', fontWeight: isToday ? '800' : '600',
      background: isToday ? gold : 'transparent',
      color: isToday ? ON_GOLD : text,
    }),
    // Takes the status, not a colour: it used to take a colour, and when the
    // cells started passing the status instead the browser quietly dropped
    // "3px solid confirmed" and every chip came out plain.
    chip: (status) => ({
      display: 'block', fontSize: '11.5px', fontWeight: '600', padding: '3px 7px',
      borderRadius: '5px', borderLeft: `3px solid ${s.tone(status).edge}`,
      background: s.tone(status).bg, color: s.tone(status).fg,
      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left',
      textDecoration: status === 'cancelled' ? 'line-through' : 'none',
    }),
    moreBtn: { fontSize: '10px', background: 'none', border: 'none', color: goldInk(isDark), cursor: 'pointer', fontWeight: '700', textAlign: 'left', padding: 0 },
    modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' },
    modalContent: { background: isDark ? '#242526' : '#fff', borderRadius: '12px', padding: '24px', maxWidth: '480px', width: '100%', maxHeight: '80vh', overflow: 'auto' },
    modalTitle: { fontSize: '17px', fontWeight: '700', color: isDark ? '#e4e6eb' : '#1a1a1a', marginBottom: '14px' },
    bookingRow: { padding: '10px 0', borderBottom: `1px solid ${isDark ? '#3a3b3c' : '#f3f4f6'}` },
    bookingTop: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' },
    bookingCar: { fontSize: '13px', fontWeight: '600', color: isDark ? '#e4e6eb' : '#1a1a1a' },
    statusBadge: (color) => ({ fontSize: '10px', fontWeight: '700', color: '#fff', background: color, padding: '2px 8px', borderRadius: '20px', textTransform: 'capitalize' }),
    bookingMeta: { fontSize: '12px', color: isDark ? '#b0b3b8' : '#6b7280' },
    closeBtn: { marginTop: '16px', width: '100%', padding: '10px', background: isDark ? '#3a3b3c' : '#f3f4f6', color: isDark ? '#e4e6eb' : '#374151', border: 'none', borderRadius: '8px', fontSize: '14px', cursor: 'pointer' },
  
    // ── Month beside a day (design 1a) ────────────────────────────────
    split: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: '18px', alignItems: 'start' },
    dayTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' },
    backCount: { fontSize: '10.5px', color: text3 },
    tone: (status) => ({
      pending: { bg: isDark ? 'rgba(217,119,6,0.15)' : '#fef3c7', fg: isDark ? '#fbbf24' : '#92400e', edge: isDark ? '#f59e0b' : '#d97706' },
      confirmed: { bg: isDark ? 'rgba(22,163,74,0.15)' : '#d1fae5', fg: isDark ? '#86efac' : '#065f46', edge: isDark ? '#22c55e' : '#16a34a' },
      completed: { bg: isDark ? 'rgba(37,99,235,0.15)' : '#dbeafe', fg: isDark ? '#93c5fd' : '#1e40af', edge: isDark ? '#3b82f6' : '#2563eb' },
      cancelled: { bg: isDark ? '#303132' : '#f1f2f4', fg: text2, edge: isDark ? '#6b7280' : '#9ca3af' },
    }[status] || { bg: isDark ? '#303132' : '#f1f2f4', fg: text2, edge: '#9ca3af' }),
    legendSwatch: (status) => ({
      width: '12px', height: '12px', borderRadius: '3px', display: 'inline-block',
      background: s.tone(status).bg,
      borderLeft: `3px solid ${s.tone(status).edge}`,
    }),
    pill: (status) => ({
      fontSize: '10px', fontWeight: '800', letterSpacing: '0.05em', textTransform: 'uppercase',
      padding: '3px 8px', borderRadius: '20px', whiteSpace: 'nowrap',
      background: s.tone(status).bg, color: s.tone(status).fg,
      textDecoration: status === 'cancelled' ? 'line-through' : 'none',
    }),

    panel: {
      position: 'sticky', top: '20px',
      background: card, border: `1px solid ${line}`, borderRadius: '16px', padding: '18px 20px',
    },
    panelTitle: { fontSize: '17px', fontWeight: '800', color: text, margin: 0 },
    panelSummary: { fontSize: '12.5px', color: text3, margin: '4px 0 16px' },
    group: { marginBottom: '16px' },
    groupLabel: {
      fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.1em', textTransform: 'uppercase',
      color: text3, marginBottom: '6px',
    },
    groupEmpty: { fontSize: '12.5px', color: text3, margin: 0 },
    // The row's highlight needs room inside it, but the text still has to
    // line up with the headings above it — so the padding is pulled back
    // out again with the matching negative margin, into the panel's own
    // 20px. The radius matches the card the row sits in.
    panelRow: {
      display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr) auto', gap: '10px', alignItems: 'center',
      width: 'calc(100% + 20px)', margin: '0 -10px', padding: '9px 10px', borderRadius: '10px',
      background: 'transparent', border: 'none',
      borderTop: `1px solid ${divider}`, textAlign: 'left', cursor: 'pointer',
    },
    panelTime: { fontSize: '12.5px', fontWeight: '800', color: text },
    panelClient: { display: 'block', fontSize: '13px', fontWeight: '700', color: text },
    panelMeta: {
      display: 'block', fontSize: '11.5px', color: text3,
      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    },
    panelLink: {
      border: 'none', background: 'transparent', padding: 0, cursor: 'pointer',
      font: 'inherit', fontSize: '12.5px', fontWeight: '700', color: ink,
    },
  };

  return (
    <AdminLayout activePage="Manage Bookings">
      <BackButton text="Back to Manage Bookings" onClick={() => navigate('/admin/manage-bookings')} />
      <div style={s.headerRow}>
        <div>
          <h1 style={s.title}>Bookings Calendar</h1>
          <p style={s.subtitle}>What goes out and what comes back, day by day. Read-only — bookings are handled in Manage Bookings.</p>
        </div>
      </div>

      {loading ? (
        <Skeleton height="500px" radius="12px" isDark={isDark} />
      ) : (
        <>
          <div style={s.navRow}>
            <button style={s.navBtn} onClick={() => goToMonth(-1)} aria-label="Previous month">‹</button>
            <span style={s.monthLabel}>{MONTH_LABELS[cursor.getMonth()]} {cursor.getFullYear()}</span>
            <button style={s.navBtn} onClick={() => goToMonth(1)} aria-label="Next month">›</button>
            <button style={s.todayBtn} onClick={goToToday}>Today</button>
          </div>

          <div style={s.legendRow}>
            {STATUS_ORDER.map((status) => (
              <span key={status} style={s.legendItem}>
                <span style={s.legendSwatch(status)} />
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </span>
            ))}
          </div>

          <div style={s.split}>
          <div style={s.grid}>
            {WEEKDAY_LABELS.map((wd) => (
              <div key={wd} style={s.weekdayCell}>{wd}</div>
            ))}
            {grid.map(({ date, inMonth }, i) => {
              const out = pickupsOn(date);
              const back = returnsOn(date);
              const isToday = sameSquare(date, today);
              const isSelected = selectedDay && sameSquare(date, selectedDay);
              return (
                <button
                  key={i}
                  type="button"
                  style={s.dayCell(inMonth, isToday, isSelected)}
                  aria-pressed={!!isSelected}
                  aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}: ${out.length} pickup${out.length === 1 ? '' : 's'}, ${back.length} return${back.length === 1 ? '' : 's'}`}
                  onClick={() => setSelectedDay(date)}
                >
                  <span style={s.dayTop}>
                    <span style={s.dayNum(isToday)}>{date.getDate()}</span>
                    {back.length > 0 && <span style={s.backCount}>{back.length} back</span>}
                  </span>
                  {out.slice(0, CHIP_LIMIT).map((b) => (
                    <span
                      key={b._id}
                      style={s.chip(b.status)}
                      title={`${b.car?.brand} ${b.car?.model} · ${b.user?.name} · ${b.status}`}
                    >
                      {hourLabel(b)} · {b.car?.model}
                    </span>
                  ))}
                  {out.length > CHIP_LIMIT && (
                    <span style={s.moreBtn}>+{out.length - CHIP_LIMIT} more</span>
                  )}
                </button>
              );
            })}
          </div>

          <div style={s.panel} aria-live="polite">
            <h2 style={s.panelTitle}>
              {panelDay.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' })}
              {sameSquare(panelDay, today) ? ' · Today' : ''}
            </h2>
            <p style={s.panelSummary}>
              {panelOut.length} going out · {panelBack.length} coming back
            </p>

            {[['Pickups', panelOut, 'start'], ['Returns', panelBack, 'end']].map(([label, list, which]) => (
              <div key={label} style={s.group}>
                <div style={s.groupLabel}>{label} · {list.length}</div>
                {list.length === 0 ? (
                  <p style={s.groupEmpty}>None</p>
                ) : list.map((b) => (
                  <button
                    key={b._id}
                    type="button"
                    className="list-row-btn"
                    style={s.panelRow}
                    // Carries which booking was clicked, and where to come
                    // back to. Without the id this landed on whatever
                    // Manage Bookings happened to show first, which on a
                    // row naming a client reads as the click being ignored.
                    onClick={() => navigate(
                      `/admin/manage-bookings?booking=${b._id}&return=/admin/bookings-calendar`,
                    )}
                  >
                    <span style={s.panelTime}>{hourLabel(b, which)}</span>
                    <span style={{ minWidth: 0 }}>
                      <span style={s.panelClient}>{b.user?.name || 'Unknown'}</span>
                      <span style={s.panelMeta}>
                        {b.car?.brand} {b.car?.model} · {b.totalDays} day{b.totalDays === 1 ? '' : 's'}
                      </span>
                    </span>
                    <span style={s.pill(b.status)}>{b.status}</span>
                  </button>
                ))}
              </div>
            ))}

            <button type="button" className="text-link-btn" style={s.panelLink} onClick={() => navigate('/admin/manage-bookings')}>
              Open these in Manage Bookings →
            </button>
          </div>
          </div>
        </>
      )}

    </AdminLayout>
  );
};

export default BookingsCalendar;
