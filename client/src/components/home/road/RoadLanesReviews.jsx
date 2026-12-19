import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, MM } from './gsapSetup';
import { BRAND } from '../../../brand';
import DdIcon from '../ddIcons';

// "On the road with us": real reviews from finished rentals, rising up
// three road lanes past a pinned headline, like cars passing at dusk. The
// headline blurs while they cross it and sharpens once they are gone, and
// scrolling back up plays the lot in reverse. On a phone there is one card
// at a time, alternating sides, over the same moving lane dashes.
//
// The band is dark in both themes, like the hero video. Its colours are
// local properties on the section, so nothing here leaks into the page.
//
// The data handling is the old reviews section's, unchanged:
//
//   NOTHING HERE IS WRITTEN BY US. Every quote comes from GET
//   /cars/reviews/featured, through Home. None, or a failed request, and
//   the section does not render.
//
//   THE CARD NAMES THE VEHICLE, NOT THE REVIEWER. The endpoint masks names
//   to an initial ("J****"), which tells somebody nothing; "Rented a Toyota
//   Corolla" is the thing they are deciding about.
//
// THE SCENE IS EARNED, NOT ASSUMED. The markup is a plain grid: headline,
// then the cards. The pinned scene is switched on with a class only on a
// device with motion allowed AND with at least three reviews. Under reduced
// motion, or with one or two reviews, the grid is what people get: a 300%
// pin for a single card is a long scroll past nothing.
const MIN_FOR_SCENE = 3;
// Which lane each card drives in, and how long it takes to cross (as a
// share of the timeline: smaller is faster). From the reference.
const LANE = [0, 2, 1, 0, 2, 1];
const SPEED = [0.42, 0.50, 0.38, 0.46, 0.40, 0.52];

function Stars({ value }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <div className="rl-stars" role="img" aria-label={`${n} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < n ? undefined : 'rl-star-off'}><DdIcon name="star" size={18} /></span>
      ))}
    </div>
  );
}

const RoadLanesReviews = ({ testimonials }) => {
  const rootRef = useRef(null);
  const shown = (testimonials || []).slice(0, LANE.length);

  useGSAP(() => {
    if (shown.length < MIN_FOR_SCENE) return;
    const root = rootRef.current;
    const head = root.querySelector('.rl-head');
    const road = root.querySelector('.rl-road');
    const cards = gsap.utils.toArray('.rl-card', root);
    const dashes = gsap.utils.toArray('.rl-dash', root);

    gsap.matchMedia().add({
      wide: `${MM.wide} and ${MM.motion}`,
      narrow: `${MM.narrow} and ${MM.motion}`,
    }, (ctx) => {
      const { narrow } = ctx.conditions;
      root.classList.add('rl-live');

      // A function, so a refresh (a resize, the fonts arriving) puts each
      // card back in the middle of its lane for the new width.
      const xFor = (i, card) => {
        const W = root.clientWidth;
        const cw = card.offsetWidth;
        if (narrow) return i % 2 ? W - cw - 16 : 16;
        const rw = road.offsetWidth;
        const lane = rw / 3;
        return (W - rw) / 2 + lane * LANE[i] + (lane - cw) / 2;
      };

      // ON A PHONE the two sides overlap: a card is 78% of the screen wide,
      // so the left and right ones share the middle. Real reviews run to
      // four or five lines, and with the desktop's spacing the next card
      // arrives on top of the last one. So on a phone the cards drive in
      // convoy instead: all at one speed, each setting off once the one
      // ahead has moved its own height plus a gap, and the scroll grows to
      // fit however many there are. The desktop keeps the reference's lanes,
      // speeds and stagger exactly.
      const PHONE_DUR = 0.45;
      const PHONE_GAP = 24;
      let starts = cards.map((_, i) => i * 0.09);
      let total = Math.max(...cards.map((_, i) => starts[i] + SPEED[i]));
      if (narrow) {
        const tallest = Math.max(...cards.map((c) => c.offsetHeight));
        const travel = window.innerHeight + 40 + tallest + 80;
        starts = [0];
        cards.slice(0, -1).forEach((c, i) => {
          starts.push(starts[i] + ((c.offsetHeight + PHONE_GAP) / travel) * PHONE_DUR);
        });
        total = starts[starts.length - 1] + PHONE_DUR;
      }
      // The headline blurs and sharpens at the same share of the timeline
      // as the reference's, whose run of cards ends at about 1.
      const k = narrow ? Math.max(1, total) : 1;

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root,
          start: 'top top',
          end: narrow ? `+=${Math.round(260 * k)}%` : '+=300%',
          pin: true,
          scrub: 1,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      cards.forEach((card, i) => {
        const from = narrow
          ? { x: () => xFor(i, card), y: () => window.innerHeight + 40 }
          : { x: () => xFor(i, card), y: () => window.innerHeight + 40 + (i % 3) * 30 };
        const to = narrow
          ? { x: () => xFor(i, card), y: () => -Math.max(...cards.map((c) => c.offsetHeight)) - 80, duration: PHONE_DUR }
          : { x: () => xFor(i, card), y: () => -card.offsetHeight - 80, duration: SPEED[i] };
        tl.fromTo(card, from, to, starts[i]);
      });

      tl.to(head, { filter: 'blur(10px)', opacity: 0.35, duration: 0.14 * k }, 0.16 * k);
      tl.to(head, { filter: 'blur(0px)', opacity: 1, duration: 0.12 * k },
        narrow ? Math.max(0.78 * k, total - 0.12 * k) : 0.78);
      tl.fromTo(dashes, { y: 0 }, { y: 600, duration: tl.duration() }, 0);

      // This pin is made when the reviews arrive, which can be after the
      // sections below it set up their own triggers. Put the list back in
      // page order, so the refresh Home runs next measures this pin before
      // the questions and the closing banner underneath it.
      ScrollTrigger.sort();

      return () => root.classList.remove('rl-live');
    });
  }, { scope: rootRef, dependencies: [shown.length], revertOnUpdate: true });

  if (!shown.length) return null;

  return (
    <section className="rl-revs" aria-labelledby="home-reviews" ref={rootRef}>
      <div className="rl-road" aria-hidden="true">
        <i className="rl-edge rl-l" />
        <i className="rl-dash rl-d1" />
        <i className="rl-dash rl-d2" />
        <i className="rl-edge rl-r" />
      </div>
      <div className="rl-head">
        <div>
          <h2 id="home-reviews">On the road<span> with us</span></h2>
          <p>Every review comes from somebody who booked a vehicle here and brought it back.</p>
        </div>
      </div>
      <div className="rl-cards">
        {shown.map((t) => (
          <article className="rl-card" key={t._id}>
            <Stars value={t.overall} />
            {t.comment && <blockquote>“{t.comment}”</blockquote>}
            <div className="rl-who">
              {t.car?.image && <img src={t.car.image} alt="" loading="lazy" decoding="async" />}
              <div>
                <p className="rl-name">
                  {t.car ? `Rented a ${t.car.brand} ${t.car.model}` : `From a finished rental with ${BRAND.name}`}
                </p>
                {t.car && <p className="rl-trip">From a finished rental</p>}
              </div>
            </div>
            <span className="rl-lights" aria-hidden="true"><i /><i /></span>
          </article>
        ))}
      </div>
    </section>
  );
};

export default RoadLanesReviews;
