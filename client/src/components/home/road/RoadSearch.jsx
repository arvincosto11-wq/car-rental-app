import { useMemo, useRef, useState } from 'react';
import { MIN_SELF_DRIVE_AGE, MIN_ACCOUNT_AGE } from '../../../utils/renterAge';
import { money } from '../../../utils/money';
import { BRAND } from '../../../brand';
import { daysBetween, lowestRate } from '../homeRules';
import { srcSet, src, typePhotoFor, TYPE_PHOTOS } from './media';
import DdIcon from '../ddIcons';
import Chevrons from './Chevrons';
import Odometer from './Odometer';

// The search card, restyled for the "Real road" page.
//
// THE SAME SEARCH AS BEFORE. The same fields, the same two checks with the
// same words, and the same destination: /cars with pickup, return and
// category in the address (Home builds it). What changed, as the brief
// allows:
//
//   - The errors show under the fields, on the field that is wrong, which
//     is marked invalid and given focus, and the card gives a short shake.
//     They used to be toasts.
//   - The photo on the quote side follows the vehicle type. It is a stock
//     photo of the TYPE, and the tag on it names the type, not a vehicle.
//
// THE QUOTE IS THE GAUGE RULE, UNCHANGED: so many days "from" the cheapest
// daily rate among the vehicles on /cars/featured of that type — or of all
// of them for "Any vehicle". With no dates, or nothing of that type to
// quote from, it says "Pick your dates" and shows no figure to hold us to.
//
// The sample's "Dates look good" panel is not here: a valid search goes
// straight to the results, as it does today.
//
// "Self-drive" and "With a driver" filter nothing, as before. They set the
// expectation and carry the age that applies.

const CATEGORIES = ['Sedan', 'SUV', 'Hatchback', 'Van', 'Truck', 'Coupe', 'Motorcycle'];

// Unchanged from the old homepage, including how "today" is worked out —
// see the note in the report about toISOString() and an Arizona evening.
const todayIso = () => new Date().toISOString().split('T')[0];

