import mongoose from 'mongoose';

// The one place configuration lives.
//
// Until now there was none, so every rule the business might want to change
// — refund tiers, late fees, booking hours, how far we deliver — was a
// constant in a file only a developer could reach. "Configurable" meant
// "we would have to ship a new version".
//
// Deliberately a single document rather than a key/value table. There is
// one business with one set of rules, and a table of loose keys would mean
// every reader guessing at types and coping with a missing row. One
// document with a schema means Mongoose validates it and the defaults below
// ARE the system's behaviour before anybody touches anything.
//
// It starts with delivery because that is what needed it first. Other
// sections get added here as each rule stops being a constant.
const settingsSchema = new mongoose.Schema({
  // Enforces the singleton: a unique index on a field with exactly one
  // allowed value means a second document cannot be created, by us or by
  // anything else.
  key: { type: String, default: 'global', unique: true, enum: ['global'] },

  // Where the vehicles actually are. Every delivery distance is measured
  // from this point, so moving the pin reprices every future quote — and
  // deliberately not past bookings, which carry the fee they were quoted.
  base: {
    label: { type: String, default: 'Phoenix, Arizona' },
    lat: { type: Number, default: 33.4484 },
    lng: { type: Number, default: -112.0740 },
  },

  delivery: {
    // Off means handover happens at base only. The booking form then stops
    // asking for a place at all rather than offering one that always costs
    // nothing.
    enabled: { type: Boolean, default: true },
    // Distance nobody is charged for, in whatever unit the deployment
    // measures in. Crossing a couple of blocks should not carry a fee.
    freeDistance: { type: Number, default: 2 },
    ratePerUnit: { type: Number, default: 3 },
    // Past this we say no, before they pay rather than after. Twenty-five
    // miles covers the Phoenix metro and stops short of Tucson, which is a
    // location of its own rather than a long drive.
    maxDistance: { type: Number, default: 25 },
    // Straight-line distance understates a real drive. See utils/delivery.js.
    roadFactor: { type: Number, default: 1.3 },
  },

  // Who this deployment belongs to, when it is not who the code says.
  //
  // EVERY FIELD DEFAULTS TO BLANK, AND BLANK MEANS "NO CHANGE". The name,
  // phone, locale and the rest are compiled into both halves — see
  // config/brand.js — because the browser needs a name before it can draw
  // a page and the server can take thirty seconds to wake up on a free
  // instance. These override them once the answer lands.
  //
  // This is what makes the system sellable without a developer: a buyer
  // types their own name, number and currency here, and every screen,
  // every email and every price follows. See utils/brandOverrides.js.
  brand: {
    name: { type: String, default: '', trim: true, maxlength: 60 },
    short: { type: String, default: '', trim: true, maxlength: 30 },
    adminTitle: { type: String, default: '', trim: true, maxlength: 60 },
    tagline: { type: String, default: '', trim: true, maxlength: 120 },
    strapline: { type: String, default: '', trim: true, maxlength: 240 },
    phone: { type: String, default: '', trim: true, maxlength: 40 },
    email: { type: String, default: '', trim: true, maxlength: 120 },
    address: { type: String, default: '', trim: true, maxlength: 160 },
    city: { type: String, default: '', trim: true, maxlength: 80 },
    state: { type: String, default: '', trim: true, maxlength: 80 },
    stateCode: { type: String, default: '', uppercase: true, trim: true, maxlength: 2 },
    hours: { type: String, default: '', trim: true, maxlength: 120 },
    logo: { type: String, default: '', trim: true, maxlength: 400 },
    // A year, or nothing. A business that does not want to claim one
    // leaves it empty rather than having a screen say "since null".
    since: { type: Number, default: null },
  },

  // Where this deployment operates, and in what units.
  //
  // The sharp end of the same idea: every date in the system is read in
  // this timezone and every price formatted in this currency. A typo here
  // moves bookings between days, which is why the route checks each value
  // against the platform rather than against a list.
  locale: {
    currency: { type: String, default: '', uppercase: true, trim: true, maxlength: 3 },
    currencySymbol: { type: String, default: '', trim: true, maxlength: 4 },
    locale: { type: String, default: '', trim: true, maxlength: 20 },
    timezone: { type: String, default: '', trim: true, maxlength: 60 },
    distanceUnit: { type: String, default: '', trim: true, maxlength: 2 },
  },

  // What the government takes on top — see utils/tax.js, where the rates
  // are also defaulted. THE DEFAULTS ARE PLACEHOLDERS: Arizona's
  // transaction privilege tax varies by city and the rental surcharge by
  // county, and nobody has looked the real ones up yet. They live here so
  // that whoever does can correct them without a developer.
  tax: {
    enabled: { type: Boolean, default: true },
    salesPercent: { type: Number, default: 5.6, min: 0 },
    surchargePercent: { type: Number, default: 3.25, min: 0 },
    // Charged only where the counter is at an airport.
    airportPercent: { type: Number, default: 0, min: 0 },
  },

  // What a driver between 21 and 24 pays on top, per day. The insurance
  // costs more for them, which is the cost this covers.
  youngDriver: {
    enabled: { type: Boolean, default: true },
    perDay: { type: Number, default: 25, min: 0 },
  },

  // What the damage waiver costs per day, if we sell one.
  //
  // Not insurance: it is us agreeing not to bill the renter for damage to
  // our own vehicle. Declining is always allowed and always recorded — see
  // utils/damageWaiver.js. Setting enabled to false stops the question
  // being asked at all.
  damageWaiver: {
    enabled: { type: Boolean, default: true },
    perDay: { type: Number, default: 15, min: 0 },
  },

  // The hold placed on a card at pickup, for fuel and damage.
  //
  // A commercial decision, so it is a setting rather than a constant. Zero
  // is a real answer — a business that would rather bill afterwards than
  // reserve a customer's money can set it there, or switch holds off.
  hold: {
    enabled: { type: Boolean, default: true },
    amount: { type: Number, default: 200, min: 0 },
  },

  // How a rental is divided between the vehicle's owner and us.
  //
  // Only the default for agreements made from now on. Each booking records
  // the percentage it was made under, so moving this number reprices future
  // bookings and deliberately not past ones — the same way the delivery pin
  // above leaves already-quoted fees alone. See utils/revenueShare.js.
  revenueShare: {
    ownerPercent: { type: Number, default: 80, min: 0, max: 100 },
  },

  // When somebody can bring a vehicle in to be inspected. Slots are worked
  // out from these rather than stored — see utils/appointments.js.
  appointments: {
    enabled: { type: Boolean, default: true },
    // Days of the week you are open for inspections, 0 = Sunday.
    days: { type: [Number], default: [1, 2, 3, 4, 5, 6] },
    startHour: { type: Number, default: 9 },
    endHour: { type: Number, default: 16 },
    // How long one inspection takes, which is also how far apart the slots
    // sit. One vehicle per slot.
    slotMinutes: { type: Number, default: 60 },
    // Nobody can book this afternoon: somebody has to be free to meet them.
    leadHours: { type: Number, default: 24 },
    horizonDays: { type: Number, default: 30 },
  },
}, { timestamps: true });

// Always returns a document, creating the defaults on first use, so no
// caller has to handle "settings don't exist yet" — which would otherwise
// be every caller, forever, for a row that is missing exactly once.
settingsSchema.statics.current = async function current() {
  const existing = await this.findOne({ key: 'global' });
  if (existing) return existing;
  return this.create({ key: 'global' });
};

export default mongoose.model('Settings', settingsSchema);
