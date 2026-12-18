import { useRef } from 'react';
import { gsap, SplitText, useGSAP, EASE, MM } from './gsapSetup';
import { srcSet, src, PHOTOS } from './media';
import { goToSearch } from './goTo';
import PhotoCredit from './PhotoCredit';
import Chevrons from './Chevrons';
import useReducedMotion from '../useReducedMotion';

// The closing banner: the road toward Monument Valley, moving a little
// slower than the page, with the headline rising a word at a time and the
// way back to the search. "Find a vehicle" scrolls up to it and puts the
// cursor in Pick-up date.
const RoadCta = () => {
  const rootRef = useRef(null);
  const reduced = useReducedMotion();

  useGSAP(() => {
    const root = rootRef.current;
    gsap.matchMedia().add(MM.motion, () => {
      gsap.fromTo(root.querySelector('.rr-media'), { yPercent: -8 }, {
        yPercent: 8, ease: 'none',
        scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: true },
      });
      const split = SplitText.create(root.querySelector('h2'), { type: 'words' });
      gsap.from(split.words, {
        y: 40, opacity: 0, duration: 0.7, ease: EASE, stagger: 0.05,
        scrollTrigger: { trigger: root, start: 'top 70%', once: true },
      });
    });
  }, { scope: rootRef });

  return (
    <section className="rr-cta" aria-labelledby="home-cta" ref={rootRef}>
      <div className="rr-media">
        <img srcSet={srcSet('cta')} src={src('cta')} sizes="100vw" alt={PHOTOS.cta.alt} loading="lazy" decoding="async" />
      </div>
      <span className="rr-sc" />
      <div className="rr-ci">
        <h2 id="home-cta">The road is free this weekend</h2>
        <p>Pick your dates and see what is on the lot. It takes a few minutes.</p>
        <a className="rr-btn rr-light rr-press" href="#search" onClick={(e) => { e.preventDefault(); goToSearch(reduced); }}>
          Find a vehicle<Chevrons />
        </a>
      </div>
      <PhotoCredit name="cta" />
    </section>
  );
};

export default RoadCta;
