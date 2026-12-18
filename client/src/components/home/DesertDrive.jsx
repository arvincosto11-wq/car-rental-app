import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BRAND } from '../../brand';
import { VehicleGroup } from './VehicleArt';
import { VEHICLE_KINDS } from './homeRules';
import DdIcon from './ddIcons';
import useReducedMotion from './useReducedMotion';

// The hero: a vehicle driving a desert road, and the sunset when the theme
// changes.
//
// Drawn from design/landing/rentdrive-home-reference.html, values copied
// rather than eyeballed. Five stacked SVG layers, each the full 1440x800
// picture, so the pointer parallax can slide them at different depths
// without anything being re-laid-out: sky (with the stars and the dusk
// glow), the sun and moon on one arc, the far mesas, the near mesas, and
// the ground with the road, the cacti and the vehicle.
//
// WHAT MOVES, AND WHAT STOPS IT. The road dashes and the wheels loop; they
// are the only looping motion on the page. They stop when somebody presses
// Pause, when the scene is scrolled out of view, and when the tab is
// hidden — a loop nobody can see is battery spent for nothing. Everything
// else is a one-off: the vehicle swapping when the search's vehicle type
// changes, the hop and flash when it is clicked, and the sunset.
//
// THE SUNSET IS CSS, NOT JAVASCRIPT. Every colour in the picture is a
// --rd-scene-* tint with a light and a dark value, and the sun and moon sit
// on one group rotated 0° by day and 180° by night. So ThemeContext putting
// .dark on <body> is all it takes: each tint and the arc transition to the
// other value on the timings in index.css. This file only adds the dusk
// glow halfway through, and makes sure the change is NOT animated when
// nobody is watching it — on first load in dark mode, and while the hero
// is scrolled out of view. That is what .dd-still is for.

const DEPTH = [4, 10, 18, 26];

const STARS = [
  [120, 90, 1.6], [260, 160, 1.2], [420, 70, 1.8], [610, 130, 1.3], [760, 60, 1.5],
  [900, 150, 1.2], [1180, 90, 1.7], [1320, 170, 1.3], [1380, 60, 1.2], [980, 40, 1.4],
  [330, 230, 1.1], [1260, 250, 1.2], [560, 210, 1.0], [60, 200, 1.3],
];

const DASH_XS = Array.from({ length: 14 }, (_, i) => i * 128);

const CACTUS = 'M0 0 V-26 M0 -18 C-8 -18 -8 -24 -8 -28 M0 -12 C8 -12 8 -18 8 -22';
const CACTI = [
  'translate(150 592) scale(2.2)',
  'translate(1330 594) scale(1.8)',
  'translate(260 588) scale(1.3)',
];

// Where the vehicle stands. Below 900px the picture is cropped to its
// middle, and at desktop size the vehicle would be half off the left edge.
const PLACE_WIDE = 'translate(520 456) scale(1.55)';
const PLACE_NARROW = 'translate(590 524) scale(1)';
const NARROW = '(max-width: 900px)';

// Forces the browser to apply the classes set so far before the next ones,
// so a transition starts from where the element really is. Reading layout
// is the standard way to ask for that.
const settle = (el) => el.getBoundingClientRect();

