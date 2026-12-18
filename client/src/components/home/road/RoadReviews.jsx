import { useRef } from 'react';
import { gsap, Draggable, useGSAP, EASE, MM } from './gsapSetup';
import { BRAND } from '../../../brand';
import DdIcon from '../ddIcons';

// "From the road": real reviews from finished rentals, each shown ONCE, as
// cards you can drag (they carry on a little and settle on a card), step
// through with the arrow buttons, or move with the arrow keys once the row
// has focus. This replaces the marquee, which showed every card twice and
// made each quote something to chase rather than read.
//
// The data handling is the Desert drive reviews', unchanged:
//
//   NOTHING HERE IS WRITTEN BY US. Every quote comes from GET
//   /cars/reviews/featured, through Home. None, or a failed request, and
//   the section does not render.
//
//   THE CARD NAMES THE VEHICLE, NOT THE REVIEWER. The endpoint masks names
//   to an initial ("J****"), which tells somebody nothing; "Rented a Toyota
//   Corolla" is the thing they are deciding about.
const GAP = 20;

function Stars({ value }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <div className="rr-stars" role="img" aria-label={`${n} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < n ? undefined : 'rr-star-off'}><DdIcon name="star" size={18} /></span>
      ))}
    </div>
  );
}

const RoadReviews = ({ testimonials }) => {
  const rootRef = useRef(null);
  const go = useRef(() => {});
  const shown = testimonials || [];

  useGSAP(() => {
    if (!shown.length) return;
    const root = rootRef.current;
    const vp = root.querySelector('.rr-rvvp');
    const track = root.querySelector('.rr-rvtr');
    const first = track.querySelector('.rr-rv');
    const reduced = !window.matchMedia(MM.motion).matches;
    const stepW = () => first.offsetWidth + GAP;
    // The furthest left the row can go: its last card flush with the right
    // edge of the page's content, inside the row's side padding.
    const inner = () => {
      const cs = getComputedStyle(vp);
      return vp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    };
    const minX = () => Math.min(0, inner() - track.scrollWidth);
    const snapTo = (x) => Math.max(minX(), Math.min(0, Math.round(x / stepW()) * stepW()));

    const [drag] = Draggable.create(track, {
      type: 'x',
      bounds: { minX: minX(), maxX: 0 },
      inertia: true,
      edgeResistance: 0.85,
      snap: { x: snapTo },
      onPress() { this.applyBounds({ minX: minX(), maxX: 0 }); },
    });

    go.current = (dir) => {
      const x = snapTo(Number(gsap.getProperty(track, 'x')) - dir * stepW());
      gsap.to(track, { x, duration: reduced ? 0 : 0.6, ease: EASE, onUpdate: () => drag.update() });
    };
  }, { scope: rootRef, dependencies: [shown.length], revertOnUpdate: true });

  if (!shown.length) return null;

  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go.current(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go.current(-1); }
  };

  return (
    <section className="rr-revs" aria-labelledby="home-reviews" ref={rootRef}>
      <div className="rr-wrap rr-sech" data-rr-up>
        <h2 id="home-reviews">From the road</h2>
        {shown.length > 1 && (
          <div className="rr-rvctl">
            <button type="button" className="rr-press" aria-label="Previous review" onClick={() => go.current(-1)}>
              <DdIcon name="prev" />
            </button>
            <button type="button" className="rr-press" aria-label="Next review" onClick={() => go.current(1)}>
              <DdIcon name="next" />
            </button>
          </div>
        )}
      </div>
      <div className="rr-rvvp rr-wrap" tabIndex={0} role="region"
        aria-label="Reviews, use the arrow keys to move" onKeyDown={onKey}>
        <div className="rr-rvtr">
          {shown.map((t) => (
            <article className="rr-rv" key={t._id}>
              <Stars value={t.overall} />
              {t.comment && <blockquote>{t.comment}</blockquote>}
              <p className="rr-who">
                {t.car ? `Rented a ${t.car.brand} ${t.car.model}` : `From a finished rental with ${BRAND.name}`}
              </p>
            </article>
          ))}
        </div>
      </div>
      {shown.length > 1 && <p className="rr-dragtip rr-wrap">Drag the cards, or use the arrows.</p>}
    </section>
  );
};

export default RoadReviews;
