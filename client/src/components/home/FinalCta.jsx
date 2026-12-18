import { useEffect, useRef } from 'react';
import { VehicleSvg } from './VehicleArt';
import DdIcon from './ddIcons';
import useReducedMotion from './useReducedMotion';

// The closing band: "Your dates, your city, a clean vehicle waiting."
//
// Find a vehicle scrolls back up to the search and puts the cursor in
// Pick-up date — the first thing somebody has to decide — rather than
// leaving them to find it. The focus waits for the scroll to land, and
// does not scroll the page itself, or the two fight.
//
// A small SUV drives across the bottom of the band once, the first time it
// comes into view. Once: it is a flourish, and a flourish on a loop is the
// thing people learn to resent.
const FinalCta = () => {
  const bandRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const band = bandRef.current;
    if (!band || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      band.classList.add('dd-in');
      io.disconnect();
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    io.observe(band);
    return () => io.disconnect();
  }, []);

  const findVehicle = (e) => {
    e.preventDefault();
    const form = document.getElementById('search');
    if (!form) return;
    // Clear the fixed navbar, which would otherwise cover the dates.
    const top = form.getBoundingClientRect().top + window.scrollY - 96;
    const focusDates = () => document.getElementById('home-pickup-date')?.focus({ preventScroll: true });
    if (reduced) {
      window.scrollTo(0, top);
      focusDates();
      return;
    }
    // Focusing mid-scroll stops a smooth scroll short in Chrome, so wait
    // for it to land; the timer covers browsers without scrollend.
    let done = false;
    const land = () => {
      if (done) return;
      done = true;
      window.removeEventListener('scrollend', land);
      focusDates();
    };
    window.addEventListener('scrollend', land);
    setTimeout(land, 1500);
    window.scrollTo({ top, behavior: 'smooth' });
  };

  return (
    <section className="dd-wrap dd-cta-sec" aria-labelledby="home-cta">
      <div data-reveal>
        <div className="dd-cta" ref={bandRef}>
          <div className="dd-mini" aria-hidden="true"><VehicleSvg kind="crv" /></div>
          <h2 id="home-cta">Your dates, your city, a clean vehicle waiting.</h2>
          <a className="dd-btn dd-btn-inv" href="#search" onClick={findVehicle}>
            <DdIcon name="search" />
            Find a vehicle
          </a>
        </div>
      </div>
    </section>
  );
};

export default FinalCta;
