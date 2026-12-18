import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap, ScrollTrigger, useGSAP, EASE, MM } from './gsapSetup';
import { money } from '../../../utils/money';
import { srcSet, src, typePhotoFor, PHOTOS } from './media';
import PhotoCredit from './PhotoCredit';

// "Pick your ride": the vehicles from GET /cars/featured, one full-bleed
// photo panel each.
//
// ON A DESKTOP the section pins and the panels scroll sideways as you
// scroll down, with a progress bar; inside each panel the photo moves at
// its own speed. ON A PHONE they stack, each photo with a slight vertical
// parallax. The price counts up from 0 the first time a panel comes in.
//
// THE PHOTO IS THE VEHICLE'S OWN when it has one. When it has none, the
// stock photo for its type stands in, and the panel says so in words:
// "Photo shows the type of vehicle". A stock Jeep under a vehicle we do not
// own a picture of would otherwise be a picture of something we do not
// rent.
//
// Seats come from the data. Bags do not: nothing in the system records
// them, so the panel does not claim any.
//
// While the list loads there are skeleton panels the same size, so the
// page does not jump; if it comes back empty, or fails, the section goes.
const SHOWN = 3;

function Panel({ car }) {
  const name = `${car.brand} ${car.model}`;
  const type = typePhotoFor(car.category);
  const facts = [car.category, car.seats ? `${car.seats} seats` : null].filter(Boolean).join(' · ');
  return (
    <article className="rr-panel">
      <div className="rr-media">
        {car.image
          ? <img src={car.image} alt={name} loading="lazy" decoding="async" />
          : (
            <img srcSet={srcSet(type)} src={src(type)} sizes="(max-width: 760px) 100vw, 980px"
              alt={PHOTOS[type].alt} loading="lazy" decoding="async" />
          )}
      </div>
      <span className="rr-sc" />
      <div className="rr-ptop">
        {facts && <span className="rr-pn">{facts}</span>}
        <h3>{name}</h3>
        {!car.image && <p className="rr-ln">Photo shows the type of vehicle</p>}
      </div>
      <div className="rr-specs">
        <span className="rr-pr">
          <b className="rr-cnt" data-to={Number(car.pricePerDay) || 0}>{money(car.pricePerDay)}</b>
          <small>a day</small>
        </span>
        <Link className="rr-btn rr-light rr-sm rr-press" to={`/cars/${car._id}`}>Book the {car.model}</Link>
      </div>
      {!car.image && <PhotoCredit name={type} />}
    </article>
  );
}

const Skeleton = () => (
  <div className="rr-panel rr-skel" aria-hidden="true">
    <span className="rr-skel-line rr-skel-wide" />
    <span className="rr-skel-line" />
  </div>
);

// Count a price up from 0 to what it is, once. Under reduced motion it is
// never set back to 0 in the first place.
function countUp(el) {
  const to = Number(el.dataset.to) || 0;
  const o = { v: 0 };
  el.textContent = money(0);
  gsap.to(o, {
    v: to, duration: 1.4, ease: 'power2.out',
    onUpdate: () => { el.textContent = money(Math.round(o.v)); },
    onComplete: () => { el.textContent = money(to); },
  });
}

const RideGarage = ({ vehicles, loading }) => {
  const rootRef = useRef(null);
  const shown = (vehicles || []).slice(0, SHOWN);

  useGSAP(() => {
    if (loading || !shown.length) return;
    const root = rootRef.current;
    const track = root.querySelector('.rr-gtrack');
    const panels = [...root.querySelectorAll('.rr-panel')];
    const mm = gsap.matchMedia();

    mm.add(`${MM.wide} and ${MM.motion}`, () => {
      const dist = () => Math.max(0, track.scrollWidth - window.innerWidth + 64);
      const tw = gsap.to(track, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: root.querySelector('.rr-gpin'),
          start: 'top 64px',
          end: () => `+=${dist()}`,
          pin: true,
          scrub: 1,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          // Refreshed before the sections under it, so they are measured
          // with the pin's extra height already in place.
          refreshPriority: 1,
          onUpdate: (s) => gsap.set(root.querySelector('.rr-prog i'), { scaleX: s.progress }),
        },
      });
      panels.forEach((p) => {
        const cnt = p.querySelector('.rr-cnt');
        gsap.set(cnt, { textContent: money(0) });
        gsap.fromTo(p.querySelector('.rr-media img'), { xPercent: 8 }, {
          xPercent: -8, ease: 'none',
          scrollTrigger: { trigger: p, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true },
        });
        gsap.from(p.querySelectorAll('.rr-ptop > *, .rr-specs'), {
          y: 30, opacity: 0, stagger: 0.06, ease: EASE, duration: 0.7,
          scrollTrigger: { trigger: p, containerAnimation: tw, start: 'left 75%', toggleActions: 'play none none reverse' },
        });
        ScrollTrigger.create({ trigger: p, containerAnimation: tw, start: 'left 70%', once: true, onEnter: () => countUp(cnt) });
      });
    });

    mm.add(`${MM.narrow} and ${MM.motion}`, () => {
      panels.forEach((p) => {
        const cnt = p.querySelector('.rr-cnt');
        gsap.set(cnt, { textContent: money(0) });
        gsap.fromTo(p.querySelector('.rr-media img'), { yPercent: -6, scale: 1.1 }, {
          yPercent: 6, scale: 1.1, ease: 'none',
          scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true },
        });
        ScrollTrigger.create({ trigger: p, start: 'top 80%', once: true, onEnter: () => countUp(cnt) });
      });
    });

    // The photos arrive after the triggers are measured; measure again
    // once each one has a size.
    const imgs = [...root.querySelectorAll('img')];
    const refresh = () => ScrollTrigger.refresh();
    imgs.forEach((im) => { if (!im.complete) im.addEventListener('load', refresh, { once: true }); });
    ScrollTrigger.refresh();
    return () => imgs.forEach((im) => im.removeEventListener('load', refresh));
  }, { scope: rootRef, dependencies: [loading, vehicles], revertOnUpdate: true });

  if (!loading && !shown.length) return null;

  return (
    <section className="rr-garage" id="garage" aria-labelledby="home-vehicles" aria-busy={loading || undefined} ref={rootRef}>
      {/* The pin goes on this wrapper, not the section: GSAP puts a spacer
          around what it pins, and the section is the node React owns. */}
      <div className="rr-gpin">
        <div className="rr-wrap rr-sech" data-rr-up>
          <h2 id="home-vehicles">Pick your ride</h2>
          <p>Scroll to roll through the lot. Each one is cleaned and checked before it goes out.</p>
        </div>
        <div className="rr-gtrack">
          {loading
            ? Array.from({ length: SHOWN }, (_, i) => <Skeleton key={i} />)
            : shown.map((car) => <Panel key={car._id} car={car} />)}
        </div>
        <div className="rr-prog" aria-hidden="true"><i /></div>
      </div>
    </section>
  );
};

export default RideGarage;
