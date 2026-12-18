import { BRAND } from '../../brand';
import { MIN_SELF_DRIVE_AGE, MIN_ACCOUNT_AGE } from '../../utils/renterAge';
import {
  FULL_REFUND_NOTICE_HOURS,
  HALF_REFUND_NOTICE_HOURS,
  MISTAKE_WINDOW_HOURS,
  MISTAKE_MIN_NOTICE_HOURS,
} from '../../utils/refundPolicy';
import DdIcon from './ddIcons';
import { spanWords, countWord, unitWord } from './homeRules';

// The questions people ask first, as <details>, so they open and close
// with no script and a keyboard gets them for free.
//
// NO RULE IS TYPED OUT HERE. The ages come from utils/renterAge.js, the
// hours, phone and cities from brand.js, and the cancellation answer is
// written from the four constants in utils/refundPolicy.js — the same ones
// the refund button and the admin cancel path read. Change the policy and
// this sentence changes with it; type "three days" here and the two would
// drift, which has happened in this project before.
//
// Checked against refundOutcome() rather than the comments: full refund at
// FULL or more hours' notice, half from HALF up to FULL, nothing inside
// HALF, and the mistake window applies only within MISTAKE_WINDOW of
// booking AND with MORE THAN MISTAKE_MIN_NOTICE before pick-up.

const list = (items) => (items.length < 2
  ? items.join('')
  : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`);

// With today's constants this reads, word for word as the design wrote it:
// "Cancel three or more days before pick-up for a full refund, or one to
// three days before for half. Inside a day there is no refund. If you
// booked by mistake, cancel within an hour of booking for a full refund,
// as long as pick-up is more than two hours away."
const cancelAnswer = () => {
  const full = FULL_REFUND_NOTICE_HOURS;
  const half = HALF_REFUND_NOTICE_HOURS;
  // "one to three days" only works when both tiers are in the same unit;
  // if the policy ever becomes "12 hours to three days", say both in full.
  const band = unitWord(half) === unitWord(full)
    ? `${countWord(half)} to ${countWord(full)} ${unitWord(full)}`
    : `${spanWords(half)} to ${spanWords(full)}`;
  return `Cancel ${countWord(full)} or more ${unitWord(full)} before pick-up for a full refund, `
    + `or ${band} before for half. `
    + `Inside ${spanWords(half, { article: true })} there is no refund. `
    + `If you booked by mistake, cancel within ${spanWords(MISTAKE_WINDOW_HOURS, { article: true })} of booking for a full refund, `
    + `as long as pick-up is more than ${spanWords(MISTAKE_MIN_NOTICE_HOURS)} away.`;
};

const HomeFaq = () => {
  const items = [
    ['Who can rent?',
      `You can drive yourself from ${MIN_SELF_DRIVE_AGE}. You can hold an account and book with one of our drivers from ${MIN_ACCOUNT_AGE}.`],
    ['What do I bring to pick-up?',
      'Your ID. Every renter is ID-verified, and at pick-up we place a hold on the same card you paid with, for fuel and damage.'],
    ['When do I pay?',
      'In full, by card, when you book. The price you see is the price you pay.'],
    ['Can someone drive for me?',
      `Yes. Choose \u201cWith a driver\u201d in the search, from ${MIN_ACCOUNT_AGE}.`],
    ['Where do I pick up and return?',
      `In ${list(BRAND.locations)}. Pick-up and return are by arrangement in each city.`],
    ['When can I reach you?', (
      <>
        From {BRAND.hours}, on{' '}
        <a className="dd-ph" href={`tel:${BRAND.phone.replace(/[^\d+]/g, '')}`}>{BRAND.phone}</a>.
      </>
    )],
    ['What if I need to cancel?', cancelAnswer()],
  ];

  return (
    <section className="dd-sec" aria-labelledby="home-faq">
      <div className="dd-wrap">
        <div className="dd-sh" data-reveal>
          <h2 id="home-faq">Questions people ask first</h2>
        </div>
        <div className="dd-fq">
          {items.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span className="dd-pm" aria-hidden="true"><DdIcon name="plus" /></span>
              </summary>
              <div className="dd-a">{a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HomeFaq;
