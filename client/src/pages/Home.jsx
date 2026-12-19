import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap, ScrollTrigger, useGSAP, EASE, T, MM } from '../components/home/road/gsapSetup';
import RoadHero from '../components/home/road/RoadHero';
import RoadSearch from '../components/home/road/RoadSearch';
import HomeStatement from '../components/home/HomeStatement';
import RideGarage from '../components/home/road/RideGarage';
import ScrollToDrive from '../components/home/road/ScrollToDrive';
import CityStack from '../components/home/road/CityStack';
import HomeNumbers from '../components/home/road/HomeNumbers';
import RoadLanesReviews from '../components/home/road/RoadLanesReviews';
import RoadFaq from '../components/home/road/RoadFaq';
import RoadCta from '../components/home/road/RoadCta';
import HomeFooter from '../components/home/HomeFooter';
import useHeroNav from '../components/home/road/useHeroNav';
import useScrollMemory from '../hooks/useScrollMemory';
import usePageTitle from '../hooks/usePageTitle';
import api from '../api';
import { MIN_SELF_DRIVE_AGE, MIN_ACCOUNT_AGE } from '../utils/renterAge';

// The homepage: "Real road".
//
// Built from design/landing-real/rentdrive-real-road-reference.html and the
// brief beside it. Real footage and photographs of the road where the
// Desert drive page had a drawing: a drone shot of a desert highway that
// shrinks into a card as you scroll, the search, the promise, the vehicles
// on a pinned sideways track, a clip over a car's hood that you drive by
// scrolling, the three cities stacked like cards, three figures, the
// reviews, the questions, and Monument Valley to close.
//
// WHAT IS REAL. Everything that states a fact reads it from where the
// system keeps it, exactly as on the page before. The rating and the
// reviews come from the database and are absent when there is nothing to
// show. The vehicles and the search card's "from" rate come from
// /cars/featured. The phone, cities and hours are brand.js, the ages
// utils/renterAge.js, the hours utils/phTime.js and the cancellation
// wording utils/refundPolicy.js.
//
// WHAT DID NOT CHANGE. The search: same fields, same checks, same words,
// same /cars address. The navbar, except that it goes translucent over the
// hero and slides away while you scroll down (useHeroNav). The footer,
// which now also credits the photographers.
//
// THE MEDIA is in client/public/landing/ with CREDITS.md; who took what is
// in components/home/road/media.js.
//
// MOTION. GSAP only, registered once in road/gsapSetup.js, each section
// with its own useGSAP scope so everything is undone when the page goes.
// Desktop and phone layouts, and reduced motion, are gsap.matchMedia
// conditions. Under reduced motion nothing autoplays, pins, scrubs or
// drifts, and every section rests in its final state.
//
// The Desert drive sections this replaces are parked, not deleted — see
// components/home/PARKED.md.

// Three of the four steps from the page before, in its words.
const STEPS = [
  ['Pick dates and a vehicle', 'Choose your pick-up and return dates and the kind of vehicle you need. We\u2019ll show what\u2019s free.'],
  ['Pick up, with your ID', 'Every renter is ID-verified. At pickup we place a hold on the same card for fuel and damage.'],
  ['Drive, then bring it back',
    `Drive yourself from ${MIN_SELF_DRIVE_AGE}, or have one of our drivers take the wheel. `
    + `Accounts and driver bookings start at ${MIN_ACCOUNT_AGE}.`],
];

const Home = () => {
  const [rating, setRating] = useState(null);
  const [testimonials, setTestimonials] = useState([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [featured, setFeatured] = useState([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [searchCategory, setSearchCategory] = useState('');
  // Which way they intend to rent. It filters nothing — it sets the
  // expectation and carries the age that applies.
  const [driving, setDriving] = useState('self-drive');
  const rootRef = useRef(null);
  const navigate = useNavigate();
  usePageTitle();
  useHeroNav('.rr-hero');

  // The rating across every vehicle, weighted by review count so one
  // five-star review on one car cannot outweigh twenty on another.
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

  // Real quotes from finished rentals. A failure leaves the section
  // unrendered, which is what happens when there are none yet too.
  useEffect(() => {
    api.get('/cars/reviews/featured')
      .then(({ data }) => setTestimonials(Array.isArray(data) ? data : []))
      .catch(() => setTestimonials([]))
      .finally(() => setReviewsLoaded(true));
  }, []);

  // The vehicles on the panels, and the rates the search card quotes "from".
  useEffect(() => {
    api.get('/cars/featured')
      .then(({ data }) => setFeatured(Array.isArray(data) ? data : []))
      .catch(() => setFeatured([]))
      .finally(() => setFeaturedLoading(false));
  }, []);

  // Two sections arrive after the first paint and change the page's height,
  // so a refresh cannot put somebody back where they were until both are in.
  useScrollMemory('home', reviewsLoaded && !featuredLoading);

  // The reveals: section headings and the figures rise in once, in batches,
  // as they arrive. Measured again whenever a late section lands, and once
  // the fonts and the photos have their real sizes, because every trigger
  // below a pinned section depends on how tall everything above it is.
  useGSAP(() => {
    gsap.matchMedia().add(MM.motion, () => {
      const els = gsap.utils.toArray('[data-rr-up]');
      gsap.set(els, { opacity: 0, y: 32 });
      ScrollTrigger.batch(els, {
        start: 'top 88%',
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: T.story, ease: EASE, stagger: T.stagger }),
      });
    });
    ScrollTrigger.refresh();
  }, {
    scope: rootRef,
    dependencies: [featuredLoading, featured.length, testimonials.length, Boolean(rating)],
    revertOnUpdate: true,
  });

  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    document.fonts?.ready.then(refresh);
    return () => window.removeEventListener('load', refresh);
  }, []);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (pickupDate) params.set('pickup', pickupDate);
    if (returnDate) params.set('return', returnDate);
    if (searchCategory) params.set('category', searchCategory);
    navigate(`/cars${params.toString() ? `?${params}` : ''}`);
  };

  return (
    <div className="rd-page rd-home rr-home" ref={rootRef}>
      <RoadHero />
      <RoadSearch
        pickupDate={pickupDate}
        returnDate={returnDate}
        category={searchCategory}
        driving={driving}
        vehicles={featured}
        rating={rating}
        onPickup={setPickupDate}
        onReturn={setReturnDate}
        onCategory={setSearchCategory}
        onDriving={setDriving}
        onSearch={handleSearch}
      />
      <HomeStatement />
      <RideGarage vehicles={featured} loading={featuredLoading} />
      <ScrollToDrive steps={STEPS} />
      <CityStack />
      <HomeNumbers rating={rating} />
      <RoadLanesReviews testimonials={testimonials} />
      <RoadFaq />
      <RoadCta />
      <HomeFooter />
    </div>
  );
};

export default Home;
