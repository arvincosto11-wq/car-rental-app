import { useTheme } from '../context/ThemeContext';
import usePageTitle from '../hooks/usePageTitle';
import { BRAND } from '../brand';

const FAQS = [
  {
    q: 'How do I book a vehicle?',
    a: 'Pick a car from Vehicles, click "Book Now", and follow the 3-step wizard: choose your pickup and return dates on the calendar, pick a booking type and payment option, then confirm. Your booking starts as "pending" until an admin confirms it.',
  },
  {
    q: 'What payment methods are accepted?',
    a: 'Any major credit or debit card, taken securely online through Stripe when you book. The rental is paid in full at that point, so there is nothing to settle at the counter. At pickup we place a temporary hold on the same card for fuel and damage, which is released when the vehicle comes back.',
  },
  {
    q: 'What is the cancellation and refund policy?',
    a: 'You can request a refund on any pending or confirmed booking from My Bookings, up until the vehicle is picked up. What you get back depends on how much notice you give. Cancel 3 or more days before pickup and you get everything back; 1 to 3 days before, half; under 24 hours before, nothing. If you booked the wrong date or the wrong vehicle, cancelling within an hour of booking returns everything, as long as pickup is still more than 2 hours away. An admin needs to approve the request before it\'s finalized.',
  },
  {
    q: `Can ${BRAND.name} cancel my booking?`,
    a: 'Only for a reason set out in the Terms and Conditions. If the vehicle becomes unavailable on our side, you get everything you paid back in full. If the booking conditions are not met — missing or expired documents, an ID that isn\'t yours, or you are not in a fit state to drive — we may cancel: half of what you paid is refunded if we cancel in advance, and nothing is refunded if you are turned away on the pickup date itself, because the vehicle can no longer be rented to anyone else that day. Either way you are told the reason.',
  },
  {
    q: 'Can I change my booking dates without cancelling?',
    a: 'Yes — request a reschedule from My Bookings. It has to keep the same trip length (e.g. a 3-day booking moves to a different 3-day window) and needs admin approval, but there\'s no penalty fee like a cancellation has.',
  },
  {
    q: 'Do I need a driver\'s license?',
    a: 'Only for self-drive bookings. You can add your license number and expiry either from your Profile ahead of time, or right on the booking form when you self-drive-book — as long as it hasn\'t expired. Bring the licence itself to the pickup; we check it against what you entered.',
  },
  {
    q: 'What do I need to bring at pickup?',
    a: 'Two forms of ID and the card you paid with, plus your driver\'s license if you booked self-drive. The names have to match the name on the booking. The rental is already paid, so there is nothing to settle at the counter — but the card has to be present, because the hold for fuel and damage is placed on it. We can\'t release the vehicle without these, and a cancellation on your pickup date is not refunded, so it is worth checking the night before.',
  },
  {
    q: 'Why can\'t I book a car for certain dates?',
    a: 'Cars show a live availability calendar on their detail page — dates already taken by a confirmed booking are marked red and can\'t be selected. Everything else is fair game.',
  },
  {
    q: 'How do I list my own vehicle for rent?',
    a: 'Click "List Your Car" to submit a consignment application with your vehicle\'s details and photos. Once approved, you\'ll get a consignor account to track bookings and earnings for it.',
  },
  {
    q: 'How do I reach support?',
    a: `Call ${BRAND.phone}, message us on Facebook (${BRAND.social.facebookName}), or visit us in ${BRAND.address}. We're available ${BRAND.hours}.`,
  },
];

const Help = () => {
  usePageTitle('Help & FAQ');
  const { isDark } = useTheme();

  const s = {
    page: { minHeight: '100vh', background: isDark ? '#18191a' : '#f9fafb' },
    container: { maxWidth: '760px', margin: '0 auto', padding: '48px 32px' },
    title: { fontSize: '28px', fontWeight: '700', color: isDark ? '#e4e6eb' : '#1a1a1a', marginBottom: '8px', textAlign: 'center' },
    subtitle: { fontSize: '14px', color: isDark ? '#b0b3b8' : '#6b7280', marginBottom: '32px', textAlign: 'center' },
    item: {
      background: isDark ? '#242526' : '#fff',
      border: `1px solid ${isDark ? '#3a3b3c' : '#e5e7eb'}`,
      borderRadius: '10px',
      padding: '14px 18px',
      marginBottom: '10px',
    },
    question: { fontSize: '14px', fontWeight: '600', color: isDark ? '#e4e6eb' : '#1a1a1a', cursor: 'pointer', listStyle: 'none' },
    answer: { fontSize: '13px', color: isDark ? '#b0b3b8' : '#4b5563', lineHeight: '1.6', marginTop: '10px' },
  };

  return (
    <div style={s.page}>
      <div style={s.container}>
        <h1 style={s.title}>Help &amp; FAQ</h1>
        <p style={s.subtitle}>Answers to the most common questions about booking, payments, and policies.</p>

        {FAQS.map((item, i) => (
          <details key={i} style={s.item}>
            <summary style={s.question}>{item.q}</summary>
            <p style={s.answer}>{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
};

export default Help;
