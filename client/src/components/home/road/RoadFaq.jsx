import { useState } from 'react';
import { BRAND } from '../../../brand';
import { MIN_SELF_DRIVE_AGE, MIN_ACCOUNT_AGE } from '../../../utils/renterAge';
import {
  FULL_REFUND_NOTICE_HOURS,
  HALF_REFUND_NOTICE_HOURS,
  MISTAKE_WINDOW_HOURS,
  MISTAKE_MIN_NOTICE_HOURS,
} from '../../../utils/refundPolicy';
import DdIcon from '../ddIcons';

// "Questions before you book": an accordion, one answer open at a time.
// Each question is a button with aria-expanded, and its answer is hidden
// from everybody — screen readers included — while it is closed.
//
// The answer appears by fading and settling (opacity and transform only);
// the space it takes opens at once rather than being animated, because
// animating a height is layout work on every frame.
//
// NO RULE IS TYPED OUT HERE. The ages are utils/renterAge.js, the hours and
// the phone brand.js, and the cancellation answer is written from the four
// constants in utils/refundPolicy.js — the ones the refund button reads —
// in the design's wording. With today's constants it reads:
//
//   "Cancel 72 hours or more before pick-up for a full refund, or 24 to 72
//   hours before for half. If you booked by mistake, cancel within an hour
//   of booking, more than 2 hours before pick-up, for a full refund."
//
// "more than", where the design said "at least": refundOutcome() gives the
// mistake refund only with MORE than MISTAKE_MIN_NOTICE_HOURS to go, so at
// exactly two hours "at least" would promise a refund the button refuses.
const hours = (n) => (n === 1 ? 'an hour' : `${n} hours`);

const cancelAnswer = () => `Cancel ${FULL_REFUND_NOTICE_HOURS} hours or more before pick-up for a full refund, `
  + `or ${HALF_REFUND_NOTICE_HOURS} to ${FULL_REFUND_NOTICE_HOURS} hours before for half. `
  + `If you booked by mistake, cancel within ${hours(MISTAKE_WINDOW_HOURS)} of booking, `
  + `more than ${hours(MISTAKE_MIN_NOTICE_HOURS)} before pick-up, for a full refund.`;

const RoadFaq = () => {
  const [open, setOpen] = useState(null);

  const items = [
    ['Who can rent?',
      `You can drive yourself from ${MIN_SELF_DRIVE_AGE}. You can hold an account and book one of our drivers from ${MIN_ACCOUNT_AGE}.`],
    ['What do I bring to pick-up?',
      'Your ID. At pick-up we place a hold on the same card you paid with, for fuel and damage.'],
    ['When do I pay?',
      'In full, by card, when you book. The price you see is the price you pay.'],
    ['What if I need to cancel?', cancelAnswer()],
    ['When can I reach you?', (
      <>
        From {BRAND.hours}, on{' '}
        <a className="rr-ph" href={`tel:${BRAND.phone.replace(/[^\d+]/g, '')}`}>{BRAND.phone}</a>.
      </>
    )],
  ];

  return (
    <section className="rr-faq" id="faq" aria-labelledby="home-faq">
      <div className="rr-wrap rr-faqgrid">
        <div data-rr-up><h2 id="home-faq">Questions before you book</h2></div>
        <div>
          {items.map(([q, a], i) => {
            const isOpen = open === i;
            return (
              <div className="rr-qa" key={q} data-open={isOpen || undefined}>
                <h3>
                  <button type="button" id={`home-q${i}`} aria-expanded={isOpen} aria-controls={`home-a${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}>
                    {q}
                    <span className="rr-pm" aria-hidden="true"><DdIcon name="plus" /></span>
                  </button>
                </h3>
                <div className="rr-ans" id={`home-a${i}`} role="region" aria-labelledby={`home-q${i}`} hidden={!isOpen}>
                  <p>{a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default RoadFaq;
