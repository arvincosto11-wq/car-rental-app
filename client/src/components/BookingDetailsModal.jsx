import useModalA11y from '../hooks/useModalA11y';
import DriverAssign from './DriverAssign';
import { GOLD, GOLD_DARK, ON_GOLD, goldInk} from '../theme';
import ModalClose from './ModalClose';
import { money } from '../utils/money';

// Everything about a booking that's reference material rather than
// something admin needs to scan or act on every time — payment/refund
// reference IDs, resolved refund/reschedule history, booking metadata.
// Pulled out of Manage Bookings' table into this dialog so the table
// itself only shows what's actionable or glanceable at a row level.
// "Mark Balance Received" lives here too, not in the row — with several
// downpayment bookings on screen at once it was the same gold button
// repeated down the whole Actions column, which read as noisier than the
// stuff we'd just moved out.
// One label-and-value line. At module scope, not inside the component:
// a component declared during a render is a brand new type on every
// render, so React throws the old one away and builds it again rather
// than updating it. Nothing here holds focus or state, so this was waste
// rather than a bug — but it is the same shape that cost Manage Clients
// and Account Settings their focus-on-typing, and it is not worth
// keeping an example of it around.
//
// The styles come in as a prop because they are built from isDark, which
// only the component knows.
const Row = ({ s, label, value, mono }) => (
  <div style={s.row}>
    <span style={s.label}>{label}</span>
    <span style={{ ...s.value, ...(mono ? s.mono : {}) }}>{value}</span>
  </div>
);

