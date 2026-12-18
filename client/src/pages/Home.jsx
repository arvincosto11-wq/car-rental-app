import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import DesertDrive from '../components/home/DesertDrive';
import HomeSearch from '../components/home/HomeSearch';
import RentalGauge from '../components/home/RentalGauge';
import HomeStatement from '../components/home/HomeStatement';
import MileMarkers from '../components/home/MileMarkers';
import FeaturedVehicles from '../components/home/FeaturedVehicles';
import DesertReviews from '../components/home/DesertReviews';
import HomeFaq from '../components/home/HomeFaq';
import FinalCta from '../components/home/FinalCta';
import HomeFooter from '../components/home/HomeFooter';
import DdIcon from '../components/home/ddIcons';
import { vehicleKindFor } from '../components/home/homeRules';
import { createScrollLoop } from '../components/home/scrollLoop';
import useReveal from '../hooks/useReveal';
import useScrollMemory from '../hooks/useScrollMemory';
import usePageTitle from '../hooks/usePageTitle';
import api from '../api';
import { BRAND } from '../brand';
import { MIN_SELF_DRIVE_AGE, MIN_ACCOUNT_AGE } from '../utils/renterAge';

// The homepage: "Desert drive with the sunset ride".
//
// Built from design/landing/rentdrive-home-reference.html and the brief
// beside it. A vehicle drives a desert road; switching the theme sets the
// sun behind the mesas and brings up the moon, the stars and the
// headlights. Under it, the search beside a gauge that shows the days and
// a "from" total, then the promise, the steps on a road, the vehicles, the
// reviews, the questions and a closing band.
//
// WHAT IS REAL. Everything that states a fact reads it from where the
// system keeps it. The rating chip and the reviews come from the database
// and are absent when there is nothing to show — an empty claim is worse
// than no claim. The vehicles and the gauge's rate come from
// /cars/featured. The phone, cities and hours come from brand.js, which an
// operator edits on the Brand screen. The ages come from
// utils/renterAge.js and the cancellation wording from
// utils/refundPolicy.js, so the page cannot drift from what the booking
// form and the refund button actually do.
//
// WHAT DID NOT CHANGE. The search: same fields, same checks, same words,
// same /cars address — only its errors moved from a toast to the field
// they are about. The navbar, which is transparent and fixed over the hero
// as before. The footer.
//
// THE PALETTE. The neutrals and the green are the Desert Neighbour tokens
// (--rd-*). The picture has its own tints, --rd-scene-*, set on .rd-home
// in index.css with both themes written out — see the comment there for
// why both have to be.

// One curve for every reveal and every one-off movement on this page; the
// loops (road, wheels) are linear. The same value is in index.css.
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const HEADLINE = 'A clean, well-kept vehicle, waiting for you.';

const Home = () => {
  const [rating, setRating] = useState(null);
  const [testimonials, setTestimonials] = useState([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [featured, setFeatured] = useState([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [searchCategory, setSearchCategory] = useState('');
  // Which way they intend to rent. It does not filter anything — it sets
  // the expectation and carries the age that applies.
  const [driving, setDriving] = useState('self-drive');
  const [scroll] = useState(createScrollLoop);
  const rootRef = useRef(null);
  const navigate = useNavigate();
  const { isDark } = useTheme();
  usePageTitle();

  useEffect(() => {
    scroll.start();
    return () => scroll.stop();
  }, [scroll]);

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

  // Real quotes from finished rentals. A failure leaves the section
  // unrendered, which is the same thing that happens when there are no
  // reviews yet — and the right outcome either way.
  useEffect(() => {
    api.get('/cars/reviews/featured')
      .then(({ data }) => setTestimonials(Array.isArray(data) ? data : []))
      .catch(() => setTestimonials([]))
      .finally(() => setReviewsLoaded(true));
  }, []);

  // The vehicles on the cards, and the rates the gauge quotes "from".
  useEffect(() => {
    api.get('/cars/featured')
      .then(({ data }) => setFeatured(Array.isArray(data) ? data : []))
      .catch(() => setFeatured([]))
      .finally(() => setFeaturedLoading(false));
  }, []);

  // Two sections arrive after the first paint and change the page's
  // height, so the browser cannot put somebody back where they were on a
  // refresh until both are in. See hooks/useScrollMemory.js and PARKED.md,
  // which said this would come back if a late section did.
  useScrollMemory('home', reviewsLoaded && !featuredLoading);

  useReveal(rootRef, {
    duration: 800,
    lift: 32,
    easing: EASE,
    watch: `${featuredLoading}:${featured.length}:${testimonials.length}`,
  });

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (pickupDate) params.set('pickup', pickupDate);
    if (returnDate) params.set('return', returnDate);
    if (searchCategory) params.set('category', searchCategory);
    navigate(`/cars${params.toString() ? `?${params}` : ''}`);
  };

  const STEPS = [
    ['Pick dates and a vehicle', 'Choose your pick-up and return dates and the kind of vehicle you need. We\u2019ll show what\u2019s free.'],
    ['Book and pay by card', 'You pay in full when you book. The price you see is the price you pay.'],
    ['Pick up, with your ID', 'Every renter is ID-verified. At pickup we place a hold on the same card for fuel and damage.'],
    ['Drive, then bring it back',
      `Drive yourself from ${MIN_SELF_DRIVE_AGE}, or have one of our drivers take the wheel. `
      + `Accounts and driver bookings start at ${MIN_ACCOUNT_AGE}.`],
  ];

  const lead = `We\u2019re a small Arizona operator. Ordinary vehicles, looked after properly, ready for `
    + `pickup in ${BRAND.locations.slice(0, -1).join(', ')} or ${BRAND.locations.at(-1)}.`;

  return (
    <div className="rd-page rd-home" ref={rootRef}>
      <DesertDrive
        kind={vehicleKindFor(searchCategory)}
        isDark={isDark}
        headline={HEADLINE}
        lead={lead}
      />

      <div className="dd-wrap dd-over">
        <div className="dd-dash">
          <HomeSearch
            pickupDate={pickupDate}
            returnDate={returnDate}
            category={searchCategory}
            driving={driving}
            onPickup={setPickupDate}
            onReturn={setReturnDate}
            onCategory={setSearchCategory}
            onDriving={setDriving}
            onSearch={handleSearch}
          />
          <RentalGauge
            pickupDate={pickupDate}
            returnDate={returnDate}
            category={searchCategory}
            vehicles={featured}
          />
        </div>

        <div className="dd-trust">
          {/* Shown only when there is something to report. A site that says
              "0 reviews" has told you something it did not mean to. */}
          {rating && (
            <span>
              <DdIcon name="star" />
              {rating.average.toFixed(1)} · {rating.count} review{rating.count === 1 ? '' : 's'}
            </span>
          )}
          <span><DdIcon name="shield" />ID-verified renters</span>
          <span><DdIcon name="receipt" />No hidden fees</span>
          <span><DdIcon name="clock" />Open {BRAND.hours}</span>
        </div>
      </div>

      <HomeStatement scroll={scroll} />
      <MileMarkers steps={STEPS} scroll={scroll} />
      <FeaturedVehicles vehicles={featured} loading={featuredLoading} />
      <DesertReviews testimonials={testimonials} />
      <HomeFaq />
      <FinalCta />
      <HomeFooter />
    </div>
  );
};

export default Home;
