import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/AdminLayout';
import Skeleton from '../../components/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import usePageTitle from '../../hooks/usePageTitle';
import { GOLD, GOLD_DARK, ON_GOLD, goldInk } from '../../theme';
import { useUIFeedback } from '../../context/UIFeedbackContext';
import api from '../../api';
import { BRAND } from '../../brand';
import { applyBrandOverrides } from '../../brandRuntime';
import { US_STATES } from '../../utils/usStates';

// Who this deployment belongs to.
//
// The screen that lets a business change its mind without a developer:
// a new number, a new office, different hours, a new name over the door.
// Before it, any of those meant editing two files and deploying twice.
//
// DELIBERATELY SHORT. The test for a field being here is whether somebody
// would ring up and ask for it to be changed. The tagline, the strapline,
// the logo and the locale are not on it — see utils/brandOverrides.js,
// which says why for each one.
//
// Every field is an OVERRIDE. Empty means "use what the system was built
// with", which is why each one shows that default as its placeholder
// rather than filling itself in: a form pre-filled with the defaults
// cannot tell you which values you have actually chosen.
const BrandSettings = () => {
  usePageTitle('Brand');
  const { isDark } = useTheme();
  const { toast } = useUIFeedback();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => api.get('/settings')
    .then(({ data }) => setForm({
      name: data.brand?.name || '',
      phone: data.brand?.phone || '',
      email: data.brand?.email || '',
      address: data.brand?.address || '',
      city: data.brand?.city || '',
      state: data.brand?.state || '',
      stateCode: data.brand?.stateCode || '',
      hours: data.brand?.hours || '',
    }))
    .catch(() => toast.error('Could not load the brand settings.'))
    .finally(() => setLoading(false)), [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/settings', { brand: form });
      // Applied to this browser at once, so the page the admin is standing
      // on renames itself rather than waiting for a reload. The same merge
      // every visitor's browser does on load.
      applyBrandOverrides({ brand: data.brand });
      toast.success('Saved. Every screen and every email follows this now.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const gold = isDark ? GOLD_DARK : GOLD;
  const line = isDark ? '#3a3b3c' : '#e5e7eb';
  const text = isDark ? '#e4e6eb' : '#1a1a1a';
  const text2 = isDark ? '#b0b3b8' : '#6b7280';
  const text3 = isDark ? '#8a8d91' : '#9ca3af';
  const s = {
    title: { fontSize: '22px', fontWeight: '700', marginBottom: '4px', color: text },
    subtitle: { fontSize: '13px', color: text2, marginBottom: '20px', maxWidth: '660px', lineHeight: 1.6 },
    grid: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: '20px', alignItems: 'start' },
    card: {
      background: isDark ? '#242526' : '#fff', border: `1px solid ${line}`,
      borderRadius: '12px', padding: '18px', marginBottom: '20px',
    },
    cardTitle: { fontSize: '14px', fontWeight: '700', color: text, marginBottom: '2px' },
    cardSub: { fontSize: '12px', color: text2, marginBottom: '14px', lineHeight: 1.6 },
    twoUp: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' },
    field: { marginBottom: '14px', minWidth: 0 },
    label: { display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '5px', color: isDark ? '#e4e6eb' : '#374151' },
    hint: { fontSize: '11px', color: text3, marginTop: '4px', lineHeight: 1.5 },
    input: {
      width: '100%', padding: '9px 12px', fontSize: '13px', boxSizing: 'border-box',
      border: `1px solid ${isDark ? '#3a3b3c' : '#d1d5db'}`, borderRadius: '8px', outline: 'none',
      background: isDark ? '#18191a' : '#fff', color: isDark ? '#e4e6eb' : '#111827',
    },
    gold: {
      padding: '10px 22px', borderRadius: '8px', border: 'none', cursor: saving ? 'default' : 'pointer',
      background: gold, color: ON_GOLD, fontSize: '13px', fontWeight: '700', opacity: saving ? 0.6 : 1,
    },
    preview: {
      padding: '14px 16px', borderRadius: '10px', marginBottom: '14px',
      background: isDark ? '#18191a' : '#f9fafb', border: `1px solid ${line}`,
    },
    previewLabel: { fontSize: '11px', fontWeight: '800', letterSpacing: '0.1em', textTransform: 'uppercase', color: text3, marginBottom: '8px' },
    wordmark: { fontSize: '22px', fontWeight: '800', color: text, letterSpacing: '-0.01em' },
    wordmarkAccent: { color: goldInk(isDark) },
    previewLine: { fontSize: '12.5px', color: text2, marginTop: '6px', lineHeight: 1.6 },
  };

  if (loading || !form) {
    return <AdminLayout activePage="Brand"><Skeleton height="420px" radius="12px" isDark={isDark} /></AdminLayout>;
  }

  // What a field will actually be, for the preview: what has been typed, or
  // the built-in default it falls back to.
  const live = (key) => form[key] || BRAND[key] || '';
  const field = (key, label, hint) => (
    <div style={s.field}>
      <label style={s.label} htmlFor={`brand-${key}`}>{label}</label>
      <input
        id={`brand-${key}`}
        style={s.input}
        value={form[key]}
        placeholder={BRAND[key] || ''}
        onChange={(e) => set(key, e.target.value)}
      />
      {hint && <p style={s.hint}>{hint}</p>}
    </div>
  );

  return (
    <AdminLayout activePage="Brand">
      <h1 style={s.title}>Brand</h1>
      <p style={s.subtitle}>
        The name and the contact details this system uses for itself. Everything here is optional:
        leave a field empty and it keeps what the system was built with, shown in grey behind the
        box. Clearing a field you had filled in puts the built-in value back.
      </p>

      <div className="responsive-row-2" style={s.grid}>
        <div>
          <div style={s.card}>
            <div style={s.cardTitle}>The name over the door</div>
            <p style={s.cardSub}>Used in the navigation bar, the browser tab, every email and the footer.</p>
            {field('name', 'Business name', 'The full name, as it appears on the site.')}
          </div>

          <div style={s.card}>
            <div style={s.cardTitle}>How people reach you</div>
            <p style={s.cardSub}>
              The number is also what the system quotes when something has to be sorted out by
              telephone, so it appears in refusal messages as well as the footer.
            </p>
            <div style={s.twoUp}>
              {field('phone', 'Phone')}
              {field('email', 'Support email')}
            </div>
            {field('address', 'Address', 'A city is usually enough. A street address risks landing on a real business.')}
            <div style={s.twoUp}>
              {field('city', 'City')}
              <div style={s.field}>
                <label style={s.label} htmlFor="brand-stateCode">State</label>
                <select
                  id="brand-stateCode"
                  style={s.input}
                  value={form.stateCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    set('stateCode', code);
                    // The full name follows the code, because two fields
                    // that have to agree should not both be typed.
                    const found = US_STATES.find(([c]) => c === code);
                    setForm((f) => ({ ...f, stateCode: code, state: found ? found[1] : '' }));
                  }}
                >
                  <option value="">{BRAND.stateCode || 'None'}</option>
                  {US_STATES.map(([code, label]) => (
                    <option key={code} value={code}>{code} — {label}</option>
                  ))}
                </select>
              </div>
            </div>
            {field('hours', 'Opening hours', 'What a customer can hold you to. The hours bookings are allowed in are a separate rule.')}
          </div>

          <button type="button" style={s.gold} disabled={saving} onClick={save}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>

        {/* What it will look like, from the values in the boxes rather than
            from what is saved, so the effect of a change is visible before
            it is committed to. */}
        <div style={s.card}>
          <div style={s.cardTitle}>How it will read</div>
          <p style={s.cardSub}>From what is in the boxes, before saving.</p>

          <div style={s.preview}>
            <div style={s.previewLabel}>Navigation bar</div>
            <div style={s.wordmark}>
              {/* The wordmark splits the name into a plain half and an
                  accented half, and that split is set in code because it
                  is a typographic decision rather than a value. A renamed
                  business gets its whole name in plain text, which is the
                  safe reading of any name we have not been told how to
                  split. */}
              {form.name
                ? form.name
                : <>{BRAND.wordmark.lead}<span style={s.wordmarkAccent}>{BRAND.wordmark.accent}</span></>}
            </div>
          </div>

          <div style={s.preview}>
            <div style={s.previewLabel}>Footer</div>
            <div style={s.previewLine}>{live('phone')}</div>
            <div style={s.previewLine}>{live('email')}</div>
            <div style={s.previewLine}>{live('address')}</div>
            <div style={s.previewLine}>{live('hours')}</div>
          </div>

          <div style={s.preview}>
            <div style={s.previewLabel}>An email signature</div>
            <div style={s.previewLine}>— {live('name')}</div>
          </div>

          <p style={s.hint}>
            Not on this screen, on purpose: the tagline and the home-page wording, which are written
            with the rest of the site&apos;s words; the logo, which means putting a file somewhere;
            and the currency, timezone and units, which are what this deployment is rather than
            something anybody changes their mind about. Each is a one-line edit in the code.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
};

export default BrandSettings;
