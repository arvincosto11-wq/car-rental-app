import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useUIFeedback } from '../context/UIFeedbackContext';
import StackedCarCarousel from '../components/StackedCarCarousel';
import HomeFooter from '../components/home/HomeFooter';
import HOME_ICONS from '../components/home/desertIcons';
import DesertReviews from '../components/home/DesertReviews';
import usePageTitle from '../hooks/usePageTitle';
import api from '../api';
import { BRAND } from '../brand';
import { MIN_SELF_DRIVE_AGE, MIN_ACCOUNT_AGE } from '../utils/renterAge';

// The homepage, in the Desert Neighbour direction.
//
// WHAT THIS IS. The first page of a site-wide redesign: sand and forest
// green, Fraunces over Nunito Sans, a search card overlapping an
// illustrated desert. The palette lives on .rd-home in index.css rather
// than in :root, because only this page has been redesigned — every other
// page and the whole admin keeps the gold-on-grey design until its turn.
// Somebody clicking through to a vehicle page will see the design change,
// and that is a known seam rather than a bug.
//
// WHAT IS NOT HERE YET. The old page also carried a stacked car carousel,
// an "experience" band, an occasions section built on photographs, and
// pulled review quotes. None of those were drawn in this direction, so
// rather than guess at them they have gone back to be designed. The page
// is shorter than it was on purpose, and this comment is the record of
// why.
//
// WHAT IS REAL. The rating and review count come from the database and the
// whole chip is absent when there is nothing to report — an empty claim is
// worse than no claim. The phone, email, cities and hours come from
// brand.js, which an operator edits on the Brand screen. The age rules
// come from utils/renterAge.js, so the page cannot drift from what the
// booking form actually enforces.
const CATEGORIES = ['Sedan', 'SUV', 'Hatchback', 'Van', 'Truck', 'Coupe', 'Motorcycle'];

