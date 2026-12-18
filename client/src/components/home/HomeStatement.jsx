import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, MM } from './road/gsapSetup';

// "Keys in hand, miles ahead. The price you see is the price you pay, and
// every renter is ID-verified." — lit word by word as it scrolls past.
//
// Each word starts at a fifth of full strength, and more of them come up
// as the sentence moves from 80% of the way down the screen to 45%. The
// words are spans written once; scrolling only toggles a class on them, so
// nothing is laid out again on the way past. "price" and "ID-verified" —
// the two promises — light in the green.
//
// THE RESTING STATE IS FULL STRENGTH. The fade belongs to .rr-js, added
// only once the scroll effect is running, so a page whose script never
// ran, or somebody who asked for reduced motion, reads the whole sentence.
//
// This was the Desert drive page's statement, on its own scroll loop; it
// now runs on ScrollTrigger like everything else on the page.
const STATEMENT = 'Keys in hand, miles ahead. The price you see is the price you pay, and every renter is ID-verified.';
const WORDS = STATEMENT.split(' ');
const ACCENT = /^(price|ID-verified)/;

const HomeStatement = () => {
  const rootRef = useRef(null);

  useGSAP(() => {
    const p = rootRef.current.querySelector('p');
    const words = [...p.querySelectorAll('.rr-sw')];
    gsap.matchMedia().add(MM.motion, () => {
      p.classList.add('rr-js');
      const st = ScrollTrigger.create({
        trigger: p,
        start: 'top 80%',
        end: 'bottom 45%',
        onUpdate: (self) => {
          const n = Math.round(self.progress * words.length);
          words.forEach((w, i) => w.classList.toggle('rr-on', i < n));
        },
      });
      return () => {
        st.kill();
        p.classList.remove('rr-js');
      };
    });
  }, { scope: rootRef });

  return (
    <section className="rr-stmt rr-wrap" aria-label="Our promise" ref={rootRef}>
      {/* Split for the effect only; a screen reader gets the sentence whole.
          Index keys are right: a fixed sentence that never reorders. */}
      <p>
        <span className="sr-only">{STATEMENT}</span>
        {WORDS.map((w, i) => (
          <span key={i} aria-hidden="true">
            <span className={`rr-sw${ACCENT.test(w) ? ' rr-acc' : ''}`}>{w}</span>
            {i < WORDS.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>
    </section>
  );
};

export default HomeStatement;
