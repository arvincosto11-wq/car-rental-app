import { suite, group, check } from './harness.mjs';
import { BRAND_FIELDS, mergeBrand } from '../utils/brandOverrides.js';

export default function run() {
  suite('Brand overrides');

  // Standing in for the compiled-in brand. Deliberately not imported from
  // config/brand.js: these checks are about the merge, and importing the
  // real one would make them fail the day somebody changes the phone
  // number.
  const DEFAULTS = {
    name: 'RentDrive',
    phone: '(602) 555-0142',
    email: 'support@rentdrive.com',
    address: 'Phoenix, Arizona',
    city: 'Phoenix',
    state: 'Arizona',
    stateCode: 'AZ',
    hours: '7am to 8pm, seven days a week',
    // Not editable, and here so the checks below can prove it stays put.
    tagline: 'Keys in hand. Miles ahead.',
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

  group('the whole address moves together');

  const moved = mergeBrand(DEFAULTS, {
    address: 'Austin, Texas', city: 'Austin', state: 'Texas', stateCode: 'TX',
  });
  check('the address line', moved.address, 'Austin, Texas');
  check('the city', moved.city, 'Austin');
  check('the state', moved.state, 'Texas');
  check('and its code', moved.stateCode, 'TX');

  group('only the fields on the list');

  // Eight fields, and the test for being on the list is whether a business
  // would ring up and ask for it to be changed. Everything else is a
  // deliberate edit by somebody who knows what it touches.
  check('eight fields, no more', BRAND_FIELDS.length, 8);
  check('the name is editable', BRAND_FIELDS.includes('name'), true);
  check('so is the phone', BRAND_FIELDS.includes('phone'), true);
  check('so are the hours', BRAND_FIELDS.includes('hours'), true);

  // The copy is not: a business that wants a new tagline wants a new
  // paragraph, written with the rest of the site's words.
  check('the tagline is not', BRAND_FIELDS.includes('tagline'), false);
  check('nor the strapline', BRAND_FIELDS.includes('strapline'), false);
  check('nor the logo', BRAND_FIELDS.includes('logo'), false);
  // The locale is not either: it is what a deployment IS, and a typo in
  // the timezone moves every booking in the system between days.
  check('nor the currency', BRAND_FIELDS.includes('currency'), false);
  check('nor the timezone', BRAND_FIELDS.includes('timezone'), false);

  // A field nobody put on the list is not editable, however it arrives.
  // This is what stops a request writing over something that was never
  // meant to be configurable.
  const sneaky = mergeBrand(DEFAULTS, {
    name: 'Fine',
    tagline: 'Something nobody approved',
    wordmark: { lead: 'x' },
    timezone: 'Europe/London',
    nonsense: 1,
  });
  check('a listed field is taken', sneaky.name, 'Fine');
  check('the tagline is left alone', sneaky.tagline, 'Keys in hand. Miles ahead.');
  check('a timezone cannot be slipped in', sneaky.timezone, undefined);
  check('and neither can anything else', sneaky.nonsense, undefined);
  // The wordmark splits a name into two typographic halves, which is a
  // design decision rather than a value, so it is not on the list.
  check('the wordmark is not editable', sneaky.wordmark, undefined);
}
