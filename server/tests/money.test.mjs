import { suite, group, check } from './harness.mjs';
import {
  setCurrency, currencyCode, currencySymbol, money, moneyExact, roundMoney, ceilMoney,
} from '../utils/money.js';

export default function run() {
  suite('Money · printing and rounding');

  // run.mjs sets this for every other suite; set it again here so this file
  // says out loud what it is written in.
  setCurrency({ code: 'USD', locale: 'en-US' });

  group('What an amount looks like');

  check('a daily rate has no cents to show', money(45), '$45');
  check('a thousand gets its separator', money(2000), '$2,000');
  check('fifty cents shows both digits', money(45.5), '$45.50');
  check('and five cents keeps its zero', money(45.05), '$45.05');
  check('nothing is nothing, not blank', money(0), '$0');
  check('a negative keeps its sign', money(-120.25), '-$120.25');
  check('a million still reads', money(1234567.89), '$1,234,567.89');

  // The bug this pins: minimum 0 with a maximum of 2 prints "$45.5",
  // which is not how anybody writes money.
  check('never one decimal place', money(45.5).endsWith('.50'), true);

  group('What a receipt looks like');

  check('an exact figure always shows the cents', moneyExact(45), '$45.00');
  check('even when there are some', moneyExact(45.5), '$45.50');

  group('Nothing becomes NaN');

  check('a missing amount is zero', money(undefined), '$0');
  check('so is null', money(null), '$0');
  check('and so is nonsense', money('abc'), '$0');
  check('rounding nothing is zero', roundMoney(undefined), 0);

  group('Rounding to the cent');

  check('a half cent goes up', roundMoney(1.005), 1.01);
  // 2.675 is held as 2.67499999… — a plain Math.round sends it down, and
  // every till in the world sends it up.
  check('even when the float says otherwise', roundMoney(2.675), 2.68);
  check('a whole amount is left alone', roundMoney(364), 364);
  check('and so is an exact cent', roundMoney(333.4), 333.4);
  check('a third of a cent disappears', roundMoney(0.333), 0.33);

  group('Rounding a deposit up');

  // 2001 * 0.2 is held as 400.20000000000005. Ceiling that naively
  // charges a cent that nobody owes.
  check('an exact fifth is not nudged up', ceilMoney(2001 * 0.2), 400.2);
  check('but a real fraction is', ceilMoney(400.201), 400.21);
  check('a whole amount is left alone', ceilMoney(100), 100);
  check('and a rounding of nothing is nothing', ceilMoney(0), 0);

  group('The currency is a setting, not a symbol');

  check('the code is what was set', currencyCode(), 'USD');
  check('and the sign comes from it', currencySymbol(), '$');

  setCurrency({ code: 'PHP', locale: 'en-PH' });
  check('pesos print as pesos', money(2000), '₱2,000');
  check('with their own sign', currencySymbol(), '₱');

  // Yen has no subunit at all, which is why the places are asked for
  // rather than assumed to be two.
  setCurrency({ code: 'JPY', locale: 'ja-JP' });
  check('a currency with no subunit rounds to whole units', roundMoney(1234.6), 1235);

  // Put it back, so the suites that run after this one are unaffected.
  setCurrency({ code: 'USD', locale: 'en-US' });
  check('and it can be set back', money(2000), '$2,000');
}