const RoadSearch = ({
  pickupDate, returnDate, category, driving, vehicles, rating,
  onPickup, onReturn, onCategory, onDriving, onSearch,
}) => {
  const formRef = useRef(null);
  // { field: 'pickup' | 'return', message } or null.
  const [error, setError] = useState(null);

  const { days, rate } = useMemo(() => ({
    days: daysBetween(pickupDate, returnDate),
    rate: lowestRate(vehicles, category),
  }), [pickupDate, returnDate, category, vehicles]);
  const live = days > 0 && rate !== null;
  const photo = typePhotoFor(category);
  // The type photos that have been asked for so far. Only those are given a
  // source: the other three are 500 KB the first visit may never need. Kept
  // once loaded, so going back to a type is a crossfade, not a fetch.
  const [seen, setSeen] = useState(() => new Set([photo]));
  if (!seen.has(photo)) setSeen(new Set(seen).add(photo));
  // Which photo is showing: the chosen one once it has loaded, and until
  // then the one before it, so a first visit to a type fades in from the
  // last picture rather than from an empty box.
  const [loaded, setLoaded] = useState(() => new Set());
  const [showing, setShowing] = useState(photo);
  if (showing !== photo && loaded.has(photo)) setShowing(photo);
  const onLoaded = (k) => {
    setLoaded((prev) => new Set(prev).add(k));
    if (k === photo) setShowing(k);
  };

  const clear = () => setError(null);

  // A short shake, restarted if it is already running. Transform only; under
  // reduced motion the stylesheet turns it off.
  const shake = () => {
    const f = formRef.current;
    if (!f) return;
    f.classList.remove('rr-shake');
    void f.offsetWidth;
    f.classList.add('rr-shake');
  };

  const fail = (field, message) => {
    setError({ field, message });
    shake();
    document.getElementById(field === 'pickup' ? 'home-pickup-date' : 'home-return-date')?.focus();
  };

  const submit = (e) => {
    e.preventDefault();
    clear();
    const today = todayIso();
    if (pickupDate && pickupDate < today) {
      fail('pickup', 'Pick-up date cannot be in the past.');
      return;
    }
    if (pickupDate && returnDate && returnDate < pickupDate) {
      fail('return', 'Return date must be on or after the pick-up date.');
      return;
    }
    onSearch();
  };

  const bad = (field) => error?.field === field;

  return (
    <section className="rr-book rr-wrap" aria-label="Book a vehicle">
      <form className="rr-bk" id="search" ref={formRef} noValidate aria-label="Find a vehicle"
        onSubmit={submit} onAnimationEnd={(e) => e.currentTarget.classList.remove('rr-shake')}>
        <div>
          <div className={`rr-seg${driving === 'with-driver' ? ' rr-r' : ''}`} role="group" aria-label="How you want to rent">
            <span className="rr-ind" aria-hidden="true" />
            <button type="button" aria-pressed={driving === 'self-drive'} onClick={() => onDriving('self-drive')}>
              Self-drive · {MIN_SELF_DRIVE_AGE}+
            </button>
            <button type="button" aria-pressed={driving === 'with-driver'} onClick={() => onDriving('with-driver')}>
              With a driver · {MIN_ACCOUNT_AGE}+
            </button>
          </div>

          <div className="rr-fl">
            <div className={`rr-f${bad('pickup') ? ' rr-bad' : ''}`}>
              <label htmlFor="home-pickup-date">Pick-up date</label>
              <input
                id="home-pickup-date"
                type="date"
                value={pickupDate}
                min={todayIso()}
                aria-invalid={bad('pickup') || undefined}
                aria-describedby={bad('pickup') ? 'home-search-error' : undefined}
                onChange={(e) => { clear(); onPickup(e.target.value); }}
              />
            </div>
            <div className={`rr-f${bad('return') ? ' rr-bad' : ''}`}>
              <label htmlFor="home-return-date">Return date</label>
              <input
                id="home-return-date"
                type="date"
                value={returnDate}
                min={pickupDate || todayIso()}
                aria-invalid={bad('return') || undefined}
                aria-describedby={bad('return') ? 'home-search-error' : undefined}
                onChange={(e) => { clear(); onReturn(e.target.value); }}
              />
            </div>
            <div className="rr-f rr-f-wide">
              <label htmlFor="home-search-category">Vehicle type</label>
              <select id="home-search-category" value={category} onChange={(e) => onCategory(e.target.value)}>
                <option value="">Any vehicle</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {/* Always in the layout, so the card does not grow when an error
              arrives; empty until there is something to say. */}
          <p className="rr-err" id="home-search-error" role="alert">{error?.message || ''}</p>

          <ul className="rr-trust">
            {/* The rating only when there is one: "0 reviews" says something
                nobody meant to say. */}
            {rating && (
              <li><DdIcon name="star" />{rating.average.toFixed(1)} from {rating.count} review{rating.count === 1 ? '' : 's'}</li>
            )}
            <li><DdIcon name="shield" />ID-verified renters</li>
            <li><DdIcon name="receipt" />No hidden fees</li>
            <li><DdIcon name="clock" />Open {BRAND.hours}</li>
          </ul>
        </div>

        <div className="rr-quote" aria-live="polite">
          <div className="rr-qph">
            {/* One image per type, stacked; the chosen one is shown, and a
                change crossfades. A type nobody has picked yet has no source. */}
            {TYPE_PHOTOS.filter((k) => seen.has(k)).map((k) => (
              <img
                key={k}
                className={k === showing ? 'rr-on' : undefined}
                onLoad={() => onLoaded(k)}
                srcSet={srcSet(k)}
                src={src(k)}
                sizes="(max-width: 900px) 100vw, 520px"
                alt=""
                loading="lazy"
                decoding="async"
              />
            ))}
            <span className="rr-tag">{category || 'Any vehicle'} · photo shows the type</span>
          </div>
          <div className="rr-qb">
            <p className="rr-qt">
              {live ? `${days} day${days === 1 ? '' : 's'} from ${money(rate)} a day` : 'Pick your dates'}
            </p>
            {/* No dates, no amount: a big $0 under "Pick your dates" reads
                as a price. Hidden rather than removed, so the card keeps its
                height and nothing jumps when the dates go in. */}
            <p className="rr-tot" style={live ? undefined : { visibility: 'hidden' }} aria-hidden={!live || undefined}>
              {live && <span className="rr-from">from</span>}
              <Odometer value={live ? days * rate : 0} />
            </p>
            <p className="rr-sub">The booking page shows the full price before you pay.</p>
            <button className="rr-btn rr-sweep rr-press rr-go" type="submit">
              <DdIcon name="search" />
              Find vehicles<Chevrons />
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};

export default RoadSearch;
