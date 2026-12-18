import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, MM } from './gsapSetup';
import { BRAND } from '../../../brand';
import { OPEN_HOUR, CLOSE_HOUR } from '../../../utils/phTime';

// Three figures, each with a ring that fills as it comes into view.
//
// EVERY FIGURE IS ONE THE SYSTEM ALREADY STANDS BEHIND:
//   - The rating is the same weighted average as the search card's chip,
//     from the same /cars data. With no reviews yet the card is not shown.
//   - "100% ID-verified": a booking cannot be made without an approved ID
//     (see the booking gates), so this is a rule, not a boast.
//   - The hours are OPEN_HOUR to CLOSE_HOUR in utils/phTime.js — the hours
//     pickups are actually offered — and the words are brand.js's. The ring
//     is filled 13 of 24.
//
// The ring is SVG stroke, the only thing on the page animated that is not
// a transform, an opacity or a clip-path. Under reduced motion each ring
// is drawn at its value and each figure shows its number, with no count.
const R = 40;
const C = 2 * Math.PI * R;

function Ring({ value }) {
  return (
    <svg className="rr-ring" viewBox="0 0 92 92" aria-hidden="true">
      <circle className="rr-tr" cx="46" cy="46" r={R} />
      <circle className="rr-vl" cx="46" cy="46" r={R} data-v={value}
        style={{ strokeDasharray: C, strokeDashoffset: C * (1 - value) }} />
    </svg>
  );
}

const HomeNumbers = ({ rating }) => {
  const rootRef = useRef(null);
  const open = CLOSE_HOUR - OPEN_HOUR;

  const cards = [
    rating && {
      key: 'rating', value: rating.average / 5, to: rating.average, decimals: 1, unit: '',
      text: `Average rating from ${rating.count} review${rating.count === 1 ? '' : 's'}`,
    },
    { key: 'id', value: 1, to: 100, decimals: 0, unit: '%', text: 'Of renters ID-verified before pick-up' },
    { key: 'hours', value: open / 24, to: open, decimals: 0, unit: ' hrs', text: `Open ${BRAND.hours}` },
  ].filter(Boolean);

  useGSAP(() => {
    gsap.matchMedia().add(MM.motion, () => {
      rootRef.current.querySelectorAll('.rr-n').forEach((n) => {
        const ring = n.querySelector('.rr-vl');
        const big = n.querySelector('.rr-cnt');
        const to = Number(big.dataset.to);
        const d = Number(big.dataset.d);
        gsap.set(ring, { strokeDashoffset: C });
        big.textContent = (0).toFixed(d);
        ScrollTrigger.create({
          trigger: n,
          start: 'top 85%',
          once: true,
          onEnter: () => {
            gsap.to(ring, { strokeDashoffset: C * (1 - Number(ring.dataset.v)), duration: 1.6, ease: 'power2.out' });
            const o = { v: 0 };
            gsap.to(o, {
              v: to, duration: 1.4, ease: 'power2.out',
              onUpdate: () => { big.textContent = o.v.toFixed(d); },
              onComplete: () => { big.textContent = to.toFixed(d); },
            });
          },
        });
      });
    });
  }, { scope: rootRef, dependencies: [rating?.average, rating?.count], revertOnUpdate: true });

  return (
    <div className="rr-nums rr-wrap" ref={rootRef}>
      {cards.map((c) => (
        <div className="rr-n" key={c.key} data-rr-up>
          <Ring value={c.value} />
          <div>
            <span className="rr-big">
              <b className="rr-cnt" data-to={c.to} data-d={c.decimals}>{c.to.toFixed(c.decimals)}</b>{c.unit}
            </span>
            <p>{c.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default HomeNumbers;
