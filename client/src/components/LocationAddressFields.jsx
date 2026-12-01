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
const LocationAddressFields = ({ styles, rowClassName = 'responsive-row-2', onChange, idPrefix = 'loc' }) => {
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  // Pre-set to where the business is. Most renters are local, and a
  // picker that opens on the right answer saves fifty scrolls.
  const [state, setState] = useState(BRAND.stateCode || '');
  const [zip, setZip] = useState('');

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

      <div style={styles.field}>
        <label style={styles.label} htmlFor={`${idPrefix}-city`}>City</label>
        <input
          id={`${idPrefix}-city`}
          style={styles.input}
          type="text"
          autoComplete="address-level2"
          placeholder={`e.g. ${BRAND.city}`}
          value={city}
          onChange={(e) => setCity(e.target.value)}
          // On blur, not on change: capitalising mid-word fights the
          // person typing, and a caret that jumps is worse than a
          // lowercase c.
          onBlur={(e) => setCity(titleCaseCity(e.target.value))}
          required
        />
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
            onChange={(e) => setZip(formatZip(e.target.value))}
            aria-invalid={zip.length > 0 && !isZip(zip)}
            required
          />
        </div>
      </div>
    </>
  );
};

export default LocationAddressFields;
