import express from 'express';
import Location from '../models/Location.js';
import Car from '../models/Car.js';
import Booking from '../models/Booking.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { locationProblem } from '../utils/locations.js';
import { fail } from '../utils/respond.js';

const router = express.Router();

// The cities, for anybody.
//
// Public because the vehicle list, the home page and the booking form all
// name them, and none of those needs a login. Nothing here is private: a
// city, a pin somebody could find on a map, and the tax a receipt would
// have said anyway.
router.get('/', async (req, res) => {
  try {
    res.json(await Location.list());
  } catch (err) {
    fail(res, err);
  }
});

// Every city including the closed ones, with what is still attached to
// each. Admin only, because the counts are business figures.
router.get('/all', protect, adminOnly, async (req, res) => {
  try {
    const locations = await Location.list({ includeRetired: true });
    // Counted in one query rather than one per city.
    const counts = await Car.aggregate([
      { $match: { archived: { $ne: true } } },
      { $group: { _id: '$location', total: { $sum: 1 } } },
    ]);
    const byLocation = new Map(counts.map((c) => [String(c._id), c.total]));
    res.json(locations.map((l) => ({
      ...l.toObject(),
      vehicleCount: byLocation.get(String(l._id)) || 0,
    })));
  } catch (err) {
    fail(res, err);
  }
});

// Fields are read one at a time rather than spread from the body, so a
// request cannot introduce keys the schema never meant to hold.
const readFields = (body) => {
  const fields = {
    name: String(body?.name ?? '').trim(),
    label: String(body?.label ?? '').trim(),
    stateCode: String(body?.stateCode ?? '').trim().toUpperCase(),
  };
  // A pin is optional and clearable. Empty string means "no pin", which is
  // different from a pin at zero degrees — a real place in the Gulf of
  // Guinea that nobody has ever rented a car from.
  const pin = (value) => (value === '' || value === null || value === undefined ? null : Number(value));
  fields.lat = pin(body?.lat);
  fields.lng = pin(body?.lng);
  if (body?.tax) {
    fields.tax = {
      override: !!body.tax.override,
      salesPercent: Number(body.tax.salesPercent) || 0,
      surchargePercent: Number(body.tax.surchargePercent) || 0,
      airportPercent: Number(body.tax.airportPercent) || 0,
    };
  }
  return fields;
};

// A new city.
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const existing = await Location.list({ includeRetired: true });
    const fields = readFields(req.body);
    const problem = locationProblem(fields, { existingNames: existing.map((l) => l.name) });
    if (problem) return res.status(400).json({ message: problem });

    const created = await Location.create({
      ...fields,
      // Falls back to the name plus the state, which is what the seeded
      // cities read as, so a hand-added city does not look different.
      label: fields.label || (fields.stateCode ? `${fields.name}, ${fields.stateCode}` : fields.name),
      tax: fields.tax || undefined,
      order: existing.length,
    });
    res.status(201).json(created);
  } catch (err) {
    fail(res, err);
  }
});

// Renaming a city, moving its pin, or giving it its own tax rates.
//
// Renaming is safe: a vehicle points at the id, and every booking carries
// the name it went out under. Moving the pin reprices FUTURE deliveries
// only — bookings already made carry the distance and the fee they were
// quoted, for the same reason a promo is copied onto a booking.
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const location = await Location.findById(req.params.id);
    if (!location) return res.status(404).json({ message: 'That location no longer exists.' });

    const others = (await Location.list({ includeRetired: true }))
      .filter((l) => String(l._id) !== String(location._id));
    const fields = readFields(req.body);
    const problem = locationProblem(fields, { existingNames: others.map((l) => l.name) });
    if (problem) return res.status(400).json({ message: problem });

    location.name = fields.name;
    location.label = fields.label || (fields.stateCode ? `${fields.name}, ${fields.stateCode}` : fields.name);
    location.stateCode = fields.stateCode;
    location.lat = fields.lat;
    location.lng = fields.lng;
    if (fields.tax) location.tax = fields.tax;
    await location.save();
    res.json(location);
  } catch (err) {
    fail(res, err);
  }
});

// Closing a city, or reopening it.
//
// Never a delete. A closed city keeps its vehicles and its history; it
// stops being offered to customers and stops accepting new vehicles.
//
// Refused while vehicles still live there, because the alternative is
// vehicles nobody can rent and nobody can see. Move them first, which here
// means editing each vehicle — a location is not a thing you can empty
// with one click, and pretending otherwise would archive somebody's
// vehicles behind their back.
router.put('/:id/retire', protect, adminOnly, async (req, res) => {
  try {
    const location = await Location.findById(req.params.id);
    if (!location) return res.status(404).json({ message: 'That location no longer exists.' });

    const reopening = req.body?.retired === false;
    if (reopening) {
      location.retiredAt = null;
      await location.save();
      return res.json(location);
    }

    const open = await Location.list();
    if (open.length <= 1) {
      return res.status(400).json({ message: 'This is your only open location. Add another before closing this one.' });
    }
    const vehicles = await Car.countDocuments({ location: location._id, archived: { $ne: true } });
    if (vehicles) {
      return res.status(400).json({
        message: `${vehicles} vehicle${vehicles === 1 ? '' : 's'} still live${vehicles === 1 ? 's' : ''} at ${location.name}. `
          + 'Move them to another location first, in Manage Cars.',
      });
    }
    // A trip that has not finished still has to be collected from here.
    const live = await Booking.countDocuments({
      location: location._id,
      status: { $in: ['pending', 'confirmed'] },
    });
    if (live) {
      return res.status(400).json({
        message: `${live} booking${live === 1 ? '' : 's'} at ${location.name} ${live === 1 ? 'has' : 'have'} not finished yet. `
          + 'You can close it once they are done.',
      });
    }

    location.retiredAt = new Date();
    await location.save();
    res.json(location);
  } catch (err) {
    fail(res, err);
  }
});

export default router;
