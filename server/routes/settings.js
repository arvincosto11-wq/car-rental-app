import express from 'express';
import Settings from '../models/Settings.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { deliverySettings, DEFAULTS } from '../utils/delivery.js';
import { appointmentSettings } from '../utils/appointments.js';
import { clampPercent } from '../utils/revenueShare.js';
import { fail } from '../utils/respond.js';
import { roundMoney } from '../utils/money.js';
import { holdEnabled, holdAmountFor } from '../utils/securityHold.js';
import { applyBrandOverrides } from '../config/brand.js';
import { BRAND_FIELDS } from '../utils/brandOverrides.js';
import { USER_AGENT } from '../config/brand.js';

const router = express.Router();

// What the booking form needs to quote a delivery: where we are, and what
// we charge. Public on purpose — it is the price list, and a customer is
// about to be shown every one of these numbers anyway. Nothing else from
// the settings document is exposed here.
// The operator's own name and contact details, for anybody.
//
// Public because the browser asks for it before anybody has logged in —
// it is the name in the tab and the number in the footer. Nothing here is
// private: it is what the site says about itself on its own front page.
//
// Answers with THE OVERRIDES ONLY, not the merged result, and only the
// fields on the editable list.
//
// Two reasons, and the first is a leak. The server's own brand carries
// things the browser has no business with — the fallback sender address
// mail goes out from, for one — and answering with the merged object put
// that on a public endpoint. The browser already holds its own defaults;
// it only needs to know what has been changed.
//
// The second is that the two halves hold different fields on purpose: the
// server does not know about taglines and the browser does not know about
// sender addresses. Merging on the server would answer one half's question
// with the other half's object.
router.get('/brand', async (req, res) => {
  try {
    const saved = await Settings.current();
    const only = (fields, from) => {
      const out = {};
      for (const key of fields) {
        const value = from?.[key];
        if (value !== undefined && value !== null && String(value).trim() !== '') out[key] = value;
      }
      return out;
    };
    res.json({ brand: only(BRAND_FIELDS, saved.brand) });
  } catch (err) {
    // A failure here must not stop the page loading. The browser already
    // has the compiled-in defaults and carries on with them.
    fail(res, err);
  }
});

router.get('/delivery', async (req, res) => {
  try {
    const saved = await Settings.current();
    res.json(deliverySettings(saved));
  } catch (err) {
    // A settings read must never take the booking form down with it: the
    // defaults are the system's real behaviour before anybody edits
    // anything, so serving them is correct rather than a fallback.
    console.error('Settings read failed, serving defaults:', err.message);
    res.json(deliverySettings(null));
  }
});

// The hold taken on a card at pickup: whether it happens at all, and how
// much. Public for the same reason the delivery rate is — it is money the
// customer's card has reserved on it, and finding that out at the counter
// is finding out too late.
//
// It has to be asked rather than assumed because holds are a setting an
// admin can switch off. A vehicle page that simply stated "a $200 hold at
// pickup" would be right until somebody changed it, and then it would be a
// promise the system does not keep.
//
// Only these two fields. The rest of what settings holds is none of the
// browser's business.
router.get('/hold', async (req, res) => {
  try {
    const saved = await Settings.current();
    res.json({ enabled: holdEnabled(saved), amount: holdAmountFor(saved) });
  } catch (err) {
    // Same reasoning as /delivery: a settings read must never take the
    // vehicle page down. Saying nothing about the hold is the safe
    // failure — a page that stays quiet is merely incomplete, where one
    // that guesses an amount is wrong.
    console.error('Hold settings read failed:', err.message);
    res.json({ enabled: false, amount: 0 });
  }
});

router.get('/appointments', async (req, res) => {
  try {
    res.json(appointmentSettings(await Settings.current()));
  } catch (err) {
    console.error('Settings read failed, serving defaults:', err.message);
    res.json(appointmentSettings(null));
  }
});

router.get('/', protect, adminOnly, async (req, res) => {
  try {
    res.json(await Settings.current());
  } catch (err) {
    fail(res, err);
  }
});

const asNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

