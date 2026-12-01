import { suite, group, check, checkRefused } from './harness.mjs';
import {
  BRAND_FIELDS, LOCALE_FIELDS, mergeBrand, mergeLocale, localeProblem,
} from '../utils/brandOverrides.js';

export default function run() {
  suite('Brand overrides');

  // Standing in for the compiled-in brand. Deliberately not imported from
  // config/brand.js: these checks are about the merge, and importing the
  // real one would make them fail the day somebody changes the phone
  // number.
  const DEFAULTS = {
    name: 'RentDrive',
    short: 'RentDrive',
    phone: '(602) 555-0142',
    email: 'support@rentdrive.com',
    address: 'Phoenix, Arizona',
    hours: '7am to 8pm, seven days a week',
    since: null,
  };
  const LOCALE = {
    currency: 'USD', currencySymbol: '$', locale: 'en-US',
    timezone: 'America/Phoenix', distanceUnit: 'mi',
  };

  group('a blank field means no change');

  // THE WHOLE RULE. A deployment nobody has configured has a settings
  // document full of empty strings, and it must behave exactly as it did
  // before any of this existed.
  check('nothing saved changes nothing', mergeBrand(DEFAULTS, {}).name, 'RentDrive');
  check('no settings at all changes nothing', mergeBrand(DEFAULTS, undefined).name, 'RentDrive');
  check('an empty string is not a name', mergeBrand(DEFAULTS, { name: '' }).name, 'RentDrive');
  // Somebody who selects a field and taps space has not renamed anything.
  check('whitespace is not a name', mergeBrand(DEFAULTS, { name: '   ' }).name, 'RentDrive');
  check('null is not a name', mergeBrand(DEFAULTS, { name: null }).name, 'RentDrive');

  group('a real value wins');

  const renamed = mergeBrand(DEFAULTS, {
    name: 'Austin Auto Rentals', phone: '(512) 555-0100', email: 'hi@austinauto.example',
  });
  check('the name', renamed.name, 'Austin Auto Rentals');
  check('the phone', renamed.phone, '(512) 555-0100');
  check('the email', renamed.email, 'hi@austinauto.example');
  // Untouched fields keep the built-in value rather than emptying out.
  check('and what was not set is untouched', renamed.hours, '7am to 8pm, seven days a week');
  // Trimmed, because a name with a trailing space is a name somebody
  // pasted and it will show up in the middle of a sentence.
  check('values are trimmed', mergeBrand(DEFAULTS, { name: '  Austin Auto  ' }).name, 'Austin Auto');

  // Neither input is modified. The defaults have to stay readable, because
  // the admin screen shows them behind each empty box.
  const before = { ...DEFAULTS };
  mergeBrand(DEFAULTS, { name: 'Something Else' });
  check('the defaults are not edited', DEFAULTS.name, before.name);

  group('only the fields on the list');

  // A field nobody put on the list is not editable, however it arrives.
  // This is what stops a request writing over something that was never
  // meant to be configurable.
  const sneaky = mergeBrand(DEFAULTS, { name: 'Fine', wordmark: { lead: 'x' }, logo: '/evil.svg', nonsense: 1 });
  check('a listed field is taken', sneaky.name, 'Fine');
  check('an unlisted one is ignored', sneaky.nonsense, undefined);
  // The wordmark splits a name into two typographic halves, which is a
  // design decision rather than a value, so it is not on the list.
  check('the wordmark is not editable', sneaky.wordmark, undefined);
  check('the logo is', BRAND_FIELDS.includes('logo'), true);
  check('and so is the name', BRAND_FIELDS.includes('name'), true);

  group('the year in business');

  check('a real year is taken', mergeBrand(DEFAULTS, { since: 2018 }).since, 2018);
  check('as a string too', mergeBrand(DEFAULTS, { since: '2018' }).since, 2018);
  // A business that does not want to claim a founding year leaves it
  // empty, and no screen should then read "since null".
  check('nothing stays nothing', mergeBrand(DEFAULTS, { since: null }).since, null);
  check('an empty string stays nothing', mergeBrand(DEFAULTS, { since: '' }).since, null);
  check('zero is not a year', mergeBrand(DEFAULTS, { since: 0 }).since, null);
  check('nor is a typo', mergeBrand(DEFAULTS, { since: 18 }).since, null);
  // A founding year in the future is a claim nobody can keep.
  check('nor is next year', mergeBrand(DEFAULTS, { since: new Date().getFullYear() + 1 }).since, null);
  check('this year is allowed', mergeBrand(DEFAULTS, { since: new Date().getFullYear() }).since, new Date().getFullYear());

  group('the locale');

  check('every field is on the list', LOCALE_FIELDS.length, 5);
  const moved = mergeLocale(LOCALE, { currency: 'GBP', timezone: 'Europe/London', distanceUnit: 'km' });
  check('the currency', moved.currency, 'GBP');
  check('the timezone', moved.timezone, 'Europe/London');
  check('the unit', moved.distanceUnit, 'km');
  check('and the rest is untouched', moved.locale, 'en-US');
  check('nothing saved leaves the built-in locale', mergeLocale(LOCALE, {}).timezone, 'America/Phoenix');

  group('what the locale cannot be saved as');

  // These matter more than any other field on the screen: every date in
  // the system is read in this timezone and every price formatted in this
  // currency. A typo moves bookings between days, so it is refused on the
  // way in rather than discovered.
  check('a real currency is fine', localeProblem({ currency: 'GBP' }), '');
  check('and in lower case', localeProblem({ currency: 'gbp' }), '');
  checkRefused('two letters is not a currency', localeProblem({ currency: 'GB' }), 'three-letter');
  checkRefused('nor is a symbol', localeProblem({ currency: '$' }), 'three-letter');

  check('miles are fine', localeProblem({ distanceUnit: 'mi' }), '');
  check('kilometres too', localeProblem({ distanceUnit: 'km' }), '');
  checkRefused('and nothing else is', localeProblem({ distanceUnit: 'leagues' }), 'mi or km');

  check('a real timezone is fine', localeProblem({ timezone: 'Europe/London' }), '');
  check('including one with three parts', localeProblem({ timezone: 'America/Argentina/Salta' }), '');
  // The old deployment's zone still has to be a valid answer: somebody
  // buying this to run in Manila is exactly the case.
  check('and the one this system came from', localeProblem({ timezone: 'Asia/Manila' }), '');
  checkRefused('a city on its own is not a timezone', localeProblem({ timezone: 'Phoenix' }), 'not a timezone');
  checkRefused('nor is an abbreviation', localeProblem({ timezone: 'PST8PDT!' }), 'not a timezone');

  check('a real language tag is fine', localeProblem({ locale: 'en-GB' }), '');
  checkRefused('and a made-up one is not', localeProblem({ locale: 'not a tag!' }), 'not a language tag');

  // Everything blank is the normal case and must not be refused: that is
  // what an operator who has configured nothing is saving.
  check('nothing at all is allowed', localeProblem({}), '');
  check('and so is every field left empty',
    localeProblem({ currency: '', locale: '', timezone: '', distanceUnit: '' }), '');
}
