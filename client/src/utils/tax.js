// What the government takes on top.
//
// The system had no concept of tax at all, which was right where it
// started — a Philippine rental quotes one figure and that is what you pay.
// Car rental in the United States is among the most heavily taxed things a
// consumer buys: a state sales tax, then a rental-specific surcharge on
// top, then more again at an airport. A quote that shows none of it is
// wrong, and a total that appears at the end having grown is the single
// most complained-about thing in the industry.
//
// WHAT IS TAXED, AND WHAT IS NOT. The rental and the surcharges that go
// with it are. A refundable hold is not a sale and is never taxed. Nor is
// a late fee or a damage charge, which are compensation for a loss rather
// than something sold — they are settled from the hold, outside the quote
// entirely.
//
// THE RATES HERE ARE NOT REAL. They are plausible placeholders so the
// arithmetic and the receipt can be built and tested. Arizona's transaction
// privilege tax varies by city, and the surcharges vary by county and by
// whether the counter is at an airport. Real figures are a research job,
// and until somebody has done it the rates live in Settings where they can
// be corrected without a developer — see docs/US-MIGRATION.md, phase 6.
//
// This file is copied verbatim between client and server and imports only
// its sibling money.js. The total on the booking form and the total
// charged to the card have to be the same number.

import { roundMoney } from './money.js';

// Percentages, applied to the taxable amount. PLACEHOLDERS.
export const DEFAULT_TAX = {
  // State transaction privilege tax.
  salesPercent: 5.6,
  // The rental-specific surcharge counties add on vehicle hire.
  surchargePercent: 3.25,
  // Charged only where the counter is at an airport, as a percentage of
  // the rental. Zero at an ordinary location.
  airportPercent: 0,
};

export const taxSettings = (settings) => {
  const t = settings?.tax || {};
  const pct = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  return {
    enabled: t.enabled !== false,
    salesPercent: pct(t.salesPercent, DEFAULT_TAX.salesPercent),
    surchargePercent: pct(t.surchargePercent, DEFAULT_TAX.surchargePercent),
    airportPercent: pct(t.airportPercent, DEFAULT_TAX.airportPercent),
  };
};

// Every rate, added up. Useful for "taxes and fees of about 9%" in copy,
// and for nothing else — the lines below are what is actually charged.
export const combinedPercent = (settings) => {
  const t = taxSettings(settings);
  if (!t.enabled) return 0;
  return roundMoney(t.salesPercent + t.surchargePercent + t.airportPercent);
};

// The tax on a taxable amount, as separate lines.
//
// Separate because a receipt that says "taxes and fees $41.18" invites the
// question this function exists to answer, and because the three go to
// different places and change independently.
//
// Each line is rounded on its own and the total is their sum, so the
// figures on the receipt add up to the figure charged. Rounding the total
// instead would produce a receipt whose lines do not reach it.
export function taxOn(taxable, settings) {
  const base = Math.max(0, Number(taxable) || 0);
  const t = taxSettings(settings);
  // The rates go out with the answer either way, so a caller storing a
  // receipt stores what it was worked out at — including the honest zeros
  // when tax is switched off.
  const rates0 = { salesPercent: 0, surchargePercent: 0, airportPercent: 0 };
  if (!t.enabled || base <= 0) return { lines: [], total: 0, percent: 0, ...rates0 };

  const rates = [
    ['sales', 'Sales tax', t.salesPercent],
    ['surcharge', 'Vehicle rental surcharge', t.surchargePercent],
    ['airport', 'Airport concession fee', t.airportPercent],
  ];

  const lines = rates
    .filter(([, , percent]) => percent > 0)
    .map(([key, label, percent]) => ({
      key,
      label: `${label} (${percent}%)`,
      percent,
      amount: roundMoney(base * (percent / 100)),
    }))
    .filter((line) => line.amount > 0);

  return {
    lines,
    total: roundMoney(lines.reduce((sum, l) => sum + l.amount, 0)),
    percent: combinedPercent(settings),
    salesPercent: t.salesPercent,
    surchargePercent: t.surchargePercent,
    airportPercent: t.airportPercent,
  };
}
