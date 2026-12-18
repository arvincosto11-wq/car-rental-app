import { useRef } from 'react';
import { gsap, useGSAP, EASE, MM } from './gsapSetup';
import { srcSet, src, PHOTOS } from './media';
import PhotoCredit from './PhotoCredit';
import { BRAND } from '../../../brand';

// "Three cities, one road": a card per city, each one sticking near the top
// of the screen while the next slides up over it. The one underneath
// shrinks to 0.92 and fades back as it is covered; each photo settles from
// a slight zoom, and the words rise in.
//
// NORTH TO SOUTH, the way the road runs: Flagstaff, Phoenix, Tucson. Which
// cities there are comes from brand.js, which an operator edits on the
// Brand screen; a city taken off that list loses its card. The copy and
// the distances are the design's, and match docs/US-MIGRATION.md (the
// three cities are 115-145 miles apart).
//
// Under reduced motion the cards do not stack: they are three cards in a
// column, at rest.
const CITIES = [
  { key: 'Flagstaff', photo: 'flg', meta: 'Up north, about 145 miles from Phoenix',
    text: 'Pine forest and cooler air. A good start for the Grand Canyon.' },
  { key: 'Phoenix', photo: 'phx', meta: 'The middle stop',
    text: 'Our busiest city. From here you can reach either of the others in an afternoon.' },
  { key: 'Tucson', photo: 'tuc', meta: 'Down south, about 115 miles from Phoenix',
    text: 'Saguaros by the roadside and big open sky. Return here if the trip ends here.' },
];

const pad = (n) => String(n).padStart(2, '0');

const CityStack = () => {
  const rootRef = useRef(null);
  const cities = CITIES.filter((c) => BRAND.locations.includes(c.key));

  useGSAP(() => {
    const cards = [...rootRef.current.querySelectorAll('.rr-city')];
    gsap.matchMedia().add(MM.motion, () => {
      cards.forEach((c, i) => {
        gsap.fromTo(c.querySelector('img'), { scale: 1.08 }, {
          scale: 1, ease: 'none',
          scrollTrigger: { trigger: c, start: 'top bottom', end: 'top 96px', scrub: true },
        });
        gsap.from(c.querySelectorAll('.rr-cb > *'), {
          y: 40, opacity: 0, stagger: 0.08, duration: 0.8, ease: EASE,
          scrollTrigger: { trigger: c, start: 'top 70%', toggleActions: 'play none none reverse' },
        });
        if (i === cards.length - 1) return;
        gsap.to(c, {
          scale: 0.92, opacity: 0.55, ease: 'none',
          scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 96px', scrub: true },
        });
      });
    });
  }, { scope: rootRef });

  if (!cities.length) return null;

  return (
    <section className="rr-cities rr-wrap" id="cities" aria-labelledby="home-cities" ref={rootRef}>
      <div className="rr-sech" data-rr-up>
        <h2 id="home-cities">Three cities, one road</h2>
        <p>Pick up in one and plan the drive to the next.</p>
      </div>
      <div className="rr-stack">
        {cities.map((c, i) => (
          <article className="rr-city" key={c.key}>
            <div className="rr-media">
              <img srcSet={srcSet(c.photo)} src={src(c.photo)} sizes="(max-width: 1344px) 100vw, 1280px"
                alt={PHOTOS[c.photo].alt} loading="lazy" decoding="async" />
            </div>
            <span className="rr-sc" />
            <span className="rr-ix" aria-hidden="true">{pad(i + 1)} / {pad(cities.length)}</span>
            <div className="rr-cb">
              <span className="rr-mt">{c.meta}</span>
              <h3>{c.key}</h3>
              <p>{c.text}</p>
            </div>
            <PhotoCredit name={c.photo} />
          </article>
        ))}
      </div>
    </section>
  );
};

export default CityStack;
