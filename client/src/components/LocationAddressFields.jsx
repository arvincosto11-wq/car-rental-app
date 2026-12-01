import { useState, useEffect } from 'react';
import { US_STATES } from '../utils/usStates';
import { titleCaseCity } from '../utils/inputMasks';
import { BRAND } from '../brand';
import { formatZip, isZip } from '../utils/inputMasks';

// A US address: street, city, state, ZIP.
//
// This was a four-level cascade — region, then province, then city, then
// barangay — reading 5 MB of Philippine address JSON out of client/public, because
// there are tens of thousands of barangays and no way to put them in a
// bundle. None of that survives the move. A US address is two things
// somebody types, one they pick from fifty, and five digits.
//
// It still reports a single joined string to the parent, so the forms that
// use it keep their existing `address` field and the server needs no
// change. The pieces are reported alongside it for anything that later
// wants the state on its own — a tax rate, for instance, which is phase 6.
// The dropdown value that means "not one of ours". A sentinel rather
// than '' so it can be told apart from nothing-picked-yet.
const OTHER = '__other__';

// Used when the form passing `styles` in has no hint style of its own.
// Every caller styles its own fields and not all of them have thought
// about a line of help under one.
const hintStyle = {
  margin: '6px 0 0',
  fontSize: '12px',
  color: 'var(--rd-ink-faint)',
};

// The way back to the dropdown. Deliberately a line of text rather than
// a second control: it is an escape hatch, not a field, and it should
// not look like something that has to be answered.
const backToListStyle = {
  display: 'block',
  margin: '6px 0 0',
  padding: 0,
  border: 'none',
  background: 'none',
  fontSize: '12px',
  color: 'var(--rd-accent-text)',
  textDecoration: 'underline',
  cursor: 'pointer',
};

const LocationAddressFields = ({ styles, rowClassName = 'responsive-row-2', onChange, idPrefix = 'loc' }) => {
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  // Pre-set to where the business is. Most renters are local, and a
  // picker that opens on the right answer saves fifty scrolls.
  const [state, setState] = useState(BRAND.stateCode || '');
  const [zip, setZip] = useState('');

  // Which line of the city dropdown is showing. Held apart from `city`
  // because they stop agreeing the moment somebody picks "Other city…":
  // the dropdown is on OTHER and the city is whatever they type.
  const [choice, setChoice] = useState('');
  // Whether the ZIP in the box was put there by us rather than by them.
  const [zipGuessed, setZipGuessed] = useState(false);

  const pickCity = (value) => {
    setChoice(value);
    if (value === OTHER || value === '') {
      // Their own city, so we have nothing to offer for the rest of it.
      setCity('');
      setZip('');
      setZipGuessed(false);
      return;
    }
    setCity(value);
    // One of ours, so the state is known and the ZIP has a sensible
    // starting point. Both stay editable; the ZIP says it is a guess.
    setState(BRAND.stateCode || '');
    const guess = BRAND.cityZips?.[value] || '';
    setZip(guess);
    setZipGuessed(!!guess);
  };

  useEffect(() => {
    const line = [street, city, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    onChange(line, { street, city, state, zip });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [street, city, state, zip]);

  return (
    <>
      <div style={styles.field}>
        <label style={styles.label} htmlFor={`${idPrefix}-street`}>Street address</label>
        <input
          id={`${idPrefix}-street`}
          style={styles.input}
          type="text"
          autoComplete="address-line1"
          placeholder="e.g. 1400 E Washington St"
          value={street}
          onChange={(e) => setStreet(e.target.value)}
          required
        />
      </div>

      {/* ONE FIELD, NOT TWO. Choosing "Other city…" turns this control
          into a text box in place rather than revealing a second one
          underneath — a form that grows an extra box when you touch it
          reads as a mistake, and the label above already says City.

          Because the dropdown is then gone, there has to be a way back,
          or somebody who picked Other by accident is typing free text
          forever. Two ways: clear the box and leave it, or the small
          line underneath. */}
      <div style={styles.field}>
        <label style={styles.label} htmlFor={`${idPrefix}-city`}>City</label>

        {choice === OTHER ? (
          <>
            <input
              id={`${idPrefix}-city`}
              style={styles.input}
              type="text"
              autoComplete="address-level2"
              // Safe here precisely because this input does not exist
              // until the moment it is asked for, so it can never steal
              // focus on a page load.
              autoFocus
              placeholder="Type your city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              onBlur={(e) => {
                // Empty and left alone means they did not mean it. Back
                // to the list rather than leaving them stranded.
                if (!e.target.value.trim()) { pickCity(''); return; }
                // Capitalised on blur, not on change: tidying mid-word
                // fights the person typing, and a caret that jumps is
                // worse than a lowercase c.
                setCity(titleCaseCity(e.target.value));
              }}
              required
            />
            <button
              type="button"
              style={backToListStyle}
              onClick={() => pickCity('')}
            >
              Pick from the list instead
            </button>
          </>
        ) : (
          <select
            id={`${idPrefix}-city`}
            style={styles.input}
            value={choice}
            onChange={(e) => pickCity(e.target.value)}
            required
          >
            {/* disabled AND hidden: it is a prompt, not an answer. It
                shows while nothing is chosen and never appears in the
                open list, so it cannot be picked back. */}
            <option value="" disabled hidden>Select city</option>
            {BRAND.locations.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
            <option value={OTHER}>Other city…</option>
          </select>
        )}
      </div>

      <div className={rowClassName} style={{ gap: '12px' }}>
        <div style={styles.field}>
          <label style={styles.label} htmlFor={`${idPrefix}-state`}>State</label>
          <select
            id={`${idPrefix}-state`}
            style={styles.input}
            autoComplete="address-level1"
            value={state}
            onChange={(e) => setState(e.target.value)}
            required
          >
            <option value="">Select state</option>
            {US_STATES.map(([code, name]) => (
              <option key={code} value={code}>{name}</option>
            ))}
          </select>
        </div>
        <div style={styles.field}>
          <label style={styles.label} htmlFor={`${idPrefix}-zip`}>ZIP code</label>
          <input
            id={`${idPrefix}-zip`}
            style={styles.input}
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="85034"
            value={zip}
            // Five digits, or nine written 12345-6789. Masked as it is
            // typed so the hyphen never has to be remembered.
            onChange={(e) => {
              setZip(formatZip(e.target.value));
              // Touched is theirs. The hint goes the moment they type in
              // it, whatever they type.
              setZipGuessed(false);
            }}
            aria-invalid={zip.length > 0 && !isZip(zip)}
            aria-describedby={zipGuessed ? `${idPrefix}-zip-hint` : undefined}
            required
          />
          {zipGuessed && (
            <p id={`${idPrefix}-zip-hint`} style={styles.hint || hintStyle}>
              A starting point for {city} — check it is your ZIP.
            </p>
          )}
        </div>
      </div>
    </>
  );
};

export default LocationAddressFields;
