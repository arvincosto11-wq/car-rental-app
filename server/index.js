import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import carRoutes from './routes/cars.js';
import bookingRoutes from './routes/bookings.js';
import imagekitRoutes from './routes/imagekit.js';
import userRoutes from './routes/users.js';
import consignmentRoutes from './routes/consignments.js';
import notificationRoutes from './routes/notifications.js';
import paymentsRoutes, { handleStripeWebhook } from './routes/payments.js';
import adminStatsRoutes from './routes/adminStats.js';
import longRentalRoutes from './routes/longRental.js';
import driverRoutes from './routes/drivers.js';
import settingsRoutes from './routes/settings.js';
import locationRoutes from './routes/locations.js';
import appointmentRoutes from './routes/appointments.js';
import payoutRoutes from './routes/payouts.js';
import { normaliseEmail } from './middleware/email.js';
import backfillCollected from './utils/backfillCollected.js';
import { BRAND, LOCALE, CLIENT_URL } from './config/brand.js';
import { setOfficePhone } from './utils/documents.js';
import { setCurrency } from './utils/money.js';
import { setTimezone, setTimeLocale } from './utils/phTime.js';
import { setDistanceUnit } from './utils/distance.js';

dotenv.config();

// The shared rule files take their configuration through setters, so that
// they can be copied to the client unchanged. They are handed theirs here,
// once, before the first request.
setOfficePhone(BRAND.phone);
setCurrency(LOCALE);
setTimezone(LOCALE.timezone);
setTimeLocale(LOCALE.locale);
setDistanceUnit(LOCALE.distanceUnit);

const app = express();

// Render sits behind a reverse proxy — without this, express-rate-limit
// would see every request as coming from the same IP.
app.set('trust proxy', 1);

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    CLIENT_URL,
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Must come before express.json() below — Stripe signs the exact raw
// bytes of the request body, and re-serializing through JSON.parse/stringify
// would break signature verification.
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handleStripeWebhook);

app.use(express.json());

app.use('/api/auth', normaliseEmail, authRoutes);
app.use('/api/cars', carRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/imagekit', imagekitRoutes);
app.use('/api/users', userRoutes);
app.use('/api/consignments', normaliseEmail, consignmentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/admin', adminStatsRoutes);
app.use('/api/long-rental-discounts', longRentalRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/payouts', payoutRoutes);

app.get('/', (req, res) => {
  res.json({ message: '🚗 Car Rental API is running!' });
});

mongoose.connect(process.env.MONGO_URI, {
  serverSelectionTimeoutMS: 10000,
  family: 4
})
  .then(async () => {
    console.log('✅ MongoDB connected');
    // Who this deployment belongs to, before it answers anything. An
    // operator's own name and currency live in the settings document and
    // override the ones compiled in — see config/brand.js. A failure here
    // is not fatal: the compiled-in defaults are a working brand.
    try {
      const { default: Settings } = await import('./models/Settings.js');
      const { applyBrandOverrides } = await import('./config/brand.js');
      applyBrandOverrides(await Settings.current());
    } catch (err) {
      console.error('Could not read the brand from settings; using the built-in one:', err.message);
    }
    await backfillCollected();
    app.listen(process.env.PORT, () => {
      console.log(`🚀 Server running on port ${process.env.PORT}`);
    });
  })
  .catch((err) => console.error('❌ MongoDB error:', err));