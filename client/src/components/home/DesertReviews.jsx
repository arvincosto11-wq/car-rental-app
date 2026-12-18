import { useRef } from 'react';
import { BRAND } from '../../brand';
import DdIcon from './ddIcons';
import useReducedMotion from './useReducedMotion';

// What people who have actually rented say.
//
// Up to three reviews from GET /cars/reviews/featured, each shown once: a
// three-column grid on a desktop, a snap scroller with Previous and Next on
// a phone. This replaces the marquee this file used to be — two copies of
// every card sliding past, which made each quote something to chase rather
// than read.
//
// What carried over from the marquee, unchanged:
//
//   NOTHING HERE IS WRITTEN BY US. Every quote comes from a finished
//   rental, through Home, which fetches the list. If there are none, or
//   the request fails, the section does not render — a reviews heading
//   over an empty grid is worse than no reviews heading.
//
//   THE CARD LEADS WITH THE VEHICLE, NOT THE REVIEWER. The endpoint masks
//   reviewer names to an initial ("J****"), which tells somebody nothing,
//   so the caption says which vehicle it was and that it came from a
//   finished rental, as the design does. "Toyota Corolla" is the thing
//   they are deciding about.
const SHOWN = 3;

function Stars({ value }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <div className="dd-stars-row" role="img" aria-label={`${n} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < n ? undefined : 'dd-star-off'}><DdIcon name="star" size={17} /></span>
      ))}
    </div>
  );
}

const DesertReviews = ({ testimonials }) => {
  const trackRef = useRef(null);
  const reduced = useReducedMotion();
  if (!testimonials?.length) return null;
  const shown = testimonials.slice(0, SHOWN);

  // One card's width at a time: 86% of the track is the card, as in the
  // design, so a press lands the next card where the last one was.
  const step = (dir) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: dir * track.clientWidth * 0.86, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <section className="dd-sec" aria-labelledby="home-reviews">
      <div className="dd-wrap">
        <div className="dd-sh" data-reveal>
          <h2 id="home-reviews">What renters say</h2>
          <p>Every review comes from somebody who booked a vehicle here and brought it back.</p>
        </div>

        {/* Focusable so a keyboard can scroll it on a phone, where it is a
            horizontal scroller; on a desktop it is a plain grid and the
            focus ring is the only sign of that. */}
        <div className="dd-rg" ref={trackRef} tabIndex={0} role="region" aria-label="Reviews">
          {shown.map((t, i) => (
            <div key={t._id} className="dd-rc-wrap" data-reveal data-reveal-delay={i * 90}>
              <figure className="dd-rc">
                <Stars value={t.overall} />
                {t.comment && <blockquote>{t.comment}</blockquote>}
                <figcaption>
                  <b>{t.car ? `${t.car.brand} ${t.car.model}` : BRAND.name}</b>
                  <span>From a finished rental</span>
                </figcaption>
              </figure>
            </div>
          ))}
        </div>

        {shown.length > 1 && (
          <div className="dd-rnav">
            <button type="button" aria-label="Previous review" onClick={() => step(-1)}>
              <DdIcon name="prev" />
            </button>
            <button type="button" aria-label="Next review" onClick={() => step(1)}>
              <DdIcon name="next" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default DesertReviews;
