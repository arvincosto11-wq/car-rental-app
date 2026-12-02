import { useState, useEffect, useMemo } from 'react';
import api from '../api';
import { isLive, toneOf, actionKeysFor } from '../utils/myBookings';

// The one booking a renter is in the middle of, and the one thing to do
// about it.
//
// Shared by the bell's panel and the notifications page, because they say
// the same thing in two places and the worst outcome is them disagreeing:
// a panel offering "Finish paying" over a page that says the booking is
// confirmed would make somebody doubt both.
//
// NOTHING HERE INVENTS A FLOW. The reference design asked for "Add a
// driver licence photo" with an upload button; there is no licence upload
// in this system and there deliberately never was — only the expiry date
// is held, and the licence itself is read at the counter (see
// utils/documents.js). A button for a screen that does not exist is worse
// than no button. So the action comes from actionKeysFor, which returns
// what this booking actually allows.
const ACTIONS = {
  pay: { label: 'Finish paying', to: '/my-bookings', why: 'Your card payment did not finish.' },
  offer: { label: 'Choose new dates', to: '/my-bookings', why: 'Those dates are no longer free. Pick new ones or take a refund.' },
  rate: { label: 'Rate this trip', to: '/my-bookings/rate', why: 'Tell us how it went. It takes a minute.' },
};

// One request serves both of them.
//
// The bell is mounted on every page and the notifications page mounts
// its own copy on top; without this they would each pull the renter's
// whole booking history, which for a real account is a hundred-odd
// records. Thirty seconds matches what the notification and admin
// contexts already poll at, so nothing here is staler than the rest of
// the screen.
const TTL = 30000;
let cache = { at: 0, rows: [], promise: null };

const load = () => {
  const fresh = Date.now() - cache.at < TTL;
  if (fresh && !cache.promise) return Promise.resolve(cache.rows);
  if (cache.promise) return cache.promise;

  cache.promise = api.get('/bookings/my')
    .then((res) => {
      cache.rows = Array.isArray(res.data) ? res.data : (res.data?.bookings || []);
      cache.at = Date.now();
      return cache.rows;
    })
    .catch(() => {
      // A failed read is not an empty history. Keep whatever was last
      // known rather than telling somebody their booking has gone.
      cache.at = Date.now();
      return cache.rows;
    })
    .finally(() => { cache.promise = null; });

  return cache.promise;
};

export default function useRenterFocus() {
  const [bookings, setBookings] = useState(cache.rows);
  // cache.at, not a freshness check: reading the clock during render is
  // impure, and the question here is only "have we ever had this?" — if
  // we have, show it while any refresh happens behind it. Starting at
  // false instead would flash the placeholder on every navigation back
  // to a page we already have the answer for.
  const [loaded, setLoaded] = useState(cache.at > 0);

  useEffect(() => {
    let alive = true;
    load().then((rows) => {
      if (!alive) return;
      setBookings(rows);
      setLoaded(true);
    });
    return () => { alive = false; };
  }, []);

  // Live, and the soonest of those: somebody with three trips booked
  // cares about the next one.
  const booking = useMemo(() => {
    const now = new Date();
    return bookings
      .filter((b) => isLive(b, now))
      .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0] || null;
  }, [bookings]);

  const tone = booking ? toneOf(booking) : null;

  const action = useMemo(() => {
    if (!booking) return null;
    const key = actionKeysFor(booking).find((k) => ACTIONS[k]);
    return key ? { key, ...ACTIONS[key] } : null;
  }, [booking]);

  // Only amber and red are things to do. "wait" is the office's move and
  // "ok" is nothing at all, and a card for either would be a button
  // somebody presses to find out they need not have.
  const needsYou = !!action && (tone === 'amber' || tone === 'red');

  return { booking, tone, action, needsYou, loaded };
}
