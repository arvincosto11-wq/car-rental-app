import { useState } from 'react';
import { GOLD, GOLD_DARK, goldInk } from '../theme';
import { busySpansFrom, dayState } from '../utils/bookingWindow';
import { businessToday } from '../utils/phTime';
import { money } from '../utils/money';

// Drawn rather than typed, so they sit where they are put at the size they
// are given, instead of wherever the font's ‹ › happen to fall.
const Chevron = ({ dir }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points={dir === 'left' ? '15 6 9 12 15 18' : '9 6 15 12 9 18'} />
  </svg>
);

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_LABELS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const normalize = (d) => {
  const nd = new Date(d);
  nd.setHours(0, 0, 0, 0);
  return nd.getTime();
};

// Grid days are built in local time; promo dates arrive as UTC midnight.
// Comparing the two as YYYY-MM-DD strings sidesteps the timezone drift that
// would otherwise light up the wrong day in PH — ISO dates sort correctly as
// plain text, so >= and <= do the right thing here.
const ymdLocal = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ymdUTC = (d) => new Date(d).toISOString().slice(0, 10);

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

// Small month calendar showing which dates are already booked (red) vs free
// (green) for a car, plus the client's own currently-picked range (gold
// ring), if any. When onSelectDay is given, available/future days become
// clickable so the client can pick their pickup/return dates directly on
// the grid instead of separate date inputs.
const AvailabilityCalendar = ({ bookedRanges, selectedStart, selectedEnd, onSelectDay, isDark, promo, selectableWhenBooked = false }) => {
  // Null until somebody turns a page, and then it wins. While it is null
  // the month shown follows the dates that are already picked.
  //
  // It used to start on the current month whatever was selected, so a trip
  // chosen for next month opened on this one with nothing highlighted —
  // picking Nov 1 to Nov 5 on the vehicle page and pressing Book these
  // dates landed on an October grid that looked untouched, and the dates
  // only appeared after pressing Next. They had been carried across the
  // whole time; the calendar was just looking somewhere else.
  const [cursor, setCursor] = useState(null);

  // The month a picked date falls in, read the same way the selection
  // comparison below reads it, so the grid shown and the days highlighted
  // can never be a month apart.
  const monthOf = (value) => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return new Date(d.getFullYear(), d.getMonth(), 1);
  };
  const thisMonth = () => { const d = businessToday(); d.setDate(1); return d; };
  const shown = cursor || monthOf(selectedStart) || thisMonth();

  // The business's today, not the viewer's — what counts as past has to
  // be the same question the server answers. Two places need it: this,
  // which greys out the days gone, and thisMonth above, which decides
  // which month opens. On New Year's Eve those disagreeing would open
  // the calendar on the wrong YEAR.
  const today = normalize(businessToday());

  // What each day has left. Both answers live in utils/bookingWindow.js,
  // shared verbatim with the server and with the booking form, which used to
  // normalise these same ranges with its own copy of the same four lines.
  //
  // A day is not simply free or booked: a vehicle coming back at 7:00 AM is
  // free again from 9:00, and losing that whole day is real money — so every
  // hour the client could choose is tested, and the day reports which of
  // them are still open.
  const spans = busySpansFrom(bookedRanges);
  const dayInfo = (date) => dayState(spans, date);
  const isSelected = (date) => {
    const t = normalize(date);
    if (selectedStart && selectedEnd) return t >= normalize(selectedStart) && t <= normalize(selectedEnd);
    if (selectedStart) return t === normalize(selectedStart);
    return false;
  };
  const isPast = (date) => normalize(date) < today;

  // Gold replaces green on an available promo day; a booked one stays red
  // and is flagged with the bar instead. See the day style below.
  const promoActive = !!(promo && promo.startDate && promo.endDate && promo.value > 0);
  const promoSummary = promoActive
    ? `${promo.label} · ${promo.type === 'amount' ? `${money(Number(promo.value))} off` : `${promo.value}% off`}`
    : '';
  const isPromoDay = (date) => {
    if (!promoActive) return false;
    const day = ymdLocal(date);
    return day >= ymdUTC(promo.startDate) && day <= ymdUTC(promo.endDate);
  };

  const grid = buildGrid(shown.getFullYear(), shown.getMonth());

  // Every split day ON THE GRID, not only the ones belonging to the month
  // named at the top. The days either side are drawn, and they are pickable
  // — that was the point of drawing them, so a trip from the 30th to the 1st
  // needs no trip through Next. They were getting the diagonal without the
  // legend entry that explains it, and picking one produced no note about
  // its hours: the two things that stop the pattern being the only
  // explanation of itself were the two things that skipped them.
  const partDays = grid.filter((c) => !isPast(c.date) && dayInfo(c.date).state === 'part');
  const hasPartDay = partDays.length > 0;
  // Spells out the hours for the day the client has actually picked; falls
  // back to naming the split days in view, so the diagonal is never the only
  // explanation of itself.
  const pickedPart = selectedStart && partDays.find((c) => normalize(c.date) === normalize(selectedStart));
  const partNote = pickedPart
    ? `${pickedPart.date.toLocaleDateString()} — ${dayInfo(pickedPart.date).label}.`
    : hasPartDay
      ? `${partDays.length === 1 ? 'One day is' : `${partDays.length} days are`} only part-free on this calendar — the split days. Tap one to see its hours.`
      : '';

  const s = {
    // One column with a gap, rather than each block carrying its own
    // marginTop — the notes below used to add their own 10px on top of
    // whatever preceded them, which made the spacing depend on which
    // optional blocks happened to be showing.
    wrap: {
      background: 'var(--rd-surface)',
      border: '1px solid var(--rd-line)',
      borderRadius: '14px', padding: '16px',
      display: 'flex', flexDirection: 'column', gap: '12px',
    },
    navRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' },
    // A target rather than a character. As bare ‹ › glyphs these were about
    // 8px of hit area sitting in 16px of nothing, and they read as
    // punctuation beside the month rather than as the way to move.
    navBtn: {
      width: '32px', height: '32px', borderRadius: '99px', padding: 0,
      border: '1px solid var(--rd-line)',
      background: 'transparent', color: 'var(--rd-ink-muted)',
      cursor: 'pointer', display: 'grid', placeItems: 'center',
    },
    monthLabel: { fontSize: '14px', fontWeight: '700', color: 'var(--rd-ink)' },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '4px' },
    weekday: {
      textAlign: 'center', fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em',
      color: 'var(--rd-ink-faint)', padding: '2px 0 4px',
    },
    day: (inMonth, booked, selected, past, clickable, onPromo, part) => ({
      position: 'relative',
      aspectRatio: '1', minHeight: '30px',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '12px', borderRadius: '8px',
      fontWeight: selected || onPromo ? '700' : '500',
      // Faded to show they belong to another month, but not so faint that a
      // day you can actually take reads as disabled.
      opacity: past ? 0.35 : inMonth ? 1 : 0.55,
      // Gold REPLACES green on a promo day, because both mean the same thing
      // — you can book this — so nothing is lost by swapping one for the
      // other. Red always wins: a booked day stays red and gets the gold bar
      // instead, since losing "you can't have this" would be a real loss.
      // A part-booked day is split down the diagonal: taken above the line,
      // free below it. Deliberately the same two colours rather than a
      // fourth one — it reads as "partly", and nothing new has to be learnt.
      background: booked
        ? (isDark ? 'rgba(220,38,38,0.25)' : '#fee2e2')
        : part
          ? (isDark
            ? 'linear-gradient(135deg, rgba(220,38,38,0.25) 0 48%, rgba(22,163,74,0.18) 52% 100%)'
            : 'linear-gradient(135deg, #fee2e2 0 48%, #dcfce7 52% 100%)')
          : onPromo
            ? (isDark ? 'rgba(140, 192, 122,0.26)' : '#e8f1e5')
            : (isDark ? 'rgba(22,163,74,0.18)' : '#dcfce7'),
      color: booked
        ? (isDark ? '#fca5a5' : '#991b1b')
        : onPromo && !part
          ? (isDark ? '#a8d199' : '#8a5a06')
          : (isDark ? '#86efac' : '#166534'),
      // Tints, not full saturation, so the gold selection ring still reads
      // on top of a gold cell.
      boxShadow: selected ? `inset 0 0 0 2px ${isDark ? GOLD_DARK : GOLD}` : 'none',
      // fontFamily, not the `font` shorthand. `font: inherit` sat after the
      // fontWeight above and reset it, so a selected day never actually came
      // out bolder — and React warned about the conflict on every rerender.
      border: 'none', fontFamily: 'inherit',
      cursor: clickable ? 'pointer' : 'default',
      pointerEvents: clickable ? 'auto' : 'none',
    }),
    legendRow: { display: 'flex', gap: '14px', flexWrap: 'wrap' },
    legendItem: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--rd-ink-muted)' },
    legendDot: (bg) => ({ width: '10px', height: '10px', borderRadius: '3px', background: bg, flexShrink: 0 }),
    // Runs the full width of the cell and sits flush on its bottom edge, so
    // consecutive promo days read as one gold band under the range rather
    // than a row of unrelated ticks. The availability fill and the selection
    // ring are untouched — this is a third channel, not a replacement.
    promoBar: {
      // Inset by the 2px selection ring rather than bleeding to the edge —
      // at full bleed the bar cut straight through the bottom of the ring on
      // any day that was both selected and on promo.
      position: 'absolute', left: '3px', right: '3px', bottom: '3px', height: '3.5px',
      borderRadius: '2px',
      background: isDark
        ? `linear-gradient(90deg, ${GOLD_DARK}, #ffc44d, ${GOLD_DARK})`
        : `linear-gradient(90deg, ${GOLD}, #8cc07a, ${GOLD})`,
      boxShadow: `0 0 7px ${isDark ? 'rgba(140, 192, 122,0.75)' : 'rgba(63, 111, 58,0.55)'}`,
      pointerEvents: 'none',
    },
    promoSpark: {
      position: 'absolute', top: '2px', right: '2px',
      width: '8px', height: '8px', opacity: 0.9, pointerEvents: 'none',
      color: isDark ? '#a8d199' : '#3f6f3a',
    },
    legendPart: {
      width: '10px', height: '10px', borderRadius: '3px', flexShrink: 0,
      background: isDark
        ? 'linear-gradient(135deg, rgba(220,38,38,0.45) 0 48%, rgba(22,163,74,0.4) 52% 100%)'
        : 'linear-gradient(135deg, #fecaca 0 48%, #bbf7d0 52% 100%)',
    },
    partNote: {
      display: 'flex', alignItems: 'center', gap: '8px',
      padding: '9px 12px', borderRadius: '10px',
      fontSize: '11.5px', fontWeight: '700', lineHeight: 1.4,
      background: isDark ? 'rgba(140, 192, 122,0.12)' : 'rgba(63, 111, 58,0.09)',
      border: `1px solid ${isDark ? 'rgba(140, 192, 122,0.38)' : 'rgba(63, 111, 58,0.32)'}`,
      color: goldInk(isDark),
    },
    legendBar: {
      width: '10px', height: '10px', borderRadius: '3px', flexShrink: 0,
      background: isDark ? 'rgba(140, 192, 122,0.45)' : '#e8f1e5',
      boxShadow: `inset 0 0 0 1px ${isDark ? 'rgba(140, 192, 122,0.7)' : 'rgba(63, 111, 58,0.45)'}`,
    },
    promoNote: {
      display: 'flex', alignItems: 'center', gap: '8px',
      padding: '9px 12px', borderRadius: '10px',
      fontSize: '11.5px', fontWeight: '700', lineHeight: 1.4,
      background: isDark ? 'rgba(140, 192, 122,0.12)' : 'rgba(63, 111, 58,0.09)',
      border: `1px solid ${isDark ? 'rgba(140, 192, 122,0.38)' : 'rgba(63, 111, 58,0.32)'}`,
      color: goldInk(isDark),
    },
    promoNoteIcon: { flexShrink: 0 },
  };

  return (
    <div style={s.wrap}>
      <div style={s.navRow}>
        <button type="button" className="cal-nav-btn" style={s.navBtn} aria-label="Previous month" onClick={() => setCursor(new Date(shown.getFullYear(), shown.getMonth() - 1, 1))}><Chevron dir="left" /></button>
        <span style={s.monthLabel}>{MONTH_LABELS[shown.getMonth()]} {shown.getFullYear()}</span>
        <button type="button" className="cal-nav-btn" style={s.navBtn} aria-label="Next month" onClick={() => setCursor(new Date(shown.getFullYear(), shown.getMonth() + 1, 1))}><Chevron dir="right" /></button>
      </div>
      <div style={s.grid}>
        {WEEKDAY_LABELS.map((wd, i) => <div key={i} style={s.weekday}>{wd}</div>)}
        {grid.map(({ date, inMonth }, i) => {
          const info = dayInfo(date);
          const booked = info.state === 'busy';
          const part = info.state === 'part';
          const past = isPast(date);
          const promoDay = isPromoDay(date);
          // Booked days stay red but become pickable when the caller allows it
          // (admin choosing promo dates — overlapping bookings warn rather
          // than block, so the calendar must not block either).
          // The days either side of the month are drawn, and they used to be
          // the only free days on the grid nobody could take. A trip from the
          // 30th to the 1st meant pressing Next first, for no reason a client
          // could see — the day was right there, in the same week row.
          const clickable = !!onSelectDay && !past && (selectableWhenBooked || !booked);
          // Never colour alone: the hours are in the tooltip and the label
          // a screen reader reads out, and spelled out under the grid for
          // whichever day is picked.
          const partText = part ? ` — ${info.label}` : '';
          return (
            <button
              key={i}
              type="button"
              style={s.day(inMonth, booked, isSelected(date), past, clickable, promoDay, part)}
              title={`${date.toLocaleDateString()}${partText}${promoDay ? ` — ${promoSummary}` : ''}`}
              // Which days are chosen was said only in gold. aria-pressed
              // and the word in the label say it to a screen reader too,
              // which otherwise heard "available" on a day already picked.
              aria-pressed={isSelected(date)}
              aria-label={
                `${date.toLocaleDateString()}` +
                `${booked ? ', booked' : part ? `, ${info.label}` : clickable ? ', available' : ''}` +
                `${isSelected(date) ? ', one of your dates' : ''}` +
                `${promoDay ? `, on promo, ${promoSummary}` : ''}`
              }
              tabIndex={clickable ? 0 : -1}
              onClick={clickable ? () => {
                onSelectDay(date);
                // Follow theselection into its own month, so a day picked off the
                // edge does not vanish the moment it is chosen.
                if (!inMonth) setCursor(new Date(date.getFullYear(), date.getMonth(), 1));
              } : undefined}
            >
              {date.getDate()}
              {promoDay && (
                <svg viewBox="0 0 24 24" fill="currentColor" style={s.promoSpark} aria-hidden="true">
                  <path d="M12 2l2.2 6.2L20.5 10l-6.3 1.8L12 18l-2.2-6.2L3.5 10l6.3-1.8z" />
                </svg>
              )}
              {/* A booked promo day keeps its red fill, so it needs the bar
                  to show it's inside the window at all. */}
              {promoDay && booked && <span style={s.promoBar} />}
            </button>
          );
        })}
      </div>
      <div style={s.legendRow}>
        <span style={s.legendItem}><span style={s.legendDot(isDark ? 'rgba(22,163,74,0.4)' : '#dcfce7')} />Available</span>
        <span style={s.legendItem}><span style={s.legendDot(isDark ? 'rgba(220,38,38,0.4)' : '#fee2e2')} />Booked</span>
        {hasPartDay && <span style={s.legendItem}><span style={s.legendPart} />Part of the day</span>}
        {selectedStart && selectedEnd && (
          <span style={s.legendItem}><span style={{ ...s.legendDot('transparent'), boxShadow: `inset 0 0 0 2px ${isDark ? GOLD_DARK : GOLD}` }} />Your dates</span>
        )}
        {promoActive && (
          <span style={s.legendItem}>
            <span style={s.legendBar} />
            On promo
          </span>
        )}
      </div>
      {partNote && (
        <div style={s.partNote}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={s.promoNoteIcon}>
            <circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" />
          </svg>
          <span>{partNote}</span>
        </div>
      )}
      {promoActive && (
        <div style={s.promoNote}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={s.promoNoteIcon} aria-hidden="true">
            <path d="M12 2l2.2 6.2L20.5 10l-6.3 1.8L12 18l-2.2-6.2L3.5 10l6.3-1.8z" />
          </svg>
          <span>{promoSummary} — book within the gold dates to save.</span>
        </div>
      )}
    </div>
  );
};

export default AvailabilityCalendar;