const BookingDetailsModal = ({ booking, isDark, onClose, onCollectBalance, onAssigned }) => {
  const modalRef = useModalA11y(onClose);
  if (!booking) return null;

  const s = {
    modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' },
    modalContent: { background: isDark ? '#242526' : '#fff', borderRadius: '12px', padding: '24px', maxWidth: '460px', width: '100%', maxHeight: '85vh', overflowY: 'auto' },
    headerRow: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '18px' },
    modalTitle: { fontSize: '18px', fontWeight: '700', color: isDark ? '#e4e6eb' : '#1a1a1a' },
    modalSubtitle: { fontSize: '13px', color: isDark ? '#b0b3b8' : '#6b7280', marginTop: '2px' },
    section: { marginBottom: '18px' },
    sectionTitle: { fontSize: '11px', fontWeight: '700', letterSpacing: '0.04em', textTransform: 'uppercase', color: isDark ? '#8a8d91' : '#9ca3af', marginBottom: '8px' },
    row: { display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '5px 0', fontSize: '13px', borderBottom: `1px solid ${isDark ? '#3a3b3c' : '#f3f4f6'}` },
    label: { color: isDark ? '#b0b3b8' : '#6b7280', flexShrink: 0 },
    value: { color: isDark ? '#e4e6eb' : '#1a1a1a', textAlign: 'right', wordBreak: 'break-word' },
    mono: { fontFamily: 'monospace', fontSize: '11px' },
    discount: { color: goldInk(isDark), fontWeight: '700' },
    collectBtn: {
      display: 'block', width: '100%', marginTop: '10px', padding: '8px 12px', fontSize: '13px', border: 'none', borderRadius: '8px',
      background: isDark ? GOLD_DARK : GOLD, color: ON_GOLD, cursor: 'pointer', fontWeight: '600',
    },
  };

  const remaining = booking.totalPrice - booking.amountPaid;

  return (
    <div style={s.modalOverlay} onClick={onClose}>
      <div
        style={s.modalContent}
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-details-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={s.headerRow}>
          <div>
            <h2 id="booking-details-modal-title" style={s.modalTitle}>Booking Details</h2>
            <p style={s.modalSubtitle}>{booking.user?.name || 'Unknown'} · {booking.car?.brand} {booking.car?.model}</p>
          </div>
          <ModalClose onClose={onClose} isDark={isDark} floating={false} />
        </div>

        <div style={s.section}>
          <div style={s.sectionTitle}>Payment</div>
          <Row s={s} label="Type" value={booking.paymentType === 'downpayment' ? '20% Downpayment' : 'Full payment'} />
          {/* Only shown when a promo was actually applied, so an ordinary
              booking still reads as a single clean total. Values come off
              the booking itself, never the car's current promo — this has
              to keep saying what was agreed. */}
          {booking.discountAmount > 0 && (
            <>
              <Row s={s} label="Subtotal" value={`${money(booking.subtotal)}`} />
              <Row
                s={s}
                label={booking.promoLabel || 'Promo'}
                value={<span style={s.discount}>−{money(booking.discountAmount)}</span>}
              />
            </>
          )}
          {/* Everything between the rental and the total, named. The
              total used to jump from the subtotal with nothing in
              between, and the pieces are all on the booking now because a
              receipt reprinted at next year's rates is a different
              receipt. */}
          {booking.deliveryFee > 0 && (
            <Row s={s} label="Delivery and collection" value={`${money(booking.deliveryFee)}`} />
          )}
          {booking.youngDriverFee > 0 && (
            <Row s={s} label="Young driver surcharge" value={`${money(booking.youngDriverFee)}`} />
          )}
          {/* Shown whichever way they answered, because the decline is the
              half that gets argued about after a dent. */}
          {booking.damageWaiver?.accepted === true && (
            <Row s={s} label="Damage waiver" value={`${money(booking.damageWaiver.amount)}`} />
          )}
          {booking.damageWaiver?.accepted === false && (
            <Row s={s} label="Damage waiver" value="Declined" />
          )}
          {booking.tax?.total > 0 && (
            <Row
              s={s}
              label={`Tax and surcharges (${[booking.tax.salesPercent, booking.tax.surchargePercent, booking.tax.airportPercent]
                .filter((p) => p > 0).join('% + ')}%)`}
              value={`${money(booking.tax.total)}`}
            />
          )}
          <Row s={s} label="Total price" value={`${money(booking.totalPrice)}`} />
          <Row s={s} label="Paid so far" value={`${money(booking.amountPaid)}`} />
          {remaining > 0 && <Row s={s} label="Remaining balance" value={`${money(remaining)}`} />}
          {/* How a booking came to be the length it is. Without this a
              7-day booking that began as 5 looks identical to one booked
              as 7, and the money it took does not obviously add up. */}
          {(booking.extensions || []).map((ext, i) => (
            <Row
              s={s}
              key={ext.addedAt || i}
              label={`Extended +${ext.days} day${ext.days === 1 ? '' : 's'}`}
              value={`from ${new Date(ext.previousEndDate).toLocaleDateString()} · ${money(Number(ext.amount || 0))}`}
            />
          ))}
          {booking.stripePaymentIntentId && <Row s={s} label="Payment reference" value={booking.stripePaymentIntentId} mono />}
          {remaining > 0 && booking.status !== 'cancelled' && (
            <button type="button" style={s.collectBtn} onClick={() => onCollectBalance(booking)}>
              Mark Balance Received
            </button>
          )}
        </div>

        {booking.refundStatus !== 'none' && (
          <div style={s.section}>
            <div style={s.sectionTitle}>Refund</div>
            <Row s={s} label="Status" value={booking.refundStatus} />
            <Row s={s} label="Amount" value={`${money((booking.refundAmount ?? 0))}`} />
            {booking.refundReason && <Row s={s} label="Reason" value={booking.refundReason} />}
            {booking.stripeRefundId && <Row s={s} label="Refund reference" value={booking.stripeRefundId} mono />}
          </div>
        )}

        {booking.rescheduleRequest?.status !== 'none' && (
          <div style={s.section}>
            <div style={s.sectionTitle}>Reschedule</div>
            <Row s={s} label="Status" value={booking.rescheduleRequest.status} />
            {booking.rescheduleRequest.newStartDate && (
              <Row
                s={s}
                label="Requested dates"
                value={`${new Date(booking.rescheduleRequest.newStartDate).toLocaleDateString()} to ${new Date(booking.rescheduleRequest.newEndDate).toLocaleDateString()}`}
              />
            )}
            {booking.rescheduleRequest.reason && <Row s={s} label="Reason" value={booking.rescheduleRequest.reason} />}
            {booking.rescheduleRequest.adminNotes && <Row s={s} label="Admin notes" value={booking.rescheduleRequest.adminNotes} />}
          </div>
        )}

        {/* Only while there is still a trip to drive. A finished or
            cancelled booking keeps whoever drove it, as a record. */}
        {booking.bookingType === 'with-driver' && ['pending', 'confirmed'].includes(booking.status) && (
          <DriverAssign booking={booking} isDark={isDark} onAssigned={onAssigned} />
        )}

        <div style={s.section}>
          <div style={s.sectionTitle}>Booking Info</div>
          <Row s={s} label="Booking type" value={booking.bookingType === 'self-drive' ? 'Self drive' : 'With driver'} />
          {booking.bookingType === 'with-driver' && (
            <Row
              s={s}
              label="Driver"
              value={booking.driver
                ? `${booking.driver.name}${booking.driver.phone ? ` · ${booking.driver.phone}` : ''}`
                : 'Not named'}
            />
          )}
          <Row s={s} label="Booking ID" value={booking._id} mono />
          <Row s={s} label="Requested on" value={new Date(booking.createdAt).toLocaleString()} />
        </div>
      </div>
    </div>
  );
};

export default BookingDetailsModal;
