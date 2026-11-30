import { ACCENT } from './brand';

// How the accent is used, as opposed to what it is.
//
// The colour itself moved to brand.js, because it belongs to whoever owns
// the brand — a buyer changes it there, along with the name and the phone
// number, and everything below follows. This file stays because the NAMES
// are the useful part: they say what each shade is for, and roughly a
// hundred files import them.
//
// Used for primary buttons, links, active nav and tab states, and selected
// toggles. Red stays reserved for destructive and error actions — delete,
// decline, cancel — so it never collides with the accent.

export const GOLD = ACCENT.base;
export const GOLD_DARK = ACCENT.dark;
export const GOLD_TINT = ACCENT.tint;
export const GOLD_TINT_DARK = ACCENT.tintDark;
export const GOLD_TINT_BORDER = ACCENT.tintBorder;
export const GOLD_TINT_BORDER_DARK = ACCENT.tintBorderDark;
export const ON_GOLD = ACCENT.on;

// Gold as lettering or a line icon. See the note in brand.js for why this
// is a different colour from the fill — it is a contrast floor, not taste.
// Keep GOLD for what it is good at: filled buttons, borders, backgrounds,
// where 3:1 is the bar and the brighter tone is the point.
export const GOLD_INK = ACCENT.ink;
export const GOLD_INK_DARK = ACCENT.inkDark;

export const accent = (isDark) => (isDark ? GOLD_DARK : GOLD);
export const goldInk = (isDark) => (isDark ? GOLD_INK_DARK : GOLD_INK);