const Home = () => {
  const [rating, setRating] = useState(null);
  const [testimonials, setTestimonials] = useState([]);
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [searchCategory, setSearchCategory] = useState('');
  // Which way they intend to rent. It does not filter anything yet — it
  // sets the expectation, and the age line under it changes with it, which
  // is the question people actually arrive with.
  const [driving, setDriving] = useState('self-drive');
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const { toast } = useUIFeedback();
  usePageTitle();

  // Real social proof rather than borrowed logos: the rating across every
  // vehicle, weighted by review count so one five-star review on one car
  // cannot outweigh twenty on another.
  useEffect(() => {
    api.get('/cars')
      .then(({ data }) => {
        const rated = (data || []).filter((c) => c.ratingCount > 0);
        const count = rated.reduce((sum, c) => sum + c.ratingCount, 0);
        if (!count) return;
        const weighted = rated.reduce((sum, c) => sum + c.avgRating * c.ratingCount, 0);
        setRating({ average: weighted / count, count });
      })
      .catch(() => setRating(null));
  }, []);

  // Real quotes from finished rentals. A failure here leaves the section
  // unrendered, which is the same thing that happens when there are no
  // reviews yet — and the right outcome either way.
  useEffect(() => {
    api.get('/cars/reviews/featured')
      .then(({ data }) => setTestimonials(Array.isArray(data) ? data : []))
      .catch(() => setTestimonials([]));
  }, []);

  const handleSearch = () => {
    const today = new Date().toISOString().split('T')[0];
    if (pickupDate && pickupDate < today) {
      toast.error('Pick-up date cannot be in the past.');
      return;
    }
    if (pickupDate && returnDate && returnDate < pickupDate) {
      toast.error('Return date must be on or after the pick-up date.');
      return;
    }
    const params = new URLSearchParams();
    if (pickupDate) params.set('pickup', pickupDate);
    if (returnDate) params.set('return', returnDate);
    if (searchCategory) params.set('category', searchCategory);
    navigate(`/cars${params.toString() ? `?${params}` : ''}`);
  };

  const Icon = HOME_ICONS;
  const s = {
    page: {
      background: 'var(--rd-bg)',
      color: 'var(--rd-ink)',
      fontFamily: 'var(--rd-font-body)',
      fontSize: '16px',
      lineHeight: 1.5,
      WebkitFontSmoothing: 'antialiased',
      minHeight: '100vh',
    },
    // The top padding clears the navbar, which on the homepage alone is
    // position:fixed and transparent — the old hero was built to sit under
    // it. Without this the city pill lands on top of the nav links.
    section: { maxWidth: '1280px', margin: '0 auto', padding: '104px 32px 0' },

    cityPill: {
      display: 'inline-flex', alignItems: 'center', gap: '8px',
      background: 'var(--rd-surface)', color: 'var(--rd-accent-text)',
      fontWeight: 800, fontSize: '14px', padding: '8px 16px', borderRadius: 'var(--rd-radius-pill)',
    },
    h1: {
      fontFamily: 'var(--rd-font-display)', fontWeight: 600,
      lineHeight: 1.04, letterSpacing: '-0.02em', margin: '20px 0 0',
      textWrap: 'balance',
    },
    lead: { margin: '20px 0 0', fontSize: '20px', lineHeight: 1.55, color: 'var(--rd-ink-muted)', maxWidth: '520px' },

    card: {
      // It used to be pulled up 58px to overlap the illustration. With the
      // vehicles there instead, overlapping would cover the front card —
      // the one that is clickable — so it sits below the hero now.
      position: 'relative', marginTop: '28px', marginLeft: '32px', marginRight: '32px',
      background: 'var(--rd-surface)', border: '1px solid var(--rd-line)',
      borderRadius: '28px', padding: '24px',
      boxShadow: '0 22px 44px -22px rgba(40, 25, 5, 0.45)',
    },
    toggleRow: { display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' },
    toggle: (on) => ({
      background: on ? 'var(--rd-accent)' : 'transparent',
      color: on ? 'var(--rd-on-accent)' : 'var(--rd-ink)',
      border: `1px solid ${on ? 'var(--rd-accent)' : 'var(--rd-line)'}`,
      borderRadius: 'var(--rd-radius-pill)', height: '40px', padding: '0 16px',
      cursor: 'pointer', fontWeight: 600, fontSize: '14px', fontFamily: 'inherit',
    }),
    label: { display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 },
    labelText: { fontSize: '13px', fontWeight: 700, color: 'var(--rd-ink-muted)' },
    input: {
      border: '1.5px solid var(--rd-line)', background: 'var(--rd-bg)', color: 'var(--rd-ink)',
      borderRadius: 'var(--rd-radius-field)', padding: '0 16px', height: '52px',
      fontSize: '16px', fontWeight: 600, fontFamily: 'var(--rd-font-body)', outline: 0, width: '100%',
    },
    find: {
      cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
      background: 'var(--rd-accent)', color: 'var(--rd-on-accent)', whiteSpace: 'nowrap',
      border: 0, borderRadius: 'var(--rd-radius-pill)', height: '52px', padding: '0 28px',
      fontWeight: 800, fontSize: '16px', fontFamily: 'inherit',
    },

    trust: { display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '12px', marginTop: '22px' },
    chip: {
      display: 'inline-flex', alignItems: 'center', gap: '8px',
      border: '1.5px solid var(--rd-line)', borderRadius: 'var(--rd-radius-pill)',
      padding: '8px 16px', fontWeight: 600, fontSize: '15px',
    },

    steps: { maxWidth: '1280px', margin: '88px auto 0', padding: '0 32px' },
    stepsHead: { textAlign: 'center', maxWidth: '620px', margin: '0 auto 36px' },
    h2: {
      fontFamily: 'var(--rd-font-display)', fontWeight: 600, lineHeight: 1.1,
      margin: 0, letterSpacing: '-0.015em', textWrap: 'balance',
    },
    stepsLead: { margin: '12px 0 0', color: 'var(--rd-ink-muted)', fontSize: '18px' },
    step: {
      background: 'var(--rd-surface)', borderRadius: 'var(--rd-radius-card)', padding: '28px',
      display: 'flex', flexDirection: 'column', gap: '14px',
    },
    stepNum: {
      width: '44px', height: '44px', borderRadius: '50%',
      background: 'var(--rd-accent)', color: 'var(--rd-on-accent)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'var(--rd-font-display)', fontWeight: 700, fontSize: '22px',
    },
    stepTitle: { margin: 0, fontFamily: 'var(--rd-font-display)', fontWeight: 600, fontSize: '23px', lineHeight: 1.2 },
    stepBody: { margin: 0, color: 'var(--rd-ink-muted)', fontSize: '16px', lineHeight: 1.55 },
  };

  const STEPS = [
    ['Pick dates and a vehicle', 'Choose your pick-up and return dates and the kind of vehicle you need. We’ll show what’s free.'],
    ['Book and pay by card', 'You pay in full when you book. The price you see is the price you pay.'],
    ['Pick up, with your ID', 'Every renter is ID-verified. At pickup we place a hold on the same card for fuel and damage.'],
    ['Drive, then bring it back',
      `Drive yourself from ${MIN_SELF_DRIVE_AGE}, or have one of our drivers take the wheel. `
      + `Accounts and driver bookings start at ${MIN_ACCOUNT_AGE}.`],
  ];

  return (
    <div className="rd-page rd-home" style={s.page}>
      <section className="rd-top" style={s.section}>
        <div className="rd-hero">
          {/* The bottom padding is what the search card overlaps. The card
              is pulled up 58px, and at narrower widths the headline wraps
              to three lines and this column becomes the taller of the two
              — so without a reserved strip here the card lands on the last
              line of the paragraph instead of on the illustration. */}
          <div className="rd-hero-copy">
            <span style={s.cityPill}>
              <Icon name="pin" size={16} />
              {BRAND.locations.join(' · ')}
            </span>
            <h1 className="rd-h1" style={s.h1}>A clean, well-kept vehicle, waiting for you.</h1>
            <p style={s.lead}>
              We’re a small Arizona operator. Ordinary vehicles, looked after properly, ready for
              pickup in {BRAND.locations.slice(0, -1).join(', ')} or {BRAND.locations.at(-1)}.
            </p>
          </div>
          {/* Real vehicles, back where they were. The comp put an
              illustration here; a stack of the actual cars on the books,
              priced and clickable, is a better hero than a drawing of two
              cars we do not own. */}
          <div className="rd-hero-stack">
            <StackedCarCarousel
              isDark={isDark}
              accent="var(--rd-accent)"
              onAccent="var(--rd-on-accent)"
              accentText="var(--rd-accent-text)"
            />
          </div>
        </div>

        <div className="rd-search" style={s.card}>
          <div role="group" aria-label="How you want to rent" style={s.toggleRow}>
            <button
              type="button"
              aria-pressed={driving === 'self-drive'}
              style={s.toggle(driving === 'self-drive')}
              onClick={() => setDriving('self-drive')}
            >
              Self-drive · {MIN_SELF_DRIVE_AGE}+
            </button>
            <button
              type="button"
              aria-pressed={driving === 'with-driver'}
              style={s.toggle(driving === 'with-driver')}
              onClick={() => setDriving('with-driver')}
            >
              With a driver · {MIN_ACCOUNT_AGE}+
            </button>
          </div>

          <div className="rd-search-row">
            <label style={s.label} htmlFor="home-pickup-date">
              <span style={s.labelText}>Pick-up date</span>
              <input
                id="home-pickup-date"
                type="date"
                style={s.input}
                value={pickupDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => setPickupDate(e.target.value)}
              />
            </label>

            <label style={s.label} htmlFor="home-return-date">
              <span style={s.labelText}>Return date</span>
              <input
                id="home-return-date"
                type="date"
                style={s.input}
                value={returnDate}
                min={pickupDate || new Date().toISOString().split('T')[0]}
                onChange={(e) => setReturnDate(e.target.value)}
              />
            </label>

            <label style={s.label} htmlFor="home-search-category">
              <span style={s.labelText}>Vehicle type</span>
              <span style={{ position: 'relative', display: 'block' }}>
                <select
                  id="home-search-category"
                  style={{ ...s.input, appearance: 'none', WebkitAppearance: 'none', paddingRight: '34px', cursor: 'pointer' }}
                  value={searchCategory}
                  onChange={(e) => setSearchCategory(e.target.value)}
                >
                  <option value="">Any vehicle</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <Icon
                  name="chevron"
                  color="var(--rd-ink-muted)"
                  style={{ position: 'absolute', right: '10px', top: '50%', marginTop: '-9px', pointerEvents: 'none' }}
                />
              </span>
            </label>

            <button type="button" style={s.find} onClick={handleSearch}>
              <Icon name="search" color="var(--rd-on-accent)" />
              Find vehicles
            </button>
          </div>
        </div>

        <div className="rd-trust" style={s.trust}>
          {/* Shown only when there is something to report. A site that says
              "0 reviews" has told you something it did not mean to. */}
          {rating && (
            <span style={s.chip}>
              <Icon name="star" />
              <span>{rating.average.toFixed(1)} · {rating.count} review{rating.count === 1 ? '' : 's'}</span>
            </span>
          )}
          <span style={s.chip}><Icon name="shield" /><span>ID-verified renters</span></span>
          <span style={s.chip}><Icon name="receipt" /><span>No hidden fees</span></span>
          <span style={s.chip}><Icon name="clock" /><span>Open {BRAND.hours}</span></span>
        </div>
      </section>

      <section style={s.steps} id="how-it-works">
        <div style={s.stepsHead}>
          <h2 className="rd-h2" style={s.h2}>How it works</h2>
          <p style={s.stepsLead}>Four steps, no surprises, and a real person at the other end of the phone.</p>
        </div>
        <div className="rd-steps">
          {STEPS.map(([title, body], i) => (
            <div key={title} style={s.step}>
              <span style={s.stepNum}>{i + 1}</span>
              <h3 style={s.stepTitle}>{title}</h3>
              <p style={s.stepBody}>{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* After the steps, not before: somebody who has just read how it
          works is the person a review is for. */}
      <DesertReviews testimonials={testimonials} />

      <HomeFooter />
    </div>
  );
};

export default Home;
