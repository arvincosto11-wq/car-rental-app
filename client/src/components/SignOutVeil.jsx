import { BRAND } from '../brand';

// What covers the screen while somebody signs out.
//
// NOT A LOADING SCREEN, and the difference matters. Signing out makes no
// network request — it clears React state and two localStorage keys, and
// it is finished before the click has finished travelling. There is
// nothing to wait for, so this does not pretend to wait: no spinner, no
// progress bar, no "please wait". A spinner over an instant operation
// teaches people that spinners mean nothing.
//
// What it IS for is the swap. Signing out takes somebody from a page
// built for them — their bookings, the admin desk — to the public
// homepage, and without cover that happens as a hard cut, with a flash
// of half-rendered page in between. This holds a plain ground over the
// change for about a third of a second, which is long enough to read as
// deliberate and short enough that nobody waits for it.
//
// The ground is --rd-app-bg rather than anything branded, because it has
// to sit over whichever page is being left AND whichever is arriving,
// in both themes.
const SignOutVeil = ({ leaving }) => (
  <div
    className={`signout-veil${leaving ? ' is-leaving' : ''}`}
    // aria-hidden, and deliberately: a screen reader should hear the
    // "You're signed out" toast that follows, which says what actually
    // happened, not a decorative wordmark it has to sit through first.
    aria-hidden="true"
  >
    <span className="signout-veil-mark">
      {BRAND.wordmark.lead}
      <span style={{ color: 'var(--rd-accent-text)' }}>{BRAND.wordmark.accent}</span>
    </span>
  </div>
);

export default SignOutVeil;
