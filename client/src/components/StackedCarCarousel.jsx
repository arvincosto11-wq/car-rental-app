import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { GOLD, GOLD_DARK, ON_GOLD } from '../theme';
import PromoBadge from './PromoBadge';
import Skeleton from './Skeleton';
import api from '../api';
import { money } from '../utils/money';

const STACK_SIZE = 3;
const HOLD_MS = 4000;

// Slot 0 = center (front, largest, clickable). Slot 1 sits behind and to
// the right (next car up), slot 2 behind and to the left (arrived from the
// right on a previous tick, about to exit). `x` is a percentage of the
// card's own width, not the container's — so the offset scales naturally
// with the card at any viewport size instead of needing pixel math. `filter`
// is animated the same way as the rest (framer-motion handles CSS filter
// transitions fine) — a real blur on the side cards reads as depth-of-field
// rather than just a dimmed duplicate of the front card.
const slotStyle = (slot) => {
  if (slot === 0) return { opacity: 1, scale: 1, x: '0%', zIndex: 3, filter: 'blur(0px) grayscale(0)' };
  if (slot === 1) return { opacity: 0.55, scale: 0.87, x: '46%', zIndex: 2, filter: 'blur(4px) grayscale(0.3)' };
  return { opacity: 0.5, scale: 0.87, x: '-46%', zIndex: 1, filter: 'blur(4px) grayscale(0.3)' };
};

