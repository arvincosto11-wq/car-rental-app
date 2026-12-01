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
import { localeProblem } from '../../utils/brandOverrides';
import { US_STATES } from '../../utils/usStates';

// Who this deployment belongs to.
//
// The screen that makes the system sellable without a developer. Before it,
// renaming meant editing two files and deploying twice — fifteen minutes
// for somebody with the repository and impossible for somebody without it.
//
// Every field here is an OVERRIDE. Empty means "use what the system was
// built with", which is why each one shows that default as its placeholder
// rather than filling itself in: a form pre-filled with the defaults cannot
// tell you which values you have actually chosen.
const BrandSettings = () => {
  usePageTitle('Brand');
  const { isDark } = useTheme();
  const { toast } = useUIFeedback();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => api.get('/settings')
    .then(({ data }) => setForm({
      brand: {
        name: data.brand?.name || '',
        short: data.brand?.short || '',
        adminTitle: data.brand?.adminTitle || '',
        tagline: data.brand?.tagline || '',
        strapline: data.brand?.strapline || '',
        phone: data.brand?.phone || '',
        email: data.brand?.email || '',
        address: data.brand?.address || '',
        city: data.brand?.city || '',
        state: data.brand?.state || '',
        stateCode: data.brand?.stateCode || '',
        hours: data.brand?.hours || '',
        logo: data.brand?.logo || '',
        since: data.brand?.since ?? '',
      },
      locale: {
        currency: data.locale?.currency || '',
        currencySymbol: data.locale?.currencySymbol || '',
        locale: data.locale?.locale || '',
        timezone: data.locale?.timezone || '',
        distanceUnit: data.locale?.distanceUnit || '',
      },
    }))
    .catch(() => toast.error('Could not load the brand settings.'))
    .finally(() => setLoading(false)), [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const setBrand = (key, value) => setForm((f) => ({ ...f, brand: { ...f.brand, [key]: value } }));
  const setLocale = (key, value) => setForm((f) => ({ ...f, locale: { ...f.locale, [key]: value } }));

  const save = async () => {
    // Refused here in the same words the route would use, so a bad timezone
    // is caught before a round trip. The rule itself lives in one place.
    const problem = localeProblem(form.locale);
    if (problem) return toast.error(problem);

    setSaving(true);
    try {
      const { data } = await api.put('/settings', form);
      // Applied to this browser immediately, so the page the admin is
      // standing on renames itself rather than waiting for a reload. The
      // same merge every visitor's browser does on load.
      applyBrandOverrides({ brand: data.brand, locale: data.locale });
      toast.success('Saved. Every screen, email and price follows this now.');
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
    field: { marginBottom: '14px' },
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
    warn: {
      padding: '12px 14px', borderRadius: '10px', marginBottom: '14px',
      background: isDark ? 'rgba(248,113,113,0.1)' : '#fef2f2',
      border: `1px solid ${isDark ? 'rgba(248,113,113,0.35)' : '#fecaca'}`,
      color: isDark ? '#fca5a5' : '#991b1b', fontSize: '12.5px', lineHeight: 1.6,
    },
  };

  if (loading || !form) {
    return <AdminLayout activePage="Brand"><Skeleton height="420px" radius="12px" isDark={isDark} /></AdminLayout>;
  }

  // What a field will actually be, for the preview: what has been typed, or
  // the built-in default it falls back to.
  const live = (key) => form.brand[key] || BRAND[key] || '';
  const field = (key, label, hint, placeholder) => (
    <div style={s.field}>
      <label style={s.label} htmlFor={`brand-${key}`}>{label}</label>
      <input
        id={`brand-${key}`}
        style={s.input}
        value={form.brand[key]}
        placeholder={placeholder ?? (BRAND[key] || '')}
        onChange={(e) => setBrand(key, e.target.value)}
      />
      {hint && <p style={s.hint}>{hint}</p>}
    </div>
  );

  return (
    <AdminLayout activePage="Brand">
      <h1 style={s.title}>Brand</h1>
      <p style={s.subtitle}>
        The name, number and locale this system uses for itself. Everything here is optional: leave a
        field empty and it keeps what the system was built with, shown in grey behind each box.
      </p>

      <div className="responsive-row-2" style={s.grid}>
        <div>
          <div style={s.card}>
            <div style={s.cardTitle}>Who you are</div>
            <p style={s.cardSub}>Used in the navigation bar, the browser tab, every email and the footer.</p>
            {field('name', 'Business name', 'The full name, as it appears on the site.')}
            <div style={s.twoUp}>
              {field('short', 'Short name', 'For tight spaces, like a phone navigation bar.')}
              {field('adminTitle', 'Admin title', 'The browser tab on admin screens.')}
            </div>
            {field('tagline', 'Tagline', 'A few words under the name on the home page.')}
            {field('strapline', 'Strapline', 'One sentence, for the home page and link previews.')}
            <div style={s.field}>
              <label style={s.label} htmlFor="brand-since">In business since</label>
              <input
                id="brand-since"
                style={s.input}
                type="number"
                min="1900"
                max={new Date().getFullYear()}
                value={form.brand.since}
                placeholder="leave empty to claim nothing"
                onChange={(e) => setBrand('since', e.target.value)}
              />
              <p style={s.hint}>
                Shown as &quot;since 2018&quot; where the site talks about itself. Leave it empty rather
                than guessing: it is a claim a customer can check.
              </p>
            </div>
          </div>

          <div style={s.card}>
            <div style={s.cardTitle}>How people reach you</div>
            <p style={s.cardSub}>
              The number is also what the shared rule files quote when something has to be sorted out by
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
                  value={form.brand.stateCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setBrand('stateCode', code);
                    const found = US_STATES.find(([c]) => c === code);
                    if (found) setBrand('state', found[1]);
                  }}
                >
                  <option value="">{BRAND.stateCode || 'None'}</option>
                  {US_STATES.map(([code, label]) => (
                    <option key={code} value={code}>{code} — {label}</option>
                  ))}
                </select>
              </div>
            </div>
            {field('hours', 'Opening hours', 'What a customer can hold you to. The booking hours themselves are a separate rule.')}
            {field('logo', 'Logo', 'A path inside the site, or a full URL.')}
          </div>

          <div style={s.card}>
            <div style={s.cardTitle}>Where you operate, and in what units</div>
            {/* The one dangerous card on the page, so it says so. */}
            <div style={s.warn}>
              These change every figure and every date in the system at once. The timezone decides which
              day a 7am pickup falls on, so a wrong one moves bookings between days. New values apply to
              what is shown from now on; nothing already recorded is rewritten.
            </div>
            <div style={s.twoUp}>
              <div style={s.field}>
                <label style={s.label} htmlFor="locale-currency">Currency</label>
                <input
                  id="locale-currency"
                  style={s.input}
                  value={form.locale.currency}
                  placeholder={BRAND.currency || 'USD'}
                  maxLength={3}
                  onChange={(e) => setLocale('currency', e.target.value.toUpperCase())}
                />
                <p style={s.hint}>A three-letter code: USD, GBP, PHP.</p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="locale-symbol">Currency symbol</label>
                <input
                  id="locale-symbol"
                  style={s.input}
                  value={form.locale.currencySymbol}
                  placeholder="$"
                  maxLength={4}
                  onChange={(e) => setLocale('currencySymbol', e.target.value)}
                />
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="locale-tag">Language</label>
                <input
                  id="locale-tag"
                  style={s.input}
                  value={form.locale.locale}
                  placeholder="en-US"
                  onChange={(e) => setLocale('locale', e.target.value)}
                />
                <p style={s.hint}>Decides how dates and numbers are written out.</p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="locale-zone">Timezone</label>
                <input
                  id="locale-zone"
                  style={s.input}
                  value={form.locale.timezone}
                  placeholder="America/Phoenix"
                  onChange={(e) => setLocale('timezone', e.target.value)}
                />
                <p style={s.hint}>An IANA name. Checked before it is saved.</p>
              </div>
              <div style={s.field}>
                <label style={s.label} htmlFor="locale-unit">Distances</label>
                <select
                  id="locale-unit"
                  style={s.input}
                  value={form.locale.distanceUnit}
                  onChange={(e) => setLocale('distanceUnit', e.target.value)}
                >
                  <option value="">Built-in ({BRAND.distanceUnit || 'mi'})</option>
                  <option value="mi">Miles</option>
                  <option value="km">Kilometres</option>
                </select>
              </div>
            </div>
          </div>

          <button type="button" style={s.gold} disabled={saving} onClick={save}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>

        {/* What it will look like, from the values in the boxes rather than
            from what is saved, so the effect of a rename is visible before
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
              {form.brand.name
                ? form.brand.name
                : <>{BRAND.wordmark.lead}<span style={s.wordmarkAccent}>{BRAND.wordmark.accent}</span></>}
            </div>
            <div style={s.previewLine}>{live('tagline')}</div>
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
            <div style={s.previewLine}>
              — {live('name')}
              {(form.brand.since || BRAND.since) ? `, since ${form.brand.since || BRAND.since}` : ''}
            </div>
          </div>

          <p style={s.hint}>
            Two things this screen cannot reach, both on purpose. The accent colour: a hundred files read
            it once when they load, so a colour arriving later would repaint half the page. And the browser
            tab before any of this loads, which is set in index.html. Both are a one-line edit in the code.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
};

export default BrandSettings;
