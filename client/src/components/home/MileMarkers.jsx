import { useEffect, useRef } from 'react';
import useReducedMotion from './useReducedMotion';

// How it works, as four mile markers on a road.
//
// The line under the markers fills left to right as the section scrolls
// up the screen, and each marker turns green when the line reaches it.
// The fill is a scaleX on one element, so scrolling repaints a single bar
// rather than laying anything out.
//
// The steps themselves are Home's — the same four, with the ages read from
// utils/renterAge.js — passed in rather than restated here.
//
// Two columns on a tablet and one on a phone, without the line: a road
// that turns a corner halfway is not a road any more.
//
// This is not the parked HowItWorks.jsx. That one is the previous design's
// version, kept on disk for the reasons in PARKED.md.
const MileMarkers = ({ steps, scroll }) => {
  const roadRef = useRef(null);
  const fillRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const road = roadRef.current;
    const fill = fillRef.current;
    if (!road || !fill) return undefined;
    const markers = [...road.querySelectorAll('.dd-mp')];
    const paint = (p) => {
      fill.style.transform = `scaleX(${p})`;
      markers.forEach((m, i) => m.classList.toggle('dd-on', p >= i / markers.length + 0.02));
    };
    // Reduced motion: drawn at its finished state and left there.
    if (reduced || !scroll) {
      paint(1);
      return undefined;
    }
    return scroll.subscribe((y, vh) => {
      const r = road.getBoundingClientRect();
      paint(Math.max(0, Math.min(1, (vh * 0.8 - r.top) / (r.height + vh * 0.25))));
    });
  }, [scroll, reduced, steps.length]);

  return (
    <section className="dd-sec" aria-labelledby="home-how" id="how-it-works">
      <div className="dd-wrap">
        <div className="dd-sh" data-reveal>
          <h2 id="home-how">How it works</h2>
          <p>Four mile markers, no surprises, and a real person at the other end of the phone.</p>
        </div>
        <div className="dd-road" ref={roadRef}>
          <div className="dd-ln" aria-hidden="true"><i ref={fillRef} /></div>
          <ol className="dd-mk">
            {steps.map(([title, body], i) => (
              <li key={title} className="dd-mp">
                <span className="dd-post" aria-hidden="true">{i + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
};

export default MileMarkers;
