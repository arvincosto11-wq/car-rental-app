# RentDrive — migration plan

Turning this system from Rent-A-Ride Albay into **RentDrive**, a US car rental
platform operating in Arizona.

Written 2026-11-30. Nothing in here has been built. This document is the thing
to argue with before any code changes.

---

## Decisions already made

| | |
|---|---|
| Name | **RentDrive** (placeholder — the system is intended for resale, so the name must be changeable without a developer) |
| Country | United States |
| State | **Arizona** |
| Locations | **Phoenix** (headquarters), **Tucson**, **Flagstaff** |
| Timezone | `America/Phoenix` — UTC−7 all year, no daylight saving |
| Currency | USD |
| Distance | Miles |
| Minimum age | 21, with a young-driver surcharge for 21–24 |
| Consignors | Kept, reframed as **hosts**. Insurance is a business question to settle before any real launch, not a blocker on the build |

**Why Arizona.** It is one of only two states that do not observe daylight
saving, and it has a single timezone. Every rule in this system that touches
money or availability runs through one time module, and DST is where that kind
of module breaks — a day stops being 24 hours long twice a year. Arizona removes
that from day-to-day operation while the code still handles zones properly for a
buyer elsewhere. Phoenix is also a genuine rental market, and the three cities
are 115–145 miles apart, far enough that locations mean something rather than
being three names inside one delivery radius.

**Two caveats to write into the code, not just here.** The Navajo Nation in
north-eastern Arizona *does* observe daylight saving, so "Arizona has no DST" is
not true as a blanket statement. And because the rest of the country shifts and
Arizona does not, Arizona matches Pacific time in summer and Mountain time in
winter — which is correct only if the IANA zone `America/Phoenix` is stored.
Storing a label like "Mountain Time" would be wrong for half the year.

---

## Three principles

**1. This should be the last rename anyone does by hand.** The system is meant
to be sold. Today the brand is spread across 19 files, the peso across 56, and
the timezone is a constant inside a shared module. If the rename is a
find-and-replace, the next owner inherits the same job. Instead, the things a
buyer would change move into one place first, and the rename becomes a
configuration change.

**2. The tests are the specification, not an obstacle.** `server/tests/` holds
1,164 checks across 24 suites. Many of them encode Philippine rules and will look
wrong — ₱ amounts, a 7am-to-8pm Legazpi day, kilometre-based delivery. Resist
deleting them. Each one is a sentence about how the business works, and rewriting
it deliberately is how we find out what is actually changing. A phase is not done
until its suite passes again.

**3. Every phase ships.** No long-lived branch where the app is half-American for
a month. Each phase below leaves the system working, deployable and honest about
itself.

---

## Phase 0 — The configuration layer

**Goal:** make the brand and the locale into data before changing either.

Nothing user-visible changes in this phase. It exists so every phase after it is
a settings change rather than a sweep.

- Extend the `Settings` singleton (`server/models/Settings.js`), which already
  holds the base location, delivery pricing, the revenue split and inspection
  hours, with: business name, tagline, support phone, support email, mailing
  address, operating hours, "in business since" year, currency code, IANA
  timezone, distance unit.
- Add a single branding module on the client to replace the hardcoded values in
  `theme.js` and the 19 files carrying the name.
- Move the accent colour into that module. Gold is currently hardcoded because it
  came from the Rent-A-Ride logo; with that brand gone, the colour needs a reason
  of its own or a replacement.

**Done when:** the business name, phone, hours and accent can all be changed
without touching a component.

**Risk:** low. No behaviour changes.

---

## Phase 1 — Identity

**Goal:** the system calls itself RentDrive.

- 19 files carrying `Rent-A-Ride` / `Rent a Ride` / `rentaride`, plus
  `client/index.html` and `usePageTitle.js`.
- Assets in `client/public/`: `logo.png`, `favicon.svg`, `og-banner.jpg`, and
  **`hero-mayon-road.jpg`** — that is Mayon Volcano, an Albay landmark, and it
  cannot stay.
