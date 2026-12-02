// What is waiting on the office right now, as cards rather than events.
//
// WHY THIS IS NOT BUILT FROM NOTIFICATIONS. The design this implements
// asks for "one card per live thing, not per event", a card that
// "updates itself and disappears when it is resolved", and items that
// are "resolved or snoozed, never dismissed". None of that is a property
// of a notification: a notification is a thing that happened once and
// then stayed happened. Three reminders about one late vehicle are three
// notifications and one problem.
//
// So the cards are derived from current state, the way the admin
// dashboard already derives its own panels. That gives the self-clearing
// behaviour for free — mark the vehicle returned and the card is gone on
// the next poll, because the query that produced it no longer matches —
// and it needs no severity column, no grouping key and no resolved flag
// on forty-odd notification kinds.
//
// It also means this file holds NO RULES OF ITS OWN. Every number handed
// in was counted by the route using the same query that feeds the
// sidebar badges, and whether a vehicle is late is isOverdue's decision,
// not one restated here. A second description of the same rule is a
// second thing to keep in step, and this one decides what somebody is
// told to do today.

// Red is money or a vehicle at risk and wants doing today. Amber is a
// decision somebody is waiting on. There is no green card: something
// that needs nothing does not need a card.
export const RED = 'red';
export const AMBER = 'amber';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// A sentence naming up to two of them, then how many more.
//
// Two, not all: the card has one line to say which vehicles, and a list
// of nine names is not a sentence anybody reads. The count in the title
// already carries "how many".
export const nameSome = (names, max = 2) => {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  if (!shown.length) return '';
  if (!rest) return shown.join(' and ');
  return `${shown.join(', ')} and ${plural(rest, 'other')}`;
};

// Cards, worst first.
//
// `counts` is what the route already counted. `overdue` is the live
// bookings isOverdue agreed are late, each as { label, days }.
export function needsYouCards({ counts = {}, overdue = [] } = {}) {
  const cards = [];

  if (overdue.length) {
    const worst = Math.max(...overdue.map((o) => o.days || 0));
    cards.push({
      key: 'overdue',
      severity: RED,
      count: overdue.length,
      title: overdue.length === 1
        ? `${overdue[0].label} is not back`
        : `${plural(overdue.length, 'vehicle')} not returned`,
      // Named in the title when there is one of them, so naming it
      // again here would be the same words twice in three lines. The
      // status line below already says how late it is.
      detail: overdue.length === 1 ? '' : nameSome(overdue.map((o) => o.label)),
      // What makes it stop being a card, said plainly, because the
      // design's promise is that these clear themselves.
      status: worst > 0
        ? `Longest ${plural(worst, 'day')} late. Clears when each is marked returned.`
        : 'Clears when each is marked returned.',
      actions: [{ label: 'Open bookings', to: '/admin/manage-bookings' }],
    });
  }

  if (counts.unsentRefunds) {
    cards.push({
      key: 'refunds',
      severity: RED,
      count: counts.unsentRefunds,
      title: counts.unsentRefunds === 1
        ? 'A refund was approved but never sent'
        : `${plural(counts.unsentRefunds, 'refund')} approved but never sent`,
      detail: 'The office agreed to refund these and the money has not left.',
      status: 'Clears when each refund is issued or recorded by hand.',
      actions: [{ label: 'Open bookings', to: '/admin/manage-bookings' }],
    });
  }

  // Everything somebody is waiting on an answer for, folded into one.
  //
  // Separately these are five small badges nobody acts on. Together they
  // are "people are waiting", which is one decision to make time for.
  const waiting = (counts.pendingBookings || 0)
    + (counts.refundRequests || 0)
    + (counts.rescheduleRequests || 0)
    + (counts.pendingConsignments || 0)
    + (counts.pendingAvailability || 0)
    + (counts.pendingBlockedDates || 0);

  if (waiting) {
    const parts = [
      [counts.pendingBookings, 'booking'],
      [counts.refundRequests, 'refund request'],
      [counts.rescheduleRequests, 'date change'],
      [counts.pendingConsignments, 'host application'],
      [(counts.pendingAvailability || 0) + (counts.pendingBlockedDates || 0), 'vehicle request'],
    ].filter(([n]) => n > 0).map(([n, word]) => plural(n, word));

    cards.push({
      key: 'waiting',
      severity: AMBER,
      count: waiting,
      title: `${plural(waiting, 'request')} waiting for you`,
      detail: nameSome(parts, 3),
      status: 'Clears as each one is answered.',
      actions: [{ label: 'Open bookings', to: '/admin/manage-bookings' }],
    });
  }

  if (counts.needsDriver) {
    cards.push({
      key: 'driver',
      severity: AMBER,
      count: counts.needsDriver,
      title: `${plural(counts.needsDriver, 'trip')} with no driver named`,
      detail: 'Booked with a driver, confirmed, and nobody assigned yet.',
      status: 'Clears when a driver is assigned to each.',
      actions: [{ label: 'Open bookings', to: '/admin/manage-bookings' }],
    });
  }

  if (counts.openAppointments) {
    cards.push({
      key: 'appointments',
      severity: AMBER,
      count: counts.openAppointments,
      title: `${plural(counts.openAppointments, 'inspection')} still open`,
      detail: 'Each one needs answering, or marking once the day has come.',
      status: 'Clears when each is closed, either way.',
      actions: [{ label: 'Open appointments', to: '/admin/appointments' }],
    });
  }

  if (counts.expiringRegistrations) {
    cards.push({
      key: 'papers',
      severity: AMBER,
      count: counts.expiringRegistrations,
      title: `${plural(counts.expiringRegistrations, 'vehicle')} with papers running out`,
      detail: 'Registration or insurance expired, or due within 30 days.',
      // No "clears when" promise here: a date passes whether anybody
      // acts or not, so this one leaves on its own either way.
      status: 'A vehicle cannot go out on lapsed papers.',
      actions: [{ label: 'Open documents', to: '/admin/expiring-documents' }],
    });
  }

  return cards;
}

// What the bell shows, which is NOT a total.
//
// The old badge counted every unread notification and capped at "9+", so
// the admin's badge said 9+ permanently and the number stopped carrying
// information. This counts only cards that still need action, and takes
// its colour from the worst one: a red 2 means two things today, an
// amber 5 means five decisions and nothing on fire, and nothing at all
// means nothing is waiting.
export function badgeFor(cards = []) {
  if (!cards.length) return { count: 0, severity: null };
  return {
    count: cards.length,
    severity: cards.some((c) => c.severity === RED) ? RED : AMBER,
  };
}
