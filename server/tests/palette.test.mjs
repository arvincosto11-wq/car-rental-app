import { readFileSync } from 'fs';
import { suite, group, check } from './harness.mjs';
import { ACCENT as MAIL_ACCENT } from '../config/brand.js';

// The brand colour is kept in two files that cannot import one another: a
// stylesheet, which is where the browser needs it, and a JavaScript module,
// which is where about seventy-five components read it. Two files holding
// one fact is a thing that goes wrong quietly — the site looks right, one
// corner of it does not, and nobody can say when it started.
//
// So these checks read both files as text and compare them. They are the
// only tests in the suite that do that, and the reason is that there is no
// other way: the stylesheet is not importable and the client module is not
// loadable here.
//
// WHAT THIS DOES NOT CHECK is whether the green is nice, or whether it
// reads against the sand. Contrast was measured by hand when the palette
// was chosen and the figures are written down beside each token. This only
// checks that the places holding the colour still agree about it.

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

// Pull `--token-name: value;` out of every block with this selector.
//
// EVERY block, not the first one. index.css declares :root twice — once
// near the top for the long-standing names, once near the bottom for the
// palette — and body.dark the same way. An earlier version of this read
// only the first block, so half these checks were comparing a real colour
// against undefined, and the suite told me about it.
function tokensIn(css, selector) {
  const blocks = css.split(`\n${selector} {`).slice(1);
  if (!blocks.length) throw new Error(`no ${selector} block in index.css`);
  const out = {};
  for (const block of blocks) {
    const body = block.slice(0, block.indexOf('\n}'));
    for (const d of body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[d[1]] = d[2].trim();
  }
  return out;
}

// Pull `key: 'value',` out of one exported object literal.
function fieldsIn(js, name) {
  const at = js.indexOf(`export const ${name} = {`);
  if (at === -1) throw new Error(`no ${name} in brand.js`);
  const body = js.slice(at, js.indexOf('\n};', at));
  const out = {};
  for (const m of body.matchAll(/^ {2}([A-Za-z]+): '([^']+)',/gm)) out[m[1]] = m[2];
  return out;
}

export default function run() {
  suite('The palette, in two files');

  const css = read('../../client/src/index.css');
  const brandJs = read('../../client/src/brand.js');

  const light = tokensIn(css, ':root');
  const dark = tokensIn(css, 'body.dark');
  const named = fieldsIn(brandJs, 'ACCENT');
  const raw = fieldsIn(brandJs, 'ACCENT_RAW');

  group('ACCENT names tokens, and never a colour');

  // This is the check that matters most, and it is the one a future change
  // is most likely to break. Writing a hex into ACCENT would compile, pass
  // the build, and look correct in whichever theme the author had open —
  // while being wrong in the other one, because a constant cannot hold two
  // values and the accent needs two.
  const fields = Object.keys(named);
  check('ACCENT has values at all', fields.length > 0, true);
  for (const key of fields) {
    check(`ACCENT.${key} is a token`, /^var\(--[a-z0-9-]+\)$/.test(named[key]), true);
  }

  group('every token it names exists, in both themes');

  // A var() pointing at nothing does not throw. The property is simply
  // invalid at computed-value time and the element inherits or falls back
  // to black, which is why a typo here shows up as one unreadable button
  // rather than an error anybody can find.
  for (const key of fields) {
    const token = named[key].slice(6, -1);
    check(`--${token} is declared for light`, token in light, true);
    check(`--${token} is declared for dark`, token in dark, true);
  }

  group('the ink on the accent differs by theme');

  // The whole reason ACCENT stopped holding colours. If these two ever
  // become equal, one of the two themes has white-on-pale-green or
  // near-black-on-dark-green somewhere, and this check is the only thing
  // that would notice.
  check('on-accent is not one colour', light['rd-on-accent'] === dark['rd-on-accent'], false);
  check('nor is the accent itself', light['rd-accent'] === dark['rd-accent'], false);

  group('ACCENT_RAW agrees with the stylesheet');

  // ACCENT_RAW exists for the two places a custom property cannot reach:
  // the footer, which is dark in both themes and so cannot follow the
  // theme, and ThemeContext, which publishes the --gold compatibility
  // shim. Both would go wrong silently if these drifted.
  check('raw light accent', raw.base, light['rd-accent']);
  check('raw dark accent', raw.dark, dark['rd-accent']);
  check('raw light ink', raw.ink, light['rd-accent-text']);
  check('raw dark ink', raw.inkDark, dark['rd-accent-text']);
  check('raw light on-accent', raw.on, light['rd-on-accent']);
  check('raw dark on-accent', raw.onDark, dark['rd-on-accent']);
  check('raw light tint', raw.tint, light['rd-accent-tint']);
  check('raw light tint border', raw.tintBorder, light['rd-accent-tint-border']);
  check('raw dark tint border', raw.tintBorderDark, dark['rd-accent-tint-border']);

  group('the email copy agrees too');

  // The server keeps its own pair because mail clients strip stylesheets
  // and ignore custom properties, so an email has to paint with literal
  // hex. It uses the LIGHT pair: an email has no theme to follow, and a
  // white card is the safe assumption.
  check('email accent is the light accent', MAIL_ACCENT.base, light['rd-accent']);
  check('and its ink is the light ink', MAIL_ACCENT.on, light['rd-on-accent']);
  check('the email accent is a real colour', /^#[0-9a-f]{6}$/i.test(MAIL_ACCENT.base), true);
  check('and so is its ink', /^#[0-9a-f]{6}$/i.test(MAIL_ACCENT.on), true);

  group('no gold left in the accent');

  // Not a style rule — a leftover check. The gold is #b8790a / #e8a100 and
  // it was spelt out in a lot of places. If either turns up in the accent
  // again, the repaint has been partly reverted.
  const goldish = /#b8790a|#e8a100|#7c4a03|#faedc7/i;
  check('ACCENT_RAW has no gold', goldish.test(JSON.stringify(raw)), false);
  check('the light tokens have none', goldish.test(JSON.stringify(light)), false);
  check('the dark tokens have none', goldish.test(JSON.stringify(dark)), false);
  check('and neither does the email', goldish.test(JSON.stringify(MAIL_ACCENT)), false);
}
