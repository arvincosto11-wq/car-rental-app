import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { GOLD, GOLD_DARK, goldInk } from '../theme';
import { legQuote, deliveryRefusal } from '../utils/delivery';
import { lookupPlaces, MIN_QUERY } from '../utils/geocode';
import { BRAND } from '../brand';
import { money } from '../utils/money';
import { formatDistance } from '../utils/distance';

// Same divIcon approach as the GPS map: Leaflet's default marker images
// don't resolve under Vite.
const dot = (color, size = 16) => L.divIcon({
  className: '',
  html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>`,
  iconSize: [size, size],
  iconAnchor: [size / 2, size / 2],
});

const ClickCatcher = ({ onPick }) => {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
};

// A searched place is usually off-screen, so the map has to follow it.
// Keyed on the coordinates rather than on every render, or dragging the map
// would snap straight back to the pin.
const Recenter = ({ point }) => {
  const map = useMapEvents({});
  const last = useRef('');
  useEffect(() => {
    if (!point) return;
    const key = `${point.lat},${point.lng}`;
    if (key === last.current) return;
    last.current = key;
    map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 13), { duration: 0.6 });
  }, [point, map]);
  return null;
};

// Choosing where a vehicle is handed over, and saying what it costs before
// anybody pays.
//
// A map rather than a typed address, because an address needs a geocoding
// service — a paid key, an outgoing call per keystroke, and a dependency
// that can be down at checkout. A pin needs none of that: the distance is
// arithmetic on two coordinates. The trade is that a pin is not an address,
// so the client also writes where they actually mean in their own words,
// which is what the driver reads anyway.
//
// The quote shown here is the client's copy of the rule. The server
// recomputes it from the coordinates at booking time and its answer is the
// one charged — see routes/bookings.js.
const PlacePicker = ({ value, onChange, settings, isDark, label, describedBy, origin = null }) => {
  const [open, setOpen] = useState(!!value);
  const [query, setQuery] = useState('');
  // Results carry the query they belong to. Comparing the two is what says
  // whether a search is still running, so nothing has to be cleared as the
  // text changes — and a slow answer to an old query can never be shown
  // against a newer one.
  const [found, setFound] = useState({ q: '', list: [] });
  // Where this handover is measured from: the vehicle's own city, or the
  // business-wide base for a vehicle that has none. The map centres on it,
  // the grey marker is it, and every distance on this screen is from it —
  // so a Tucson vehicle shows a Tucson map rather than a Phoenix one with
  // a hundred-mile line drawn across it.
  const base = origin || settings?.base;
  const quote = legQuote(value, settings, origin);
  const gold = isDark ? GOLD_DARK : GOLD;

  // Typed, not pressed: people expect a list while they type. Debounced so
  // a name is one lookup rather than one per keystroke, and the stale guard
  // stops a slow earlier search overwriting a quicker later one.
  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_QUERY) return undefined;
    let live = true;
    const timer = setTimeout(() => {
      lookupPlaces(q).then((list) => { if (live) setFound({ q, list }); });
    }, 450);
    return () => { live = false; clearTimeout(timer); };
  }, [query]);

  const chooseResult = (r) => {
    onChange({ lat: r.lat, lng: r.lng, label: r.label });
    setQuery('');
  };

  const s = {
    wrap: { marginTop: '8px' },
    searchWrap: { position: 'relative', marginTop: '10px' },
    results: {
      // Leaflet puts its own zoom buttons at z-index 1000 inside the map's
      // corner panes, and the results list sits directly over the map. At
      // anything lower the + and − punch straight through the dropdown.
      position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 1200,
      background: isDark ? '#242526' : '#fff', border: `1px solid ${isDark ? '#3a3b3c' : '#e5e7eb'}`,
      borderRadius: '8px', overflow: 'hidden', boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
    },
    result: {
      display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', cursor: 'pointer',
      border: 'none', borderBottom: `1px solid ${isDark ? '#3a3b3c' : '#f3f4f6'}`,
      background: 'transparent', color: isDark ? '#e4e6eb' : '#1a1a1a', fontSize: '12.5px',
    },
    resultSub: { display: 'block', fontSize: '11px', color: isDark ? '#8a8d91' : '#9ca3af', marginTop: '2px' },
    searchNote: { padding: '9px 12px', fontSize: '12px', color: isDark ? '#b0b3b8' : '#6b7280' },
    choices: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
    choice: (active) => ({
      flex: '1 1 160px', textAlign: 'left', padding: '10px 12px', borderRadius: '10px', cursor: 'pointer',
      border: `1px solid ${active ? gold : (isDark ? '#3a3b3c' : '#e5e7eb')}`,
      background: active ? (isDark ? 'rgba(140, 192, 122,0.12)' : 'rgba(63, 111, 58,0.08)') : (isDark ? '#242526' : '#fff'),
      color: isDark ? '#e4e6eb' : '#1a1a1a', fontSize: '13px', fontWeight: '600',
    }),
    choiceSub: { display: 'block', fontSize: '11px', fontWeight: '500', marginTop: '2px', color: isDark ? '#b0b3b8' : '#6b7280' },
    map: {
      height: '200px', marginTop: '10px', borderRadius: '10px', overflow: 'hidden',
      border: `1px solid ${isDark ? '#3a3b3c' : '#e5e7eb'}`,
    },
    hint: { fontSize: '11px', color: isDark ? '#8a8d91' : '#9ca3af', marginTop: '6px' },
    input: {
      width: '100%', marginTop: '8px', padding: '9px 12px', fontSize: '13px', boxSizing: 'border-box',
      border: `1px solid ${isDark ? '#3a3b3c' : '#d1d5db'}`, borderRadius: '8px', outline: 'none',
      background: isDark ? '#242526' : '#fff', color: isDark ? '#e4e6eb' : '#111827',
    },
    quote: {
      marginTop: '8px', padding: '9px 12px', borderRadius: '8px', fontSize: '12px',
      background: isDark ? '#18191a' : '#f9fafb', border: `1px solid ${isDark ? '#3a3b3c' : '#e5e7eb'}`,
      display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'center',
    },
    fee: { fontWeight: '700', color: goldInk(isDark), whiteSpace: 'nowrap' },
    refusal: {
      marginTop: '8px', padding: '9px 12px', borderRadius: '8px', fontSize: '12px', lineHeight: 1.5,
      background: isDark ? '#3a2f10' : '#fff7e6', border: `1px solid ${isDark ? '#5a4a1a' : '#f3d98b'}`,
      color: isDark ? '#e8c463' : '#8a6d1a',
    },
  };

  const pickBase = () => { setOpen(false); onChange(null); };

  if (!settings?.enabled) {
    return (
      <p style={s.hint} id={describedBy}>
        Handover is at {base?.label} only at the moment.
      </p>
    );
  }

  return (
    <div style={s.wrap}>
      <div style={s.choices} role="group" aria-label={label}>
        <button type="button" style={s.choice(!open)} aria-pressed={!open} onClick={pickBase}>
          Our place
          <span style={s.choiceSub}>{base?.label} · free</span>
        </button>
        <button type="button" style={s.choice(open)} aria-pressed={open} onClick={() => setOpen(true)}>
          Somewhere else
          <span style={s.choiceSub}>We bring it to you · fee by distance</span>
        </button>
      </div>

      {open && (
        <>
          <div style={s.searchWrap}>
            <input
              type="search"
              style={s.input}
              placeholder={`Search a place — e.g. ${BRAND.city}, or a hotel or airport`}
              aria-label={`${label} — search for a place`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query.trim().length >= 3 && (
              <div style={s.results}>
                {found.q !== query.trim() && <div style={s.searchNote}>Searching…</div>}
                {found.q === query.trim() && found.list.length === 0 && (
                  <div style={s.searchNote}>Nothing found. Tap the map instead.</div>
                )}
                {found.q === query.trim() && found.list.map((r) => (
                  <button
                    type="button"
                    key={`${r.lat},${r.lng}`}
                    className="list-row-btn"
                    style={s.result}
                    onClick={() => chooseResult(r)}
                  >
                    {r.label}
                    <span style={s.resultSub}>{r.full}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={s.map}>
            <MapContainer
              center={value ? [value.lat, value.lng] : [base.lat, base.lng]}
              zoom={value ? 12 : 11}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              <ClickCatcher onPick={(point) => onChange({ ...point, label: value?.label || '' })} />
              <Recenter point={value} />
              {/* The free allowance drawn as a ring, so "the first few
                  kilometres cost nothing" is something you can see rather
                  than a sentence to take on trust. */}
              {settings.freeDistance > 0 && (
                <Circle
                  center={[base.lat, base.lng]}
                  radius={(settings.freeDistance / settings.roadFactor) * 1000}
                  pathOptions={{ color: gold, weight: 1, fillColor: gold, fillOpacity: 0.07 }}
                />
              )}
              <Marker position={[base.lat, base.lng]} icon={dot('#9ca3af', 14)} />
              {value && <Marker position={[value.lat, value.lng]} icon={dot(gold, 18)} />}
            </MapContainer>
          </div>
          <p style={s.hint}>
            Search above, or tap the map where you want the vehicle. The shaded ring is free;
            past it we charge {money(settings.ratePerUnit)} per kilometre.
          </p>

          {value && (
            <>
              <input
                type="text"
                style={s.input}
                placeholder="Landmark or address in your own words"
                aria-label={`${label} — address`}
                value={value.label || ''}
                maxLength={120}
                onChange={(e) => onChange({ ...value, label: e.target.value })}
              />
              {quote.ok ? (
                <div style={s.quote} id={describedBy}>
                  <span>
                    {formatDistance(quote.distance)} from {base.label}
                    {quote.chargeable < quote.distance && ` · first ${formatDistance(settings.freeDistance)} free`}
                  </span>
                  <span style={s.fee}>{quote.fee > 0 ? `${money(quote.fee)}` : 'Free'}</span>
                </div>
              ) : (
                <div style={s.refusal} id={describedBy}>{deliveryRefusal(quote.reason, settings, origin)}</div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};

export default PlacePicker;
