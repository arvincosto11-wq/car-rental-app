import { useEffect, useRef } from 'react';
import useReducedMotion from './useReducedMotion';

// "Ordinary vehicles, looked after properly. Priced up front. Picked up in
// your city." — lit word by word as it is read.
//
// Each word sits at about a quarter strength and comes up to full as it
// passes 62% of the way down the screen. The words are spans written once
// at render; scrolling only adds or removes a class on them, so nothing is
// laid out again on the way past.
//
// The resting state is FULL colour, not faded. The fade is applied by the
// .dd-js class this component adds once it is running, so a page whose
// script never ran — or somebody who asked for reduced motion — reads the
// sentence at full strength rather than a ghost of it.
const STATEMENT = 'Ordinary vehicles, looked after properly. Priced up front. Picked up in your city.';
const WORDS = STATEMENT.split(' ');
const LINE = 0.62;

const HomeStatement = ({ scroll }) => {
  const textRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const p = textRef.current;
    if (!p || reduced || !scroll) return undefined;
    const words = [...p.querySelectorAll('.dd-w')];
    p.classList.add('dd-js');
    const stop = scroll.subscribe((y, vh) => {
      words.forEach((w) => w.classList.toggle('dd-on', w.getBoundingClientRect().top < vh * LINE));
    });
    return () => {
      stop();
      p.classList.remove('dd-js');
    };
  }, [scroll, reduced]);

  return (
    <section className="dd-st" aria-label="What we promise">
      <div className="dd-wrap">
        {/* The words are split for the effect only; a screen reader gets
            the sentence whole, from the hidden copy. Index keys are right
            here: it is a fixed sentence that never reorders. */}
        <p ref={textRef}>
          <span className="sr-only">{STATEMENT}</span>
          {WORDS.map((w, i) => (
            <span key={i} className="dd-w" aria-hidden="true">{w}{i < WORDS.length - 1 ? ' ' : ''}</span>
          ))}
        </p>
      </div>
    </section>
  );
};

export default HomeStatement;
