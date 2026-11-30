// Which square of a month grid a booking belongs on.
//
// Two different things get compared on a calendar, and conflating them is
// a bug that hides in plain sight.
//
// A SQUARE is a calendar date — the 12th of November — built out of plain
// numbers by whatever draws the grid. A BOOKING is an instant, and the day
// it falls on depends on where you are standing.
//
// The admin calendar did both with one helper that called setHours(0,0,0,0)
// on the browser's own clock, and it was the only screen in the system that
// never imported the time module. On a machine outside the business's zone
// an early pickup landed on the previous day's square and the chip showed
// the wrong hour — silently, because a calendar with a booking on the wrong
// day looks exactly like one with it on the right day. Found by audit on
// 2026-11-10, after months in production.
//
// It lives here, rather than inside the component, so it can be checked.
// A rule that can only be exercised by rendering a page is a rule nobody
// exercises.
//
// This file is copied verbatim between client and server. `./phTime.js`
// resolves to the right copy on both sides, because both live beside it.

import { phYmd } from './phTime.js';

// The date a square stands for, read off the calendar.
//
// Deliberately not toISOString, which reads a local Date in UTC and so
// moves it a day for anybody west of Greenwich — which, now that the
// business is in Arizona, is everybody in the office.
export const squareYmd = (d) => {
  const at = new Date(d);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
};

// Does this booking belong on this square? Its day is read where the
// business is; the square's is read off the calendar.
export const fallsOn = (instant, square) => phYmd(instant) === squareYmd(square);

// Two squares, which is a plain calendar comparison and needs no zone.
export const sameSquare = (a, b) => squareYmd(a) === squareYmd(b);

// Today, as a square. The grid is built from plain numbers, so the day the
// business is having has to be handed back in the same terms.
export const todaySquare = (now = new Date()) => {
  const [y, m, d] = phYmd(now).split('-').map(Number);
  return new Date(y, m - 1, d);
};

// The first of the month a given instant falls in, as a square.
export const monthSquare = (d) => {
  const [y, m] = phYmd(d).split('-').map(Number);
  return new Date(y, m - 1, 1);
};
