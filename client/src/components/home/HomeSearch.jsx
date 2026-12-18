import { useState } from 'react';
import { MIN_SELF_DRIVE_AGE, MIN_ACCOUNT_AGE } from '../../utils/renterAge';
import DdIcon from './ddIcons';

// The search card: how they want to rent, the dates, the vehicle type.
//
// THE SAME SEARCH AS BEFORE THE REDESIGN. Same fields, same two checks,
// same words, same destination — /cars with pickup, return and category in
// the address. Two things changed, both agreed in the brief:
//
//   - The two errors are shown under the fields, on the field that is
//     wrong, which is marked invalid and given focus, instead of in a toast
//     that disappears while somebody is still reading it.
//   - Changing the vehicle type also changes the vehicle on the road above
//     (that is Home's doing, through onCategory).
//
// The design also had a Pick-up city field. It is left out on purpose: the
// search does not filter by city, and a field that changes nothing is a
// promise the results page would break.
//
// "Self-drive" and "With a driver" still filter nothing. They set the
// expectation and carry the age that applies, which is the question people
// arrive with — exactly as before.

const CATEGORIES = ['Sedan', 'SUV', 'Hatchback', 'Van', 'Truck', 'Coupe', 'Motorcycle'];

// The checks, unchanged from the old homepage, including how "today" is
// worked out. Kept identical on purpose — see the note in the report about
// toISOString() and the evening in Arizona.
const todayIso = () => new Date().toISOString().split('T')[0];

const HomeSearch = ({
  pickupDate, returnDate, category, driving,
  onPickup, onReturn, onCategory, onDriving, onSearch,
}) => {
  // { field: 'pickup' | 'return', message } or null.
  const [error, setError] = useState(null);

  const clear = () => setError(null);

  const fail = (field, message) => {
    setError({ field, message });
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

  const invalid = (field) => (error?.field === field ? true : undefined);
  const describedBy = (field) => (error?.field === field ? 'home-search-error' : undefined);

  return (
    <form className="dd-sc" id="search" noValidate aria-label="Find a vehicle" onSubmit={submit}>
      <div className={`dd-tg${driving === 'with-driver' ? ' dd-drv' : ''}`} role="group" aria-label="How you want to rent">
        <i aria-hidden="true" />
        <button type="button" aria-pressed={driving === 'self-drive'} onClick={() => onDriving('self-drive')}>
          Self-drive · {MIN_SELF_DRIVE_AGE}+
        </button>
        <button type="button" aria-pressed={driving === 'with-driver'} onClick={() => onDriving('with-driver')}>
          With a driver · {MIN_ACCOUNT_AGE}+
        </button>
      </div>

      <div className="dd-row">
        <label className="dd-f" htmlFor="home-pickup-date">
          <span>Pick-up date</span>
          <input
            id="home-pickup-date"
            type="date"
            value={pickupDate}
            min={todayIso()}
            aria-invalid={invalid('pickup')}
            aria-describedby={describedBy('pickup')}
            onChange={(e) => { clear(); onPickup(e.target.value); }}
          />
        </label>

        <label className="dd-f" htmlFor="home-return-date">
          <span>Return date</span>
          <input
            id="home-return-date"
            type="date"
            value={returnDate}
            min={pickupDate || todayIso()}
            aria-invalid={invalid('return')}
            aria-describedby={describedBy('return')}
            onChange={(e) => { clear(); onReturn(e.target.value); }}
          />
        </label>

        <label className="dd-f dd-f-wide" htmlFor="home-search-category">
          <span>Vehicle type</span>
          <select id="home-search-category" value={category} onChange={(e) => onCategory(e.target.value)}>
            <option value="">Any vehicle</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        <button className="dd-btn dd-go" type="submit">
          <DdIcon name="search" />
          Find vehicles
        </button>
      </div>

      {error && <p className="dd-err" id="home-search-error" role="alert">{error.message}</p>}
    </form>
  );
};

export default HomeSearch;
