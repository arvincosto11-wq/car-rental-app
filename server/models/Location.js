import mongoose from 'mongoose';
import { BRAND } from '../config/brand.js';

// A place the business rents vehicles from.
//
// WHY THIS IS A COLLECTION AND NOT A LIST IN CODE. The three Arizona
// cities could have been three strings in config/brand.js, and for a
// single business that would be enough. This system is built to be sold —
// see docs/US-MIGRATION.md — and a buyer operating out of Austin and
// Houston should not need a developer to say so. The names, the pins and
// the tax rates are theirs, not ours.
//
// A VEHICLE LIVES AT EXACTLY ONE OF THESE AND STAYS THERE. Moving vehicles
// between locations is deliberately out of scope: it is a logistics
// feature, not a rental one, and half of it — a car that is in Tucson on
// Tuesday and Phoenix on Thursday — would quietly break every availability
// answer in the system.
const locationSchema = new mongoose.Schema({
  // What a vehicle card says: 'Phoenix'.
  name: { type: String, required: true, trim: true, maxlength: 60 },
  // What a sentence says: 'Phoenix, AZ'. Separate because "we don't
  // deliver further than 25 miles from Phoenix" reads badly without the
  // state, and a card that says "Phoenix, Arizona" reads badly with it.
  label: { type: String, default: '', trim: true, maxlength: 120 },
  stateCode: { type: String, default: '', uppercase: true, trim: true, maxlength: 2 },

  // Where the vehicles actually sit. Every delivery from this location is
  // measured from this pin — see utils/delivery.js.
  lat: { type: Number, default: null },
  lng: { type: Number, default: null },

  // This location's own tax rates, when they differ from the business-wide
  // ones in Settings.
  //
  // Arizona is exactly why this exists: the state rate is the state's, but
  // the rental surcharge is set by county and the airport fee only applies
  // where the counter is inside an airport. One rate for the whole business
  // would be wrong in two cities out of three.
  //
  // `override` is what separates "this location charges 0%" from "this
  // location has not been given its own rates". Without it, a location
  // nobody had configured would silently charge nothing.
  tax: {
    override: { type: Boolean, default: false },
    salesPercent: { type: Number, default: 0, min: 0, max: 100 },
    surchargePercent: { type: Number, default: 0, min: 0, max: 100 },
    airportPercent: { type: Number, default: 0, min: 0, max: 100 },
  },

  // Closed, rather than deleted.
  //
  // Deleting a location would orphan every vehicle that lived there and
  // every booking ever collected from it. A retired location stops being
  // offered to customers and stops accepting new vehicles; its history
  // stays readable.
  retiredAt: { type: Date, default: null },

  // Where it sits in a list, so the city the business is actually based in
  // comes first rather than whichever city was typed first.
  order: { type: Number, default: 0 },
}, { timestamps: true });

// Case-insensitively unique, because 'phoenix' and 'Phoenix' are one city
// and two of them in a dropdown is somebody's bad afternoon.
locationSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

// The locations a fresh install starts with: whatever config/brand.js
// names, pinned where utils/delivery.js already pins the base.
//
// Creates nothing if anything is already there — an operator who renamed
// every city must not find the originals back after a deploy.
locationSchema.statics.seedIfEmpty = async function seedIfEmpty() {
  if (await this.countDocuments()) return [];
  const names = BRAND.locations?.length ? BRAND.locations : [BRAND.address || 'Main office'];
  // Only the cities this deployment ships with. A buyer's own cities are
  // pinned on the map by them, which is the only way a pin is ever right.
  const pins = {
    Phoenix: { lat: 33.4484, lng: -112.0740 },
    Tucson: { lat: 32.2226, lng: -110.9747 },
    Flagstaff: { lat: 35.1983, lng: -111.6513 },
  };
  return this.create(names.map((name, i) => ({
    name,
    label: BRAND.stateCode ? `${name}, ${BRAND.stateCode}` : name,
    stateCode: BRAND.stateCode || '',
    lat: pins[name]?.lat ?? null,
    lng: pins[name]?.lng ?? null,
    order: i,
  })));
};

// Every location, in order, seeding on the way if there are none.
locationSchema.statics.list = async function list({ includeRetired = false } = {}) {
  await this.seedIfEmpty();
  const where = includeRetired ? {} : { retiredAt: null };
  return this.find(where).sort({ order: 1, name: 1 });
};

// Where a vehicle goes when nobody said. The first open location, which on
// a fresh install is the city the business is based in.
locationSchema.statics.defaultLocation = async function defaultLocation() {
  const [first] = await this.list();
  return first || null;
};

export default mongoose.model('Location', locationSchema);
