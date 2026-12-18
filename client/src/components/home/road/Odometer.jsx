import { useEffect, useRef } from 'react';
import { money } from '../../../utils/money';

// A figure that rolls like an odometer: each digit is a column 0-9 that
// slides to its number. Anything that is not a digit — the currency sign, a
// thousands comma — stands still. It works on the FORMATTED figure, so it
// follows the deployment's currency without knowing what that is.
//
// A new column (the total growing from $0 to $232) is put in at 0 and
// rolled to its digit on the next frame, so it rolls up like the others
// instead of appearing already there. The position is written straight to
// the element: it is a moving part, not something React needs to know.
//
// The same idea as the Desert drive gauge's odometer (RentalGauge.jsx,
// parked), restyled; kept separate so the parked file stays as it was.
function Digit({ d }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const frame = requestAnimationFrame(() => { el.style.transform = `translateY(${-d}em)`; });
    return () => cancelAnimationFrame(frame);
  }, [d]);
  return (
    <span className="rr-od" aria-hidden="true">
      <span className="rr-odc" ref={ref} style={{ transform: 'translateY(0em)' }}>
        {'0123456789'.split('').map((n) => <span key={n}>{n}</span>)}
      </span>
    </span>
  );
}

const Odometer = ({ value }) => {
  const text = money(value);
  return (
    <span className="rr-odo" role="img" aria-label={text}>
      {/* Keyed by position from the right, so a figure gaining a digit on
          the left (9 days to 10) keeps every existing column rolling from
          where it was. */}
      {[...text].map((ch, i) => (/\d/.test(ch)
        ? <Digit key={`d${text.length - i}`} d={Number(ch)} />
        : <span key={`c${text.length - i}`} className="rr-odsym" aria-hidden="true">{ch}</span>))}
    </span>
  );
};

export default Odometer;
