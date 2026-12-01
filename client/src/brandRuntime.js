import { BRAND, LOCALE } from './brand';
import { mergeBrand, mergeLocale } from './utils/brandOverrides';
import { setOfficePhone } from './utils/documents';
import { setCurrency } from './utils/money';
import { setTimezone, setTimeLocale } from './utils/phTime';
import { setDistanceUnit } from './utils/distance';
import api from './api';

// The operator's own name, number and locale, arriving after the page has
// already drawn itself.
//
// Separate from brand.js on purpose. That file promises to import nothing,
// so that anything at all can read it — including the rule files shared
// verbatim with the server, which are forbidden imports of their own. This
// file does the importing, and brand.js keeps its promise.
//
// WHY THE PAGE DRAWS FIRST AND SWAPS SECOND. The browser needs a name
// before it can render anything, and the server can take thirty seconds to
// wake up on a free instance. Asking it first would mean a blank screen for
// that long. So the compiled-in name appears immediately and the
// operator's own replaces it when the answer lands — usually within a
// second, and never a blank page.
//
// The cost is honest and small: on a cold start somebody may see the
// default name for a moment. The alternative was a buyer's customers
// staring at nothing.

const listeners = new Set();

// Subscribed by BrandProvider, which re-renders the tree once the real
// name is in. Returns its own unsubscribe, which is the shape a React
// effect wants back.
export function onBrandChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Hand the shared rule files their configuration. They take it through
// setters rather than imports so they can be copied to the server
// unchanged. Called once at start-up, and again whenever the locale moves
// under them.
export function applyLocale() {
  setOfficePhone(BRAND.phone);
  setCurrency(LOCALE);
  setTimezone(LOCALE.timezone);
  setTimeLocale(LOCALE.locale);
  setDistanceUnit(LOCALE.distanceUnit);
}

// BRAND and LOCALE are mutated IN PLACE rather than replaced, because a
// hundred files imported the objects themselves — rebinding the exports
// would leave every one of them holding the old copy.
export function applyBrandOverrides(saved) {
  const brand = mergeBrand(BRAND, saved?.brand);
  const locale = mergeLocale(LOCALE, saved?.locale);

  // Nothing to do, which is the normal case: a deployment nobody has
  // renamed answers with exactly what is already compiled in. Checked so
  // the whole tree is not re-rendered for no reason on every page load.
  const changed = Object.keys(brand).some((k) => brand[k] !== BRAND[k])
    || Object.keys(locale).some((k) => locale[k] !== LOCALE[k]);
  if (!changed) return false;

  for (const key of Object.keys(brand)) BRAND[key] = brand[key];
  for (const key of Object.keys(locale)) LOCALE[key] = locale[key];
  applyLocale();
  for (const fn of listeners) fn();
  return true;
}

// Ask the server who it is. Fire and forget.
//
// A failure is not worth reporting to anybody: the page is already drawn
// with a working brand, and a toast saying "could not load the brand"
// would be the only sign anything was meant to be different. It is logged
// and nothing else.
export function loadBrand() {
  return api.get('/settings/brand')
    .then(({ data }) => applyBrandOverrides(data))
    .catch((err) => {
      console.warn('Using the built-in brand:', err.message);
      return false;
    });
}
