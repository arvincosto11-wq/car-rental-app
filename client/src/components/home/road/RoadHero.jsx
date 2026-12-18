import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, SplitText, useGSAP, EASE, MM } from './gsapSetup';
import { videoSrc, poster } from './media';
import { goTo, goToSearch } from './goTo';
import DdIcon from '../ddIcons';
import Chevrons from './Chevrons';
import useReducedMotion from '../useReducedMotion';
import { BRAND } from '../../../brand';

// The hero: a drone shot of a desert highway, full screen, under a dark
// scrim, with "The open road starts here".
//
// ON ARRIVAL the frame opens out of a rounded card, the headline rises a
// word at a time and the lead and buttons follow it. ON SCROLL, scrubbed,
// the frame shrinks back into a rounded card, the video zooms in a little
// and the words drift up and fade. With a mouse the video drifts against
// the pointer and the two buttons lean toward it.
//
// THE VIDEO IS DECORATION. It is aria-hidden and has no sound. It plays
// muted and looped, stops when the hero is off screen, and has a visible
// Pause button, because moving pictures you cannot stop are a problem for
// some people and an annoyance for most. Under reduced motion it does not
// start at all: the poster stands in, and the button can still play it.
//
// NOT FILMED IN ARIZONA, so nothing on the page says where it was shot.
const HEADLINE = 'The open road starts here';
const LEAD = 'Rent a car or an SUV, or book one of our drivers. Pay once, pick up with your ID, and go.';

const RoadHero = () => {
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const reduced = useReducedMotion();
  // Paused by the person, as against paused because it is off screen. Starts
  // paused under reduced motion, which is the same as somebody having
  // pressed the button before they arrived.
  const [startPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [userPaused, setUserPaused] = useState(startPaused);
  // The scroll handler below is set up once and reads the latest choice
  // through this, rather than being torn down on every press.
  const paused = useRef(startPaused);
  useEffect(() => { paused.current = userPaused; }, [userPaused]);
  const [src] = useState(() => videoSrc('hero'));

  const toggle = () => {
    const v = videoRef.current;
    const next = !userPaused;
    setUserPaused(next);
    if (!v) return;
    if (next) v.pause();
    else v.play().catch(() => {});
  };

  useGSAP(() => {
    const root = rootRef.current;
    const video = videoRef.current;

    // Off screen, the video stops; back on screen it carries on — unless
    // somebody paused it, which is theirs to undo.
    ScrollTrigger.create({
      trigger: root,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => {
        if (paused.current || !video) return;
        if (self.isActive) video.play().catch(() => {});
        else video.pause();
      },
    });

    const mm = gsap.matchMedia();
    mm.add(MM.motion, () => {
      const split = SplitText.create(root.querySelector('.rr-h1'), { type: 'words', mask: 'words' });
      gsap.timeline({ defaults: { ease: EASE } })
        .from(root.querySelector('.rr-hv'), { clipPath: 'inset(12% 8% 12% 8% round 40px)', duration: 1.6, ease: 'power3.inOut' })
        .from(split.words, { yPercent: 110, duration: 0.9, stagger: 0.07 }, '-=0.9')
        .from(root.querySelectorAll('.rr-eyebrow, .rr-lead, .rr-hcta, .rr-vctl'), { y: 16, opacity: 0, duration: 0.6, stagger: 0.08 }, '-=0.6');

      const scrub = { trigger: root, start: 'top top', end: 'bottom top', scrub: true };
      gsap.fromTo(root.querySelector('.rr-hv'),
        { clipPath: 'inset(0% 0% 0% 0% round 0px)' },
        { clipPath: 'inset(6% 4% 0% 4% round 40px)', ease: 'none', immediateRender: false, scrollTrigger: scrub });
      gsap.fromTo(video, { scale: 1.02, yPercent: 0 }, { scale: 1.1, yPercent: 4, ease: 'none', immediateRender: false, scrollTrigger: scrub });
      gsap.fromTo(root.querySelector('.rr-hin'), { yPercent: 0, opacity: 1 },
        { yPercent: -18, opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { ...scrub, end: '60% top' } });
    });

    // The pointer, on devices that have one that hovers.
    mm.add(`${MM.motion} and ${MM.hover}`, () => {
      const media = root.querySelector('.rr-hv .rr-media');
      const mx = gsap.quickTo(media, 'x', { duration: 1.2, ease: EASE });
      const my = gsap.quickTo(media, 'y', { duration: 1.2, ease: EASE });
      const drift = (e) => {
        mx((e.clientX / window.innerWidth - 0.5) * -24);
        my((e.clientY / window.innerHeight - 0.5) * -16);
      };
      root.addEventListener('pointermove', drift);

      const leaners = [...root.querySelectorAll('.rr-mag')].map((b) => {
        const bx = gsap.quickTo(b, 'x', { duration: 0.4, ease: EASE });
        const by = gsap.quickTo(b, 'y', { duration: 0.4, ease: EASE });
        const move = (e) => {
          const r = b.getBoundingClientRect();
          bx((e.clientX - r.left - r.width / 2) * 0.25);
          by((e.clientY - r.top - r.height / 2) * 0.35);
        };
        const leave = () => gsap.to(b, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.5)', overwrite: true });
        b.addEventListener('pointermove', move);
        b.addEventListener('pointerleave', leave);
        return () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerleave', leave); };
      });
      return () => {
        root.removeEventListener('pointermove', drift);
        leaners.forEach((off) => off());
      };
    });
  }, { scope: rootRef });

  return (
    <section className="rr-hero" id="top" aria-label="Intro" ref={rootRef}>
      <div className="rr-hv">
        <div className="rr-media">
          <video
            ref={videoRef}
            src={src}
            poster={poster('hero')}
            autoPlay={!startPaused}
            muted
            loop
            playsInline
            // The whole clip, so it loops without stalling — unless it is
            // not going to play, in which case only the poster is fetched.
            preload={startPaused ? 'none' : 'auto'}
            aria-hidden="true"
          />
        </div>
        <span className="rr-sc" />
      </div>

      <div className="rr-vctl">
        <button
          type="button"
          className="rr-press"
          aria-pressed={userPaused}
          aria-label={userPaused ? 'Play the background video' : 'Pause the background video'}
          onClick={toggle}
        >
          <DdIcon name={userPaused ? 'play' : 'pause'} size={18} />
        </button>
      </div>

      <div className="rr-hin">
        <span className="rr-eyebrow"><b aria-hidden="true" />{BRAND.locations.join(' · ')}</span>
        <h1 className="rr-h1">{HEADLINE}</h1>
        <div className="rr-hrow">
          <p className="rr-lead">{LEAD}</p>
          <div className="rr-hcta">
            <a className="rr-btn rr-light rr-sweep rr-press rr-mag" href="#search"
              onClick={(e) => { e.preventDefault(); goToSearch(reduced); }}>
              Find a vehicle<Chevrons />
            </a>
            <a className="rr-btn rr-glass rr-press rr-mag" href="#cities"
              onClick={(e) => { e.preventDefault(); goTo('cities', { reduced }); }}>
              See the cities
            </a>
          </div>
        </div>
      </div>
      <span className="rr-cue" aria-hidden="true" />
    </section>
  );
};

export default RoadHero;