- Email sender identity in `server/utils/email.js` (Brevo).
- Deployment project names and URLs on Vercel and Render.
- **Remove the previous client's real details**: phone `0950-651-0479` (currently
  hardcoded in `client/src/utils/documents.js` among others), their address,
  their operating-hours claims, and the "24/7 support" line that appears in the
  footer, the home page and the help page.

**Done when:** nothing in the repo or the database names the old business.

**Risk:** low, but this is the phase where the live site stops serving the former
client, so it needs to be deliberate rather than incidental.

---

## Phase 2 — Money

**Goal:** dollars, as a setting rather than a symbol.

- 193 `₱` across 56 files — heaviest in `client/src/components` (20 files),
  `client/src/pages/admin` (10) and `server/utils` (9).
- Every one of them is a local `peso()` helper. Replace with a single shared
  `money()` that reads the currency code and formats through
  `Intl.NumberFormat`, so `$1,234.56` and `₱1,235` both come out correctly.
- **Decimals are the hidden work.** Pesos are whole numbers throughout this
  system — amounts are rounded with `Math.round` and stored as integers. Dollars
  have cents. Every rounding rule needs re-reading, especially the revenue split
  in `server/utils/revenueShare.js`, which deliberately rounds the owner's side
  and gives the remainder to the business so the two always reconcile.

**Done when:** the pricing, refund, long-rental and revenue-share suites pass
with dollar amounts and cents.

**Risk:** medium. Rounding bugs in money are quiet and expensive. This phase has
the best test coverage of any, which is why it comes early.

---

## Phase 3 — Time

**Goal:** `phTime.js` becomes a real timezone module.

- `PH_OFFSET_HOURS = 8` and the constant-offset arithmetic become a configured
  IANA zone with proper conversion.
- The file's own comments say what has to change: *"The Philippines has no
  daylight saving, so the offset is a constant rather than something that has to
  be looked up"* and *"No daylight saving to step over, so days really are 24
  hours apart."* Both stop being true for a buyer outside Arizona.
- 39 files read this module. Everything downstream depends on it: trading hours,
  turnaround between bookings, availability, late fees, refund windows, the
  booking calendar.
- **`BookingsCalendar.jsx` has a known bug that this phase fixes** — it is the
  only screen that never imported `phTime` and reads the browser's clock instead.
  On a machine outside Philippine time, early-morning pickups land on the
  previous day's square. Audited 2026-11-10; see the notes below.

**Done when:** the `phTime`, availability, booking-window and handover suites pass
against `America/Phoenix`, and a test proves a booking does not move when the
viewing machine's timezone changes.

**Risk:** **highest of any phase.** Rewrite the tests alongside the module, never
before it. A timezone bug does not throw — it quietly puts a booking on the wrong
day.

---

## Phase 4 — Units, addresses and phone numbers

**Goal:** the rest of the locale.

- **Distance.** `server/utils/delivery.js` prices delivery per kilometre with a
  3 km free radius, a 60 km maximum and a 1.3 road factor. All of it becomes
  miles. The radius also needs rethinking for Arizona distances — 60 km is 37
  miles, which is reasonable inside the Phoenix metro and useless between cities.
- **Addresses.** `client/src/utils/phAddress.js` and **5 MB of Philippine region,
  province, city and barangay JSON** in `client/public/ph-address/` are replaced
  by state and ZIP. This is a deletion, which makes it the cheapest item here.
- **Phone numbers.** `09XX XXX XXXX` becomes `(555) 555-5555`, stored as E.164.
- **Dates.** `MM/DD/YYYY` throughout.

**Done when:** the delivery suite passes in miles and no Philippine geography
remains in the repo.

**Risk:** low to medium. Mostly mechanical, and the delivery rules are tested.

---

## Phase 5 — Payments

**Goal:** replace PayMongo.

- PayMongo is a Philippine processor and will not serve a US business. 33 files
  reference it or GCash.
- Replace with Stripe. This also changes refunds, which currently travel back
  down the original PayMongo payment — see `server/utils/paymongo.js` and the
  refund path in `server/routes/bookings.js`.