// Saved field by field rather than by spreading the body, so a request
// cannot introduce keys the schema never meant to hold, and so each number
// lands inside the range that keeps a quote sane. The same clamps live in
// utils/delivery.js for reading; doing it here too means a bad value is
// never stored in the first place.
router.put('/', protect, adminOnly, async (req, res) => {
  try {
    const current = await Settings.current();
    const { base, delivery } = req.body || {};

    if (base) {
      const lat = asNumber(base.lat, current.base.lat);
      const lng = asNumber(base.lng, current.base.lng);
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return res.status(400).json({ message: 'That pin is not a place on earth. Please pick it again on the map.' });
      }
      current.base.label = String(base.label ?? current.base.label).trim().slice(0, 120);
      current.base.lat = lat;
      current.base.lng = lng;
    }

    // The owner's side of a rental, for agreements made from here on.
    // Past bookings carry their own and are not touched — see
    // utils/revenueShare.js and the ownerShare field on Booking.
    const { revenueShare } = req.body || {};
    if (revenueShare && revenueShare.ownerPercent !== undefined) {
      const asked = Number(revenueShare.ownerPercent);
      if (!Number.isFinite(asked) || asked < 0 || asked > 100) {
        return res.status(400).json({ message: "The host's share has to be between 0 and 100 per cent." });
      }
      current.revenueShare.ownerPercent = clampPercent(asked);
    }

    const { appointments } = req.body || {};
    if (appointments) {
      const a = current.appointments;
      if (appointments.enabled !== undefined) a.enabled = !!appointments.enabled;
      if (Array.isArray(appointments.days)) {
        const days = [...new Set(appointments.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
        if (!days.length) {
          return res.status(400).json({ message: 'Pick at least one day you are open for inspections.' });
        }
        a.days = days;
      }
      a.startHour = Math.min(23, Math.max(0, asNumber(appointments.startHour, a.startHour)));
      a.endHour = Math.min(24, asNumber(appointments.endHour, a.endHour));
      if (a.endHour <= a.startHour) {
        return res.status(400).json({ message: 'The closing hour has to be after the opening one.' });
      }
      a.slotMinutes = Math.min(240, Math.max(15, asNumber(appointments.slotMinutes, a.slotMinutes)));
      a.leadHours = Math.max(0, asNumber(appointments.leadHours, a.leadHours));
      a.horizonDays = Math.min(180, Math.max(1, asNumber(appointments.horizonDays, a.horizonDays)));
    }

    // Who this deployment belongs to.
    //
    // Field by field off the editable list, like everything else here, so
    // a request cannot introduce keys the schema never meant to hold. A
    // blank value is a real answer: it clears the override and puts the
    // built-in value back.
    const { brand } = req.body || {};
    if (brand) {
      for (const key of BRAND_FIELDS) {
        if (brand[key] === undefined) continue;
        current.brand[key] = String(brand[key] ?? '').trim();
      }
    }

    // The money rules that arrived with the US migration: the tax rates,
    // the young-driver surcharge, the damage waiver and the card hold.
    //
    // Their comments in the model say somebody can correct them without a
    // developer, and until this block existed that was not true — the
    // schema held them, nothing accepted them, and Arizona's real rates
    // could not have been entered at all.
    const { tax, youngDriver, damageWaiver, hold } = req.body || {};

    if (tax) {
      if (tax.enabled !== undefined) current.tax.enabled = !!tax.enabled;
      // Capped at 100 per cent each, which is not a tax rate anybody will
      // ever enter — it is there so a typo cannot produce a receipt where
      // the tax dwarfs the rental.
      for (const key of ['salesPercent', 'surchargePercent', 'airportPercent']) {
        if (tax[key] === undefined) continue;
        const asked = asNumber(tax[key], current.tax[key]);
        if (asked < 0 || asked > 100) {
          return res.status(400).json({ message: 'A tax rate has to be between 0 and 100 per cent.' });
        }
        current.tax[key] = asked;
      }
    }

    // Both are per-day amounts, and zero is a real answer for either: an
    // operator who does not load young drivers, or does not sell a waiver,
    // sets it to nothing and stops being asked.
    for (const [key, sent] of [['youngDriver', youngDriver], ['damageWaiver', damageWaiver], ['hold', hold]]) {
      if (!sent) continue;
      if (sent.enabled !== undefined) current[key].enabled = !!sent.enabled;
      const field = key === 'hold' ? 'amount' : 'perDay';
      if (sent[field] !== undefined) {
        const asked = asNumber(sent[field], current[key][field]);
        if (asked < 0) {
          return res.status(400).json({ message: 'That amount cannot be less than nothing.' });
        }
        current[key][field] = roundMoney(asked);
      }
    }

    if (delivery) {
      if (delivery.enabled !== undefined) current.delivery.enabled = !!delivery.enabled;
      current.delivery.freeDistance = Math.max(0, asNumber(delivery.freeDistance, current.delivery.freeDistance));
      current.delivery.ratePerUnit = Math.max(0, asNumber(delivery.ratePerUnit, current.delivery.ratePerUnit));
      current.delivery.maxDistance = Math.max(0, asNumber(delivery.maxDistance, current.delivery.maxDistance));
      // Under 1 would say the road is shorter than the straight line, which
      // would have us quoting less than every drive actually costs.
      current.delivery.roadFactor = Math.max(1, asNumber(delivery.roadFactor, current.delivery.roadFactor));
      if (current.delivery.freeDistance > current.delivery.maxDistance) {
        return res.status(400).json({ message: 'The free distance cannot be further than the furthest you deliver.' });
      }
    }

    await current.save();
    // The server's own idea of who it is, brought up to date in the same
    // breath. Without this, an email sent a minute after a rename would
    // still sign off with the old one until the next deploy.
    applyBrandOverrides(current);
    res.json(current);
  } catch (err) {
    fail(res, err);
  }
});

// What the form falls back to when admin clears a field, and what the
// "reset" button restores.
router.get('/defaults', protect, adminOnly, (req, res) => res.json(DEFAULTS));

// --- Looking a place up by name ------------------------------------------
//
// Lives here because it exists only to fill in the delivery pin, and the
// booking form already talks to this router for the rates.
//
// Nominatim is OpenStreetMap's own search. It needs no key and costs
// nothing, which is the whole reason it is usable in a project with no
// budget — but it is a volunteer service with a fair-use policy, not a
// contract. Three things follow from that, and all three are why this is
// proxied rather than called from the browser:
//
//   It asks to be told who is calling. A browser cannot set its own
//   User-Agent; our server can.
//   It asks for no more than one request a second. A debounced input on
//   one machine respects that; several people typing at once would not.
//   Repeats should not be asked twice. The cache below means a popular
//   search costs one call, ever.
//
// If this is slow or down, the map still works and bookings still happen.
// Search is a convenience laid on top, never the thing standing between a
// customer and a booking.

// NOT REACHED FROM THE SITE ANY MORE, and worth saying so plainly: this
// code is correct and still answers nothing. OpenStreetMap refuses
// Nominatim requests from Render's address, as it refuses most shared
// cloud addresses, so every search here returned empty while the same
// request answered in under a second from a laptop. The browser does the
// lookup itself now — see client/src/utils/geocode.js.
//
// Kept rather than deleted because the problem is the address we call
// from, not this: on a host OSM does serve, it would work as written, and
// it is the version with our own rate limiting and cache.
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
// Who to blame, as their policy asks.
const MIN_GAP_MS = 1100;
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX = 300;
const LOOKUP_TIMEOUT_MS = 6000;
// Bicol, as left,top,right,bottom. Results inside it are preferred, not
// required — somebody searching for a Manila address should still find it
// and then be told it is too far, rather than find nothing and wonder why.
const BICOL_VIEWBOX = '122.3,14.2,124.3,11.9';

const cache = new Map();

// Serialises every outgoing lookup and keeps a gap between them, so no
// amount of typing can exceed what the service asks for. A failure must
// not poison the chain for everybody behind it.
let queue = Promise.resolve();
let lastCall = 0;
const spaced = (fn) => {
  const run = queue.then(async () => {
    const wait = MIN_GAP_MS - (Date.now() - lastCall);
    if (wait > 0) await new Promise((resolve) => { setTimeout(resolve, wait); });
    lastCall = Date.now();
    return fn();
  });
  queue = run.then(() => {}, () => {});
  return run;
};

router.get('/geocode', protect, async (req, res) => {
  const q = String(req.query.q || '').trim();
  // Two letters matches half the country and wastes a lookup on something
  // nobody can choose from.
  if (q.length < 3) return res.json([]);

  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() < hit.expiresAt) return res.json(hit.value);

  try {
    const url = `${NOMINATIM}?format=jsonv2&limit=5&countrycodes=ph&viewbox=${BICOL_VIEWBOX}&q=${encodeURIComponent(q)}`;
    const results = await spaced(async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
      try {
        const upstream = await fetch(url, {
          headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' },
          signal: controller.signal,
        });
        if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
        return upstream.json();
      } finally {
        clearTimeout(timer);
      }
    });

    const places = (Array.isArray(results) ? results : [])
      .map((r) => ({
        label: String(r.display_name || '').split(',').slice(0, 3).join(',').trim(),
        full: String(r.display_name || ''),
        lat: Number(r.lat),
        lng: Number(r.lon),
      }))
      .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));

    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, { value: places, expiresAt: Date.now() + CACHE_TTL_MS });
    res.json(places);
  } catch (err) {
    // An empty list, not an error: the form shows "nothing found, tap the
    // map instead", which is true and still leaves them able to book.
    console.error('Place lookup failed:', err.message);
    res.json([]);
  }
});

export default router;
