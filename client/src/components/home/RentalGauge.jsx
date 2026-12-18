import { useEffect, useMemo, useRef } from 'react';
import { money } from '../../utils/money';
import { daysBetween, lowestRate } from './homeRules';

// The card beside the search: a half-circle gauge whose needle shows how
// many days somebody has picked, and a total that rolls up like an
// odometer.
//
// READ-ONLY, AND A "FROM". The figure is days times the cheapest daily rate
// among the vehicles we feature of the chosen type. The real price depends
// on which vehicle they book, on long-rental discounts, on delivery and on
// tax, so the card never states a total as if it were one: it says "from",
// and the line under it says where the real figure is shown.
//
// Nothing here is new data. It reads the same /cars/featured list the
// vehicle cards below use, and the dates and type the search card already
// holds.

const MAX_DAYS = 14;

// The ticks, as the design draws them: one every day across the half
// circle, the two ends and the middle drawn longer.
const TICKS = Array.from({ length: MAX_DAYS + 1 }, (_, i) => ({
  angle: -90 + (i / MAX_DAYS) * 180,
  long: i === 0 || i === MAX_DAYS / 2 || i === MAX_DAYS,
}));

// An odometer: every digit of the formatted figure is a column of 0-9
// that slides to its digit. Anything that is not a digit — the currency
// sign, a thousands comma, a decimal point — stands still. Working on the
// formatted string rather than the number is what lets it follow the
// deployment's currency without knowing what that is.
//
// A new column (the figure growing from $0 to $232) is put in at 0 and
// rolled to its digit on the next frame, so it rolls up like the others
// instead of appearing already there. The position is written straight to
// the element rather than through state: it is a moving part, not
// something the rest of the page needs to know.
function Digit({ d }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const frame = requestAnimationFrame(() => { el.style.transform = `translateY(${-d}em)`; });
    return () => cancelAnimationFrame(frame);
  }, [d]);
  return (
    <span className="dd-dg" aria-hidden="true">
      <i ref={ref} style={{ transform: 'translateY(0em)' }}>
        {'0123456789'.split('').map((n) => <span key={n}>{n}</span>)}
      </i>
    </span>
  );
}

function Odometer({ value }) {
  const text = money(value);
  return (
    <span className="dd-tot" role="img" aria-label={text}>
      {/* Keyed by position from the right, so a figure gaining a digit on
          the left (9 days to 10) keeps every existing column rolling from
          where it was. */}
      {[...text].map((ch, i) => (/\d/.test(ch)
        ? <Digit key={`d${text.length - i}`} d={Number(ch)} />
        : <span key={`c${text.length - i}`} aria-hidden="true">{ch}</span>))}
    </span>
  );
}

const RentalGauge = ({ pickupDate, returnDate, category, vehicles }) => {
  const { days, rate } = useMemo(() => ({
    days: daysBetween(pickupDate, returnDate),
    rate: lowestRate(vehicles, category),
  }), [pickupDate, returnDate, category, vehicles]);

  const live = days > 0 && rate !== null;
  const angle = live ? -90 + (Math.min(days, MAX_DAYS) / MAX_DAYS) * 180 : -90;
  const total = live ? days * rate : 0;

  return (
    <div className="dd-sum" aria-live="polite">
      <svg className="dd-gauge" viewBox="-100 -100 200 112" aria-hidden="true" focusable="false">
        <g>
          {TICKS.map((t) => (
            <line key={t.angle} x1="0" y1="-86" x2="0" y2={t.long ? -70 : -76} transform={`rotate(${t.angle})`} />
          ))}
        </g>
        <path d="M-88 0 A88 88 0 0 1 88 0" fill="none" stroke="var(--rd-chip)" strokeWidth="8" strokeLinecap="round" />
        <g className="dd-nd" style={{ transform: `rotate(${angle}deg)` }}>
          <line x1="0" y1="6" x2="0" y2="-74" stroke="var(--rd-accent)" strokeWidth="5" strokeLinecap="round" />
        </g>
        <circle r="9" fill="var(--rd-ink)" />
      </svg>
      <div>
        <b className="dd-sumh">
          {live
            ? `${days} day${days === 1 ? '' : 's'} from ${money(rate)} a day`
            : 'Pick your dates'}
        </b>
        <span className="dd-totline">
          {live && <span className="dd-from">from</span>}
          <Odometer value={total} />
        </span>
        <p className="dd-sump">The booking page shows the full price before you pay.</p>
      </div>
    </div>
  );
};

export default RentalGauge;