- **The real work is not the processor, it is the model.** US rental companies
  place a *pre-authorisation hold* on a card and capture at the end. This system
  takes a 20% deposit and a balance. The deposit idea is woven through the
  quote, the refund bands, the cancellation rules and the Pickup Desk. Deciding
  whether to adopt holds or keep deposits is a business decision that should be
  made before this phase starts, not during it.
- Stripe has a proper test mode, which also closes a long-standing gap: today
  there is no way to exercise a booking end to end without real money, because
  only live PayMongo keys exist.

**Done when:** a booking can be made, paid, cancelled and refunded end to end
against Stripe test keys, with no real money involved.

**Risk:** high, and it is the largest single phase. It is also the one that makes
every other phase testable.

**Built 2026-12-01, and NOT YET EXERCISED.** The processor, the pay-in-full
model and the hold at pickup are all written and unit-tested. Not one line of
it has spoken to Stripe, because no keys exist: the business has no Stripe
account. Until `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are set on the
server, every payment path fails with "Stripe is not configured on this
server." Everything else on the site works, because nothing else depends on
them.

Three things to do, in order, none of which need a developer:

1. Open a Stripe account and take the **test** keys from the dashboard.
2. Set `STRIPE_SECRET_KEY` on Render.
3. Add a webhook endpoint pointing at `/api/payments/webhook`, subscribed to
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`
   and the `charge.refund.*` events, and set its signing secret as
   `STRIPE_WEBHOOK_SECRET`.

Stripe's test mode takes card number 4242 4242 4242 4242 with any future
expiry. That is what finally makes a whole booking exercisable without real
money — the thing this system has never been able to do.

---

## Phase 6 — US rental rules

**Goal:** the system behaves like an American rental company.

- **Minimum age 21**, replacing 18, which appears in `Register.jsx`,
  `Profile.jsx` and `ConsignmentRegister.jsx`. Add a young-driver surcharge for
  21–24, which is a new money rule and needs tests.
- **Driver's licence.** The system keeps only an expiry date today. US rentals
  need the issuing state as well, and out-of-state and international licences are
  handled differently.
- **Vehicle documents.** OR/CR — the Philippine Official Receipt and Certificate
  of Registration — appears in 8 files. It becomes title, registration and proof
  of insurance.
- **Tax.** There is no tax anywhere in the system today. Arizona charges state
  transaction privilege tax plus county and city rental surcharges that vary by
  location. The system needs a tax line on every quote and a per-location rate;
  the real figures are a research job and can be filled in later.
- **Insurance and waivers.** A US booking normally offers a damage waiver and
  liability options. New, and it affects the quote.

**Done when:** a quote shows base rate, surcharges, waivers and tax as separate
lines, and the age rules are covered by tests.

**Risk:** medium. Mostly additive, but the tax line touches every price shown.

### BUILT, 2026-12-01

All five, with 1,411 checks passing. What was decided along the way:

- **Two ages, not one.** 18 to hold an account, 21 to drive a rental yourself,
  with a per-day surcharge to 24. Conflating them would have turned away a
  19-year-old booking a trip with one of our drivers, which is ordinary business.
- **The waiver is one product, not tiers.** Tiers mean publishing what each one
  covers, and that sentence is a claim about an insurance product we do not sell.
  Declining is recorded; "never asked" is stored as a third value, because the
  decline is the half that gets argued about after a dent.
- **Two vehicle documents, not three.** Registration and proof of insurance. No
  title: we do not hold titles for vehicles their owners own, and a field nobody
  fills still looks like evidence.
- **Tax rates are placeholders** — 5.6% plus 3.25%, set in `Settings`, correctable
  through the settings route. Arizona's real rates vary by city and county and
  nobody has looked them up. That is a research job, not a build one.

**Still open:** extending a booking adds days at the vehicle's rate and applies
neither tax, nor the surcharge, nor the waiver to them. `extendBooking.js` has
its own payment ladder and was not rebuilt on the shared quote. There is no admin
screen for the tax, surcharge, waiver or hold settings yet — the route accepts
them, nothing in the UI sends them.

