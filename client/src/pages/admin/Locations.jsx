import { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import AdminLayout from '../../components/AdminLayout';
import Skeleton from '../../components/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import usePageTitle from '../../hooks/usePageTitle';
import { GOLD, GOLD_DARK, ON_GOLD, goldInk } from '../../theme';
import { useUIFeedback } from '../../context/UIFeedbackContext';
import api from '../../api';
import { money, currencySymbol } from '../../utils/money';
import { locationProblem } from '../../utils/locations';
import { US_STATES } from '../../utils/usStates';
import { taxSettings, combinedPercent } from '../../utils/tax';

const pin = (color) => L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const ClickCatcher = ({ onPick }) => {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
};

const blank = { name: '', label: '', stateCode: '', lat: '', lng: '', tax: { override: false, salesPercent: 0, surchargePercent: 0, airportPercent: 0 } };

// The cities the business rents from, and the money rules that apply across
// all of them.
//
// Two things on one screen because they are the same question asked at two
// scales: what does a rental cost here, and what does it cost everywhere.
// The tax rates, the young-driver surcharge, the damage waiver and the card
// hold were all in the database with nothing able to edit them — the schema
// said a developer was not needed and that was not true until this page.
const Locations = () => {
  usePageTitle('Locations');
  const { isDark } = useTheme();
  const { toast } = useUIFeedback();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  // Which city is open for editing, or 'new' for one being added.
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blank);
  // The business-wide money rules, held separately because they save to a
  // different place.
  const [money_, setMoney] = useState(null);

  // Written as a promise chain rather than an awaited call so that nothing
  // in the effect body sets state synchronously — the same shape the other
  // settings screens use.
  const load = useCallback(() => Promise.all([api.get('/locations/all'), api.get('/settings')])
    .then(([cities, settings]) => {
      setLocations(cities.data);
      setMoney({
        tax: { ...settings.data.tax },
        youngDriver: { ...settings.data.youngDriver },
        damageWaiver: { ...settings.data.damageWaiver },
        hold: { ...settings.data.hold },
      });
    })
    .catch(() => toast.error('Could not load your locations.'))
    .finally(() => setLoading(false)), [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => { setEditingId('new'); setForm(blank); };
  const openEdit = (l) => {
    setEditingId(l._id);
    setForm({
      name: l.name || '',
      label: l.label || '',
      stateCode: l.stateCode || '',
      lat: l.lat ?? '',
      lng: l.lng ?? '',
      tax: {
        override: !!l.tax?.override,
        salesPercent: l.tax?.salesPercent ?? 0,
        surchargePercent: l.tax?.surchargePercent ?? 0,
        airportPercent: l.tax?.airportPercent ?? 0,
      },
    });
  };
  const close = () => { setEditingId(null); setForm(blank); };

  const saveCity = async () => {
    // Refused here in the same words the route would use, so a mistake is
    // caught before a round trip — the rule itself lives in one place.
    const problem = locationProblem(form, {
      existingNames: locations.filter((l) => l._id !== editingId).map((l) => l.name),
    });
    if (problem) return toast.error(problem);

    setWorking(true);
    try {
      if (editingId === 'new') {
        await api.post('/locations', form);
        toast.success(`${form.name} is open. Vehicles can be kept there now.`);
      } else {
        await api.put(`/locations/${editingId}`, form);
        toast.success('Saved. New bookings quote from here — existing ones keep what they were charged.');
      }
      close();
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save that location.');
    } finally {
      setWorking(false);
    }
  };

  const setRetired = async (l, retired) => {
    setWorking(true);
    try {
      await api.put(`/locations/${l._id}/retire`, { retired });
      toast.success(retired ? `${l.name} is closed.` : `${l.name} is open again.`);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not change that location.');
    } finally {
      setWorking(false);
    }
  };

  const saveMoney = async () => {
    setWorking(true);
    try {
      const res = await api.put('/settings', money_);
      setMoney({
        tax: { ...res.data.tax },
        youngDriver: { ...res.data.youngDriver },
        damageWaiver: { ...res.data.damageWaiver },
        hold: { ...res.data.hold },
      });
      toast.success('Saved. New bookings use these — existing ones keep what they were charged.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save.');
    } finally {
      setWorking(false);
    }
  };

  const gold = isDark ? GOLD_DARK : GOLD;
  const line = isDark ? '#3a3b3c' : '#e5e7eb';
  const text = isDark ? '#e4e6eb' : '#1a1a1a';
  const text2 = isDark ? '#b0b3b8' : '#6b7280';
  const text3 = isDark ? '#8a8d91' : '#9ca3af';
  const s = {
    title: { fontSize: '22px', fontWeight: '700', marginBottom: '4px', color: text },
    subtitle: { fontSize: '13px', color: text2, marginBottom: '20px', maxWidth: '640px', lineHeight: 1.6 },
    grid: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: '20px', alignItems: 'start' },
    card: {
      background: isDark ? '#242526' : '#fff', border: `1px solid ${line}`,
      borderRadius: '12px', padding: '18px', marginBottom: '20px',
    },
    cardHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', marginBottom: '2px' },
    cardTitle: { fontSize: '14px', fontWeight: '700', color: text },
    cardSub: { fontSize: '12px', color: text2, marginBottom: '14px', lineHeight: 1.6 },
    row: {
      display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap',
      padding: '12px 0', borderTop: `1px solid ${line}`,
    },
    rowLead: { flex: '1 1 220px', minWidth: 0 },
    rowName: { fontSize: '15px', fontWeight: '650', color: text },
    rowMeta: { fontSize: '12.5px', color: text3, marginTop: '2px' },
    chip: {
      display: 'inline-block', padding: '2px 7px', borderRadius: '6px', marginLeft: '8px',
      fontSize: '11px', fontWeight: '700', border: `1px solid ${line}`, color: text3,
      background: isDark ? '#18191a' : '#f8f9fa',
    },
    field: { marginBottom: '14px' },
    twoUp: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' },
    label: { display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '5px', color: isDark ? '#e4e6eb' : '#374151' },
    hint: { fontSize: '11px', color: text3, marginTop: '4px', lineHeight: 1.5 },
    input: {
      width: '100%', padding: '9px 12px', fontSize: '13px', boxSizing: 'border-box',
      border: `1px solid ${isDark ? '#3a3b3c' : '#d1d5db'}`, borderRadius: '8px', outline: 'none',
      background: isDark ? '#18191a' : '#fff', color: isDark ? '#e4e6eb' : '#111827',
    },
    map: { height: '280px', borderRadius: '10px', overflow: 'hidden', border: `1px solid ${line}`, marginBottom: '14px' },
    toggleRow: { display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: isDark ? '#e4e6eb' : '#374151', marginBottom: '14px', cursor: 'pointer' },
    gold: {
      padding: '10px 22px', borderRadius: '8px', border: 'none', cursor: working ? 'default' : 'pointer',
      background: gold, color: ON_GOLD, fontSize: '13px', fontWeight: '700', opacity: working ? 0.6 : 1,
    },
    outline: {
      padding: '8px 16px', borderRadius: '8px', cursor: working ? 'default' : 'pointer',
      background: 'transparent', border: `1px solid ${gold}`, color: goldInk(isDark),
      fontSize: '13px', fontWeight: '700', opacity: working ? 0.6 : 1,
    },
    quiet: {
      padding: '8px 16px', borderRadius: '8px', cursor: working ? 'default' : 'pointer',
      background: 'transparent', border: `1px solid ${line}`, color: text2,
      fontSize: '13px', fontWeight: '600',
    },
    note: {
      marginTop: '14px', padding: '12px 14px', borderRadius: '10px',
      background: isDark ? '#18191a' : '#f9fafb', border: `1px solid ${line}`,
      fontSize: '12px', color: text2, lineHeight: 1.7,
    },
    noteFigure: { fontWeight: '700', color: goldInk(isDark) },
  };

  if (loading || !money_) {
    return <AdminLayout activePage="Locations"><Skeleton height="420px" radius="12px" isDark={isDark} /></AdminLayout>;
  }

  const business = taxSettings(money_);
  const editing = editingId !== null;
  const pinned = form.lat !== '' && form.lng !== '';
  const center = pinned ? [Number(form.lat), Number(form.lng)] : [33.4484, -112.0740];

  return (
    <AdminLayout activePage="Locations">
      <h1 style={s.title}>Locations</h1>
      <p style={s.subtitle}>
        The cities you rent from. A vehicle lives at one of them and stays there, deliveries are
        measured from its pin, and a city can charge its own tax where the county&apos;s rates differ.
      </p>

      <div className="responsive-row-2" style={s.grid}>
        <div>
          <div style={s.card}>
            <div style={s.cardHead}>
              <span style={s.cardTitle}>Your cities</span>
              {!editing && <button type="button" style={s.outline} onClick={openNew}>Add a city</button>}
            </div>
            <p style={s.cardSub}>
              Renaming one is safe — vehicles follow the city, and every past booking keeps the name it
              went out under.
            </p>
            {locations.map((l) => (
              <div key={l._id} style={s.row}>
                <div style={s.rowLead}>
                  <div style={s.rowName}>
                    {l.name}
                    {l.retiredAt && <span style={s.chip}>Closed</span>}
                    {l.tax?.override && <span style={s.chip}>Own tax rates</span>}
                  </div>
                  <div style={s.rowMeta}>
                    {l.vehicleCount} vehicle{l.vehicleCount === 1 ? '' : 's'}
                    {' · '}
                    {l.lat === null || l.lng === null ? 'no pin yet' : `${Number(l.lat).toFixed(3)}, ${Number(l.lng).toFixed(3)}`}
                    {' · '}
                    {l.tax?.override
                      ? `${l.tax.salesPercent + l.tax.surchargePercent + l.tax.airportPercent}% tax`
                      : `${combinedPercent(money_)}% tax (business-wide)`}
                  </div>
                </div>
                <button type="button" style={s.quiet} disabled={working} onClick={() => openEdit(l)}>Edit</button>
                {l.retiredAt
                  ? <button type="button" style={s.quiet} disabled={working} onClick={() => setRetired(l, false)}>Reopen</button>
                  : <button type="button" style={s.quiet} disabled={working} onClick={() => setRetired(l, true)}>Close</button>}
              </div>
            ))}
          </div>

          {/* The business-wide money rules. Here rather than on their own
              screen because the first question anybody has when they see a
              city's tax rate is what the other rate was. */}
          <div style={s.card}>
            <div style={s.cardTitle}>What a rental costs on top, everywhere</div>
            <p style={s.cardSub}>
              The rates a city falls back to when it has none of its own, and the three charges that are
              the same wherever a vehicle goes out from.
            </p>

            <label style={s.toggleRow} htmlFor="loc-tax-enabled">
              <input
                id="loc-tax-enabled"
                type="checkbox"
                checked={money_.tax.enabled !== false}
                onChange={(e) => setMoney({ ...money_, tax: { ...money_.tax, enabled: e.target.checked } })}
              />
              <span>Charge tax on rentals</span>
            </label>

            <div style={s.twoUp}>
              <div style={s.field}>
                <label style={s.label} htmlFor="loc-sales">Sales tax <span style={{ color: text3 }}>%</span></label>
                <input id="loc-sales" style={s.input} type="number" step="0.01" min="0" max="100"
                  value={money_.tax.salesPercent}
                  onChange={(e) => setMoney({ ...money_, tax: { ...money_.tax, salesPercent: e.target.value } })} />
                <p style={s.hint}>The state&apos;s own rate.</p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="loc-surcharge">Rental surcharge <span style={{ color: text3 }}>%</span></label>
                <input id="loc-surcharge" style={s.input} type="number" step="0.01" min="0" max="100"
                  value={money_.tax.surchargePercent}
                  onChange={(e) => setMoney({ ...money_, tax: { ...money_.tax, surchargePercent: e.target.value } })} />
                <p style={s.hint}>Set by county on vehicle hire, so a city often overrides this.</p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="loc-airport">Airport fee <span style={{ color: text3 }}>%</span></label>
                <input id="loc-airport" style={s.input} type="number" step="0.01" min="0" max="100"
                  value={money_.tax.airportPercent}
                  onChange={(e) => setMoney({ ...money_, tax: { ...money_.tax, airportPercent: e.target.value } })} />
                <p style={s.hint}>Only where the counter is inside an airport. Zero otherwise.</p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="loc-young">Young driver, per day <span style={{ color: text3 }}>{currencySymbol()}</span></label>
                <input id="loc-young" style={s.input} type="number" step="0.01" min="0"
                  value={money_.youngDriver.perDay}
                  onChange={(e) => setMoney({ ...money_, youngDriver: { ...money_.youngDriver, perDay: e.target.value } })} />
                <p style={s.hint}>Charged to a self-drive renter aged 21 to 24. Zero switches it off.</p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="loc-waiver">Damage waiver, per day <span style={{ color: text3 }}>{currencySymbol()}</span></label>
                <input id="loc-waiver" style={s.input} type="number" step="0.01" min="0"
                  value={money_.damageWaiver.perDay}
                  onChange={(e) => setMoney({ ...money_, damageWaiver: { ...money_.damageWaiver, perDay: e.target.value } })} />
                <p style={s.hint}>
                  Offered on self-drive bookings, taken or declined. Zero stops it being offered at all.
                </p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="loc-hold">Card hold at pickup <span style={{ color: text3 }}>{currencySymbol()}</span></label>
                <input id="loc-hold" style={s.input} type="number" step="0.01" min="0"
                  value={money_.hold.amount}
                  onChange={(e) => setMoney({ ...money_, hold: { ...money_.hold, amount: e.target.value } })} />
                <p style={s.hint}>Reserved on the card, never collected unless something goes wrong.</p>
              </div>
            </div>

            {/* What all of this does to one real booking, before it is
                saved. A rate change read as a percentage is abstract; read
                as a figure on a three-day rental it is not. */}
            <div style={s.note}>
              A 3-day self-drive rental at {money(55)} a day, waiver taken, driver over 24:{' '}
              {money(165)} + {money((Number(money_.damageWaiver.perDay) || 0) * 3)} waiver, then{' '}
              {business.enabled ? `${combinedPercent(money_)}% tax` : 'no tax'} ={' '}
              <span style={s.noteFigure}>
                {money((165 + (Number(money_.damageWaiver.perDay) || 0) * 3)
                  * (1 + (business.enabled ? combinedPercent(money_) / 100 : 0)))}
              </span>
              , plus a {money(Number(money_.hold.amount) || 0)} hold on the card at pickup.
            </div>

            <div style={{ marginTop: '16px' }}>
              <button type="button" style={s.gold} disabled={working} onClick={saveMoney}>
                {working ? 'Saving…' : 'Save these rates'}
              </button>
            </div>
          </div>
        </div>

        {/* The editor. One city at a time, with its pin, because a map is
            the only way a coordinate is ever entered correctly. */}
        <div style={s.card}>
          <div style={s.cardTitle}>{editingId === 'new' ? 'A new city' : editing ? `Editing ${form.name || 'this city'}` : 'Edit a city'}</div>
          <p style={s.cardSub}>
            {editing
              ? 'Click the map to place the pin. Every delivery from this city is measured from it.'
              : 'Pick a city on the left to edit it, or add one.'}
          </p>

          {editing && (
            <>
              <div style={s.map}>
                <MapContainer center={center} zoom={pinned ? 11 : 6} style={{ height: '100%', width: '100%' }}>
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <ClickCatcher onPick={(lat, lng) => setForm({ ...form, lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) })} />
                  {pinned && <Marker position={center} icon={pin(gold)} />}
                </MapContainer>
              </div>

              <div style={s.field}>
                <label style={s.label} htmlFor="loc-name">City</label>
                <input id="loc-name" style={s.input} value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <p style={s.hint}>What a vehicle card says. Usually just the city.</p>
              </div>

              <div style={s.twoUp}>
                <div style={s.field}>
                  <label style={s.label} htmlFor="loc-state">State</label>
                  <select id="loc-state" style={s.input} value={form.stateCode}
                    onChange={(e) => setForm({ ...form, stateCode: e.target.value })}>
                    <option value="">None</option>
                    {US_STATES.map(([code, label]) => (
                      <option key={code} value={code}>{code} — {label}</option>
                    ))}
                  </select>
                </div>
                <div style={s.field}>
                  <label style={s.label} htmlFor="loc-label">In a sentence</label>
                  <input id="loc-label" style={s.input} value={form.label}
                    placeholder={form.stateCode ? `${form.name || 'City'}, ${form.stateCode}` : form.name}
                    onChange={(e) => setForm({ ...form, label: e.target.value })} />
                  <p style={s.hint}>Used in &quot;we deliver up to 25 miles from…&quot;.</p>
                </div>
              </div>

              <label style={s.toggleRow} htmlFor="loc-override">
                <input
                  id="loc-override"
                  type="checkbox"
                  checked={!!form.tax.override}
                  onChange={(e) => setForm({ ...form, tax: { ...form.tax, override: e.target.checked } })}
                />
                <span>This city has its own tax rates</span>
              </label>
              <p style={s.hint}>
                {form.tax.override
                  ? 'These replace the business-wide rates here — they are not added to them.'
                  : `Charging the business-wide ${combinedPercent(money_)}%.`}
              </p>

              {form.tax.override && (
                <div style={{ ...s.twoUp, marginTop: '12px' }}>
                  {[
                    ['salesPercent', 'Sales tax'],
                    ['surchargePercent', 'Rental surcharge'],
                    ['airportPercent', 'Airport fee'],
                  ].map(([key, label]) => (
                    <div key={key} style={s.field}>
                      <label style={s.label} htmlFor={`loc-own-${key}`}>{label} <span style={{ color: text3 }}>%</span></label>
                      <input id={`loc-own-${key}`} style={s.input} type="number" step="0.01" min="0" max="100"
                        value={form.tax[key]}
                        onChange={(e) => setForm({ ...form, tax: { ...form.tax, [key]: e.target.value } })} />
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                <button type="button" style={s.gold} disabled={working} onClick={saveCity}>
                  {working ? 'Saving…' : editingId === 'new' ? 'Open this city' : 'Save'}
                </button>
                <button type="button" style={s.quiet} disabled={working} onClick={close}>Cancel</button>
              </div>
            </>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};

export default Locations;