const useNarrow = () => {
  const [narrow, setNarrow] = useState(() => window.matchMedia?.(NARROW).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(NARROW);
    if (!mq) return undefined;
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return narrow;
};

const DesertDrive = ({ kind, isDark, headline, lead }) => {
  const sceneRef = useRef(null);
  const l1 = useRef(null);
  const l2 = useRef(null);
  const l3 = useRef(null);
  const l4 = useRef(null);
  const carRef = useRef(null);
  const glowRef = useRef(null);
  const shownKind = useRef(null);
  const onScreen = useRef(true);
  const timers = useRef([]);
  const lastDark = useRef(isDark);

  const [paused, setPaused] = useState(false);
  const [unseen, setUnseen] = useState(false);
  // False until the page has painted once in the theme it loaded in.
  // Held in state, not toggled on the element by hand: the section's
  // className is React's, and a class added behind its back is put back
  // or wiped on the next render — pausing the drive would have switched
  // the sunset off for good.
  const [ready, setReady] = useState(false);
  const [tabHidden, setTabHidden] = useState(() => document.visibilityState === 'hidden');
  const reduced = useReducedMotion();
  const narrow = useNarrow();

  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Transitions stay off until the page has painted once in the theme it
  // loaded in. Two frames, not one: the theme class is set by an effect in
  // ThemeContext, which runs after this component's, and the browser has to
  // have drawn a frame in the right colours before the transitions are
  // allowed back — otherwise loading in dark mode plays a sunset.
  useEffect(() => {
    let a = 0;
    let b = 0;
    a = requestAnimationFrame(() => {
      b = requestAnimationFrame(() => setReady(true));
    });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, []);

  // In view or not. Out of view, the loops stop and the colours stop
  // animating: a theme switched while somebody is reading the FAQ should be
  // night when they scroll back, not a sunset replaying for nobody.
  useEffect(() => {
    const el = sceneRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => {
      onScreen.current = entry.isIntersecting;
      setUnseen(!entry.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // The pointer parallax. A mouse only — on touch there is no hover to
  // follow, and a scene that lurches when you scroll past it is worse than
  // one that holds still. Eased toward the pointer on each frame and
  // stopped once it arrives, so nothing runs while the mouse is still.
  useEffect(() => {
    const el = sceneRef.current;
    // Read once, here: the four layers are rendered once and never swapped.
    const layers = [l1.current, l2.current, l3.current, l4.current];
    if (!el || reduced) return undefined;
    let target = 0;
    let at = 0;
    let raf = 0;
    const paint = () => {
      at += (target - at) * 0.08;
      layers.forEach((layer, i) => {
        if (layer) layer.style.transform = `translate3d(${(at * DEPTH[i]).toFixed(2)}px,0,0)`;
      });
      raf = Math.abs(target - at) > 0.002 ? requestAnimationFrame(paint) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      target = -((e.clientX / window.innerWidth) * 2 - 1);
      kick();
    };
    const onLeave = () => { target = 0; kick(); };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
      layers.forEach((layer) => { if (layer) layer.style.transform = ''; });
    };
  }, [reduced]);

  // Which vehicle is on the road. The old one drives off to the right and
  // the new one comes in from the left.
  //
  // Done with classList rather than through React's className, because the
  // order matters and React does not promise one: the new vehicle has to be
  // put at the far left with its transition switched off, the browser made
  // to notice, and only then released to drive in. Rendered with a fixed
  // className and never re-rendered with a different one, so React leaves
  // these classes alone.
  useLayoutEffect(() => {
    const car = carRef.current;
    if (!car) return;
    const find = (k) => car.querySelector(`.dd-sv[data-k="${k}"]`);
    const next = find(kind);
    if (!next || shownKind.current === kind) return;

    const prev = shownKind.current ? find(shownKind.current) : null;
    shownKind.current = kind;

    if (!prev) {
      // First paint: it is simply there, not driving in from off-screen.
      next.classList.add('dd-pre', 'dd-cur');
      settle(next);
      next.classList.remove('dd-pre');
      return;
    }

    prev.classList.add('dd-out');
    prev.classList.remove('dd-cur');
    later(() => prev.classList.remove('dd-out'), reduced ? 0 : 1100);

    // Parked at the far left with no transition, then released.
    next.classList.add('dd-pre');
    next.classList.remove('dd-out');
    settle(next);
    next.classList.remove('dd-pre');
    next.classList.add('dd-cur');
    // `later` and `reduced` are read at the moment of the swap; re-running
    // this when they change would swap nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  // The dusk glow, played once each time the theme changes while the hero
  // is on screen. The colours and the arc need nothing from here; this is
  // the one part of the sunset that is an animation rather than a change
  // of value, so it has to be started.
  //
  // Compared with the last theme seen rather than skipped on the first
  // run: React runs effects twice on mount in development, and a "first
  // run" flag would play the glow on the second.
  useEffect(() => {
    if (lastDark.current === isDark) return;
    lastDark.current = isDark;
    const glow = glowRef.current;
    if (!glow || reduced || !onScreen.current) return;
    glow.classList.remove('dd-glow-go');
    settle(glow);
    glow.classList.add('dd-glow-go');
  }, [isDark, reduced]);

  // A hop and a flash of the headlights. In dark mode the lights are on
  // already and stay on; the flash only shows by day.
  const flash = () => {
    const car = carRef.current;
    if (!car) return;
    car.classList.remove('dd-hop');
    settle(car);
    car.classList.add('dd-hop');
    const current = car.querySelector('.dd-sv.dd-cur');
    if (!current) return;
    current.classList.add('dd-lights');
    later(() => current.classList.remove('dd-lights'), 700);
  };

  const onCarKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flash();
    }
  };

  const stopped = paused || unseen || tabHidden;
  const still = !ready || unseen;
  const pauseLabel = paused ? 'Play the drive' : 'Pause the drive';

  return (
    <section
      ref={sceneRef}
      className={`dd-scene${still ? ' dd-still' : ''}${stopped ? ' dd-paused' : ''}`}
      aria-label="A desert road with one of our vehicles on it"
    >
      <svg className="dd-ly" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
        <rect width="1440" height="800" fill="var(--rd-scene-sky)" />
        <rect ref={glowRef} className="dd-glow" width="1440" height="800" fill="#ee9a5e" opacity="0" />
        <g className="dd-stars">
          {STARS.map(([cx, cy, r], i) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} style={{ '--i': i }} />
          ))}
        </g>
      </svg>

      <svg ref={l1} className="dd-ly" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
        <g className="dd-arc">
          <circle cx="1080" cy="250" r="88" fill="#f2c777" />
          <path d="M360 1476 A74 74 0 1 0 360 1624 A92 92 0 0 1 360 1476 Z" fill="#efe3c8" />
        </g>
      </svg>

      <svg ref={l2} className="dd-ly" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
        <path d="M0 470 L120 470 L160 380 L380 380 L420 470 L640 470 L690 425 L900 425 L940 470 L1440 470 V800 H0Z" fill="var(--rd-scene-far)" />
      </svg>

      <svg ref={l3} className="dd-ly" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
        <path d="M0 545 L200 545 L240 485 L470 485 L510 545 L860 545 L900 500 L1120 500 L1160 545 L1440 545 V800 H0Z" fill="var(--rd-scene-near)" />
      </svg>

      {/* Not aria-hidden as a whole, unlike the others: the vehicle in it
          is a button. Everything else in it is marked hidden piece by
          piece. */}
      <svg ref={l4} className="dd-ly dd-ly-front" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMax slice" focusable="false">
        <g aria-hidden="true">
          <rect y="560" width="1440" height="240" fill="var(--rd-scene-ground)" />
          <rect y="600" width="1440" height="72" fill="var(--rd-scene-road)" />
          <g className="dd-dashes dd-loop">
            {DASH_XS.map((x) => <rect key={x} x={x} y="634" width="64" height="5" rx="2.5" />)}
          </g>
          {CACTI.map((t) => (
            <path key={t} transform={t} d={CACTUS} fill="none" stroke="var(--rd-ink-faint)" strokeWidth="2.2" strokeLinecap="round" />
          ))}
        </g>
        <g transform={narrow ? PLACE_NARROW : PLACE_WIDE}>
          <g
            ref={carRef}
            className="dd-drive"
            role="button"
            tabIndex={0}
            aria-label="Flash the headlights"
            onClick={flash}
            onKeyDown={onCarKey}
          >
            {VEHICLE_KINDS.map((k) => (
              <g key={k} className="dd-sv" data-k={k} aria-hidden="true">
                <VehicleGroup kind={k} />
              </g>
            ))}
          </g>
        </g>
      </svg>

      <div className="dd-copy">
        <div className="dd-wrap">
          <span className="dd-pill">
            <DdIcon name="pin" />
            {BRAND.locations.join(' \u00b7 ')}
          </span>
          <h1 className="dd-h1">{headline}</h1>
          <p className="dd-lead">{lead}</p>
        </div>
      </div>

      {/* The label changes with the state and is set as aria-label as well
          as shown, because on a phone the words are hidden and the icon is
          all there is — a hidden span gives a button no name at all. The
          icon changes too, for the same reason: on a phone it is the only
          sign of which state the drive is in. */}
      <button
        type="button"
        className="dd-pz"
        aria-pressed={paused}
        aria-label={pauseLabel}
        onClick={() => setPaused((p) => !p)}
      >
        <DdIcon name={paused ? 'play' : 'pause'} />
        <span aria-hidden="true">{pauseLabel}</span>
      </button>
    </section>
  );
};

export default DesertDrive;