---

## Phase 7 — Locations

**Goal:** three cities instead of one base.

Previously deferred; the move to multiple cities makes it core.

- A vehicle belongs to a location. Availability becomes per location — a car in
  Tucson is genuinely not available for a Phoenix pickup.
- Delivery is measured from the **nearest** location rather than from the single
  `base` pin in Settings.
- Customers filter by city.
- Tax rates attach to the location, not the business.
- Inter-branch transfers are **out of scope** for now. A vehicle stays where it
  lives.

**Done when:** a Phoenix search never offers a Flagstaff vehicle, and delivery
from Tucson is priced from Tucson.

**Risk:** medium to high. It changes the `Car` and `Booking` shapes, so it needs
designing early even though it is built late.

### BUILT, 2026-12-01

Locations are a collection, seeded once from `config/brand.js` and never
re-seeded. A vehicle points at one; a booking records the id AND the name, so a
receipt still reads correctly after a city is renamed or closed.

Two decisions that differ from the plan above:

- **Delivery is measured from the vehicle's own location**, not from the nearest
  one. A vehicle lives in exactly one city, so the drive starts there. Nearest
  would have been right only if vehicles moved, and they deliberately do not.
- **The city is a filter, not a gate.** It only becomes binding at booking.
  Making somebody choose a city before seeing any vehicles hides fourteen
  vehicles out of fifteen from a first visit.

A location's own tax rates **replace** the business-wide ones rather than adding
to them. Closing a location is refused while vehicles live there or trips are
unfinished, and refused outright on the last open one.

**Still open:** the 15 live vehicles have no location recorded yet — they read as
the default city but fall out of a city filter until each is assigned. Per-location
admin views (a Tucson counter seeing only Tucson handovers) were not built; admin
sees every city, with the city named on each booking.

---

## Phase 8 — Hosts

**Goal:** the consignor side, in American terms.

The machinery built in November — the revenue split, the payout ledger, the
three-step payout console, the owner's own payments page — is model-agnostic and
survives intact. What changes is vocabulary and paperwork.

- Consignor → **host**. Consignment → **listing**. The 80/20 becomes a host
  payout share.
- Documents swap as in Phase 6.
- GCash payouts become ACH or card payouts. The ledger does not change: the
  system records payments rather than sending them, for the same reason as before
  — disbursing to a third party needs a licensed facility.
- **Insurance remains an open business question**, deliberately. Peer-to-peer car
  sharing is regulated state by state and a personal auto policy normally excludes
  commercial use. This must be answered before any real launch. It does not block
  the build.

**Done when:** no screen says "consignor", and the payout suite still passes.

**Risk:** low. Mostly renaming, over code that is already tested.

### BUILT, 2026-12-01

Every screen, notification and URL says host. The **stored role stays
`consignor`**, along with the identifiers, routes and the Consignment model, and
that is a boundary rather than an unfinished job — it is written down on the
field itself. Renaming a role value is a migration across live accounts with a
window where every guard has to accept both, and no reader ever sees it.

Payouts are direct deposit, check or cash. Both the deposit and the check insist
on their number; cash has none. The two old methods stay accepted and labelled so
existing rows still read and can still be voided, but neither can be chosen for a
new payment.

**What we hold is deliberately not an account number** — the bank, the name on
the account, and the last four digits. A routing number plus a full account number
is all anybody needs to pull money out of a US account, and this system never
sends the payment. Pasting a whole number into the box is refused.

Two bugs found while sweeping, both pre-existing:

- The booking form posted `paymentMethod: 'gcash'` and the server checked for
  `'card'`, so every new booking was written down as `offline` — money already in
  hand — and only corrected by the checkout request a second later.
- The admin dashboard's third money block read `takings.gcash`, a key the server
  has never sent (it is `awaitingPayment`), and `block.rows.length` was unguarded.

**Still open, and deliberately:** insurance. Peer-to-peer car sharing is regulated
state by state and a personal auto policy normally excludes commercial use. The
damage waiver built in Phase 6 is a waiver, not insurance, and nothing in the
system claims otherwise. This has to be answered before any real launch.