// accent, onAccent and accentText let whoever renders this hand it a
// palette. All three default to the gold the rest of the site uses, so
// every existing caller is unchanged — the homepage passes its own green,
// because a gold Book Now button on a green page is the one thing on that
// page that looks like a mistake.
const StackedCarCarousel = ({ isDark, accent, onAccent, accentText }) => {
  const navigate = useNavigate();
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const wrapRef = useRef(null);
  const wheelCooldownRef = useRef(false);

  // The accent, as a fill, as what reads on that fill, and as lettering.
  // The price is the one that needs the third: the accent as text is a
  // different colour from the accent as a button, at both ends of the
  // site — gold needed a darker ink to clear 4.5:1 and so does the green.
  const fill = accent || (isDark ? GOLD_DARK : GOLD);
  const onFill = onAccent || ON_GOLD;
  const ink = accentText || accent || (isDark ? GOLD_DARK : GOLD);

  useEffect(() => {
    api.get('/cars/featured')
      .then((res) => setCars(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const advance = useCallback(() => {
    setIndex((i) => (i + 1) % cars.length);
  }, [cars.length]);

  const retreat = useCallback(() => {
    setIndex((i) => (i - 1 + cars.length) % cars.length);
  }, [cars.length]);

  // Front card navigates to its detail page. A side card instead rotates
  // itself into the front position — found by its real index in `cars`,
  // not a relative step, so it works the same whether it was on the left
  // or the right.
  const handleCardClick = (car, slot) => {
    if (slot === 0) {
      navigate(`/cars/${car._id}`);
      return;
    }
    const targetIndex = cars.findIndex((c) => c._id === car._id);
    if (targetIndex !== -1) setIndex(targetIndex);
  };

  useEffect(() => {
    if (cars.length < 2 || paused) return;
    const timer = setInterval(advance, HOLD_MS);
    return () => clearInterval(timer);
  }, [cars.length, paused, advance]);

  // Scroll wheel while hovering rotates the carousel instead of scrolling
  // the page. Attached as a native (non-passive) listener via ref rather
  // than React's onWheel — React attaches wheel listeners passively by
  // default for scroll performance, which would make preventDefault a
  // silent no-op. Debounced with a cooldown so one scroll gesture (a
  // mouse wheel notch, or a trackpad flick that fires many small deltas)
  // only advances one step instead of spinning through several.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || cars.length < 2) return;
    const handleWheel = (e) => {
      e.preventDefault();
      if (wheelCooldownRef.current) return;
      wheelCooldownRef.current = true;
      if (e.deltaY > 0) advance();
      else if (e.deltaY < 0) retreat();
      setTimeout(() => { wheelCooldownRef.current = false; }, 500);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [cars.length, advance, retreat]);

  // Matches the real card's own position/size (left: 13%, width: 74% of
  // wrap) so the skeleton sits exactly where the front card will appear —
  // no layout shift once the real data (or a cold-started backend
  // response) finally arrives.
  if (loading) {
    return (
      <div style={{ overflow: 'hidden', padding: '10px 0', width: '100%' }}>
        <div style={{ position: 'relative', width: '100%', maxWidth: '600px', height: '460px', margin: '0 auto' }}>
          <div style={{ position: 'absolute', top: 0, left: '13%', width: '74%' }}>
            <Skeleton height="210px" radius="16px 16px 0 0" isDark={isDark} />
            <div style={{ padding: '20px 22px', border: `1px solid ${isDark ? '#3a3b3c' : '#e5e7eb'}`, borderTop: 'none', borderRadius: '0 0 16px 16px' }}>
              <Skeleton width="70%" height="19px" isDark={isDark} style={{ marginBottom: '11px' }} />
              <Skeleton width="45%" height="12px" isDark={isDark} style={{ marginBottom: '16px' }} />
              <Skeleton height="38px" radius="8px" isDark={isDark} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (cars.length === 0) return null;

  const stackSize = Math.min(STACK_SIZE, cars.length);
  const visible = Array.from({ length: stackSize }, (_, offset) => cars[(index + offset) % cars.length]);

  const s = {
    // width: 100% here is load-bearing, not decorative: `outer` sits inside
    // a flex container (heroRight) as a flex ITEM, which shrink-to-fits its
    // content by default — and every real child further down (the cards in
    // `wrap`) is `position: absolute`, which doesn't count toward that
    // shrink-to-fit sizing. Without an explicit width here, `outer` would
    // collapse toward zero and `wrap`'s own `width: 100%` below would
    // resolve against that collapsed size instead of the space actually
    // available (this exact bug shipped once already — see git history).
    // Setting it here instead means `wrap` only needs a plain 100%.
    outer: { overflow: 'hidden', padding: '10px 0', width: '100%' },
    // Sized for the hero's right-hand column now (its only usage — see
    // Home.jsx), not a full-width section, so this stays a compact stage
    // rather than the ~960px it needed as a standalone section. Fluid up
    // to the cap so it actually shrinks at in-between viewport widths,
    // instead of a viewport-relative unit (92vw) that ignored how much
    // width this column — not the full viewport — actually has.
    wrap: {
      position: 'relative', width: '100%', maxWidth: '600px', height: '460px',
      margin: '0 auto',
    },
    glow: {
      position: 'absolute', top: '-60px', left: '50%', transform: 'translateX(-50%)',
      width: '600px', height: '460px', borderRadius: '50%', pointerEvents: 'none',
      background: isDark
        ? 'radial-gradient(circle, rgba(140, 192, 122,0.28) 0%, rgba(140, 192, 122,0) 70%)'
        : 'radial-gradient(circle, rgba(63, 111, 58,0.22) 0%, rgba(63, 111, 58,0) 70%)',
      filter: 'blur(40px)',
    },
    // Sized as a percentage of `wrap` (13% + 74% + 13% = 100%, so the card
    // sits centered) rather than mixing px/vw clamps with a negative
    // margin — that combination inverted itself on wide viewports and
    // shoved every card hundreds of pixels off-frame. Narrower side margins
    // than the old full-size version so the side cards only peek as thin
    // blurred slivers, matching a compact hero-embedded look.
    card: {
      position: 'absolute', top: 0, left: '13%', width: '74%',
      background: isDark ? '#242526' : '#fff',
      border: `1px solid ${isDark ? '#3a3b3c' : '#e5e7eb'}`,
      borderRadius: '16px', overflow: 'hidden',
      boxShadow: isDark ? '0 16px 40px rgba(0,0,0,0.5)' : '0 16px 40px rgba(0,0,0,0.12)',
      cursor: 'pointer',
    },
    imgWrap: { position: 'relative', width: '100%', height: '250px', background: isDark ? '#18191a' : '#f3f4f6', overflow: 'hidden' },
    // object-contain (not cover) + a deep drop-shadow instead of cropping
    // the photo to fill the box — gives the "car floating on its own"
    // look from the reference mockups, at the cost of some empty space
    // around photos whose aspect ratio doesn't match the box exactly.
    img: {
      width: '100%', height: '100%', objectFit: 'contain', padding: '12px',
      filter: 'drop-shadow(0 20px 30px rgba(0,0,0,0.5))',
    },
    categoryBadge: {
      position: 'absolute', top: '14px', right: '14px',
      background: fill, color: onFill,
      fontSize: '11px', fontWeight: '700', letterSpacing: '0.02em',
      padding: '5px 12px', borderRadius: '20px',
    },
    // Bottom-left, opposite the category badge — the two never collide and
    // the promo reads against the image rather than competing with the name.
    promoBadge: { position: 'absolute', bottom: '14px', left: '14px', zIndex: 2 },
    body: { padding: '20px 22px' },
    headRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '5px' },
    name: { fontSize: '19px', fontWeight: '700', color: isDark ? '#e4e6eb' : '#1a1a1a' },
    sub: {
      fontSize: '11.5px', fontWeight: '600', letterSpacing: '0.03em', textTransform: 'uppercase',
      color: isDark ? '#b0b3b8' : '#6b7280', marginBottom: '14px',
    },
    price: { fontSize: '26px', fontWeight: '900', letterSpacing: '-0.01em', color: ink, textAlign: 'right' },
    priceUnit: { fontSize: '11.5px', fontWeight: '500', color: isDark ? '#b0b3b8' : '#6b7280' },
    reserveBtn: {
      display: 'block', width: '100%', padding: '12px', marginTop: '2px',
      background: fill, color: onFill,
      border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer',
    },
    dots: { display: 'flex', justifyContent: 'center', gap: '7px', marginTop: '16px' },
    dot: (active) => ({
      width: active ? '30px' : '8px', height: '8px', borderRadius: '4px',
      background: active ? fill : (isDark ? '#3a3b3c' : '#d1d5db'),
      transition: 'width 0.3s, background 0.3s',
    }),
  };

  return (
    <div style={s.outer}>
      <div
        ref={wrapRef}
        style={s.wrap}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div style={s.glow} />
        <AnimatePresence initial={false}>
          {visible.map((car, slot) => {
            const target = slotStyle(slot);
            return (
              <motion.div
                key={car._id}
                initial={{ opacity: 0, scale: 0.8, x: '-70%' }}
                animate={target}
                exit={{ opacity: 0, scale: 0.75, x: '0%', y: 30 }}
                transition={{ duration: 0.7, ease: 'easeInOut' }}
                style={{ ...s.card, zIndex: target.zIndex }}
                onClick={() => handleCardClick(car, slot)}
                role={slot === 0 ? 'link' : 'button'}
                tabIndex={0}
                aria-label={slot === 0 ? `View ${car.brand} ${car.model} details` : `Bring ${car.brand} ${car.model} to the front`}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCardClick(car, slot); }}
              >
                <div style={s.imgWrap}>
                  {car.image && <img src={car.image} alt="" style={s.img} />}
                  {car.category && <span style={s.categoryBadge}>{car.category}</span>}
                  <PromoBadge promo={car.promo} isDark={isDark} style={s.promoBadge} />
                </div>
                <div style={s.body}>
                  <div style={s.headRow}>
                    <div style={s.name}>{car.brand} {car.model}</div>
                    <div style={s.price}>
                      {money(car.pricePerDay)}<br /><span style={s.priceUnit}>per day</span>
                    </div>
                  </div>
                  <div style={s.sub}>{car.category}{car.seats ? ` • ${car.seats} Seats` : ''}</div>
                  {slot === 0 && (
                    <button
                      type="button"
                      style={s.reserveBtn}
                      onClick={(e) => { e.stopPropagation(); navigate(`/cars/${car._id}`); }}
                    >
                      Book Now
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {cars.length > 1 && (
        <div style={s.dots}>
          {cars.map((car, i) => (
            <span key={car._id} style={s.dot(i === index)} />
          ))}
        </div>
      )}
    </div>
  );
};

export default StackedCarCarousel;