---

## Phase 9 — Ready to sell

**Goal:** somebody else can run this.

- Seed and demo data, so a buyer sees a working system on day one rather than an
  empty database.
- A setup document: environment variables, API keys, what to configure first.
- Every trace of previous real data removed from the production database.
- Confirm the whole brand and locale can be changed from the admin screens
  without a developer — the promise Phase 0 made.

### BUILT, 2026-12-01

**`server/scripts/seedDemo.mjs`** fills an empty database with a business that is
already trading: three cities, eight vehicles (four of them hosted), two hosts,
eleven clients and thirteen bookings spread from six weeks back to two weeks
ahead, with one vehicle out on the road today and two bookings waiting on the
office. Every figure is priced through the real `quoteBooking`, so the receipts
add up and Flagstaff's own tax override is visible in the data rather than only
described.

Two things make it safe to leave in the repository:

- **It refuses to run against a database with anything in it.** Not "it skips
  existing collections" — it counts users, cars, bookings and consignments
  before touching anything and stops if any is non-zero. There is not one
  `deleteMany` in the file and there must never be: a seed script is the file
  somebody runs without reading, against whatever connection string is in their
  environment. It reads `MONGO_URI` and deliberately not `MONGO_URI_LIVE`.
- **The admin password is generated, not written down.** A fixed password in a
  repository is a published password, and the one database this script will
  happily fill is a brand-new deployment's — the one that then gets pointed at
  the internet. It is printed once and stored nowhere.

Every record carries `demoSeed: true`, so the whole demo can be found and removed
in one query.

**`docs/SETUP.md`** is the setup document: every environment variable and what
breaks without it, the first-run order, the pre-launch checklist, and the
decisions already made with a pointer to the file that argues each one.

### Item 4 — BUILT, 2026-12-01, then deliberately narrowed

A **Brand** screen under "You" edits the business name, phone, support email,
address, city, state and opening hours. Saving applies it to the admin's own
browser immediately, to the server in the same request, and to every visitor on
their next page load.

It was built wider — tagline, strapline, short name, admin title, logo, founding
year, currency, symbol, language, timezone and distance unit as well — and
narrowed the same day on the user's instruction: keep only the details a business
would ring up and ask to have changed. The rest came off the screen and out of
the schema rather than being left as fields nothing writes.

So the answer to "can the whole brand and locale be changed without a developer"
is: the name and the contact details, yes. The locale and the copy, no, and on
purpose — a currency and a timezone are what a deployment is, not something
anybody changes their mind about, and a typo in the timezone moves every booking
in the system between days. Both live in `brand.js`, where changing one is a
deliberate edit by somebody who knows what it touches.

How it works, and why not the obvious way:

- **The code keeps the defaults; the database keeps the changes.** A blank field
  means "no change", so a deployment nobody has configured behaves exactly as it
  did before any of this existed. That is what `utils/brandOverrides.js` is, and
  it is shared verbatim so both halves agree on which fields are editable.
- **The page draws with the built-in name and swaps when the answer lands.** The
  browser needs a name before it can render and a free Render instance can take
  thirty seconds to wake up, so asking the server first would mean a blank screen
  for that long. The cost is honest: on a cold start somebody may see the default
  name for a moment.
- **`BRAND` is mutated in place, not replaced.** A hundred files imported the
  object itself; rebinding the export would leave every one of them holding the
  old copy. One line in `App.jsx` consumes a version counter, which is what
  actually re-renders the tree — a provider wrapping `<App />` cannot do it alone,
  because App's element is created once and React skips an identical subtree.
- **The editable list is the whole gate.** A request carrying a tagline, a logo
  or a timezone has them dropped on the way in rather than refused, because the
  only way to send one is a stale browser. Verified against a running server.
- **The public endpoint answers with the overrides only.** Answering with the
  merged object put the server's fallback mail sender address on a public
  endpoint. Each half merges against its own defaults.

Still not reachable from a screen, both on purpose and both documented there: the
accent colour (a hundred files read it once at import, so a late change repaints
half the page) and `index.html`, which is served before any JavaScript runs.

Three bugs found while wiring it up, all pre-existing:

- `OccasionsSection.jsx` had a **hardcoded Philippine mobile number** in a `tel:`
  link — missed by the Phase 1 sweep that moved every other mention into
  `brand.js`. Tapping "Call" on the home page dialled the previous business.
- `Footer.jsx` and `MyBookings.jsx` read the phone number into module-level
  constants, which are copies taken at import — before any override could arrive.
- The same pattern would have silently defeated this whole feature, which is why
  the test suite now covers the merge rather than the screen.

### The pre-build audit, kept because it is still the shape of the problem

(Written before the screen above existed. Kept because the reasoning is why it
was built the way it was.)

The brand and the locale could **not** be changed from the admin screens. Phase 0
listed extending the `Settings` singleton with the business name, phone, email,
hours, currency, timezone and distance unit. That part was not built. What was
built is the single source of truth — `client/src/brand.js` and
`server/config/brand.js` — which satisfies Phase 0's stated "done when" (nothing
needs touching in a component) but not the task above it.

So renaming this system for a buyer today means: edit two files, one commit, two
deploys. Fifteen minutes for somebody with the repository; impossible for
somebody without it.

What IS admin-editable, with no developer: locations and their pins and tax
rates, the business-wide tax rates, the young-driver surcharge, the damage
waiver, the card hold, the delivery base and distances and rates, the host
revenue split, long-rental discounts, and the inspection calendar.

What is not: the name, wordmark, tagline, phone, support email, address, hours,
logo, accent colour, currency, timezone and distance unit.

Moving them into `Settings` was a real piece of work rather than a config change,
because of one specific problem: the browser needs the brand before it renders,
and the server cold-starts in up to thirty seconds on a free Render instance.
Fetching the brand before first paint would mean a blank page for that long. The
options were a flash of the compiled-in default name followed by a swap, a
build-time injection that still needs a redeploy (so no better than before), or
accepting the delay. **The flash-then-swap was chosen**, because the alternative
is a buyer's customers staring at nothing.

### Still open

- The production database still holds the old data. Not touched from here: it has
  live test accounts that must survive, and deciding what goes is the operator's
  call, not a script's. The checklist is in `docs/SETUP.md`.
- The wrongly-seeded `Main office` location on production, from the brand-config
  bug in Phase 7. The Locations screen fixes it in three minutes.

---

## Known defects from the calendar audit — BOTH FIXED

Found 2026-11-10, both fixed during Phase 3 and verified here on 2026-12-01.

1. **`BookingsCalendar.jsx` read the browser clock.** The only screen that never
   imported `phTime`: on a machine set to UTC or US Eastern, a 7:00 AM pickup
   landed on the previous day's square. Fixed by the timezone work in Phase 3,
   and proved across five machine timezones.
2. **"Today" did not go to today.** Clicking any day pinned the side panel to it
   permanently. `goToToday` and `goToMonth` both clear the selection now, so
   paging away from a chosen day drops it rather than describing a date the grid
   is no longer showing.

---

## Deliberately not in scope

- Walk-in bookings taken at the counter. Out of scope for this project
  throughout.
- Inter-branch vehicle transfers.
- Nationwide operation. One state, three cities.
- Automatic payouts to hosts. Recorded, not sent.
- Real tax figures. The system gets a tax line; the numbers come later.

---

## Open questions

1. **Deposit or card hold?** Decide before Phase 5 starts. It changes the quote,
   the refund bands and the Pickup Desk.
2. **Forfeited cancellation money** — is any of it the host's? Still unanswered
   from the payout work, and it becomes more pressing with a tax line.
3. **The capstone.** This is an STI College Legazpi capstone with a named local
   client. Dropping both the client and the locale may change what has to be
   shown. Worth confirming with the adviser before Phase 1 removes the old
   identity.
4. **Insurance for hosts.** Not a blocker on the build; a blocker on launch.
