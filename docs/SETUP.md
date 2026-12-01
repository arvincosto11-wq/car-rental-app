# Setting this up

Written for whoever is standing this system up for the first time: a new
developer, or somebody who has just bought it. It assumes you can run `npm` and
have a card to put on file with two or three services, and nothing else.

Start to finish, with accounts you do not already have, expect an afternoon. The
code runs in about twenty minutes; the rest is waiting on a Stripe account and a
DNS record.

---

## What this is made of

| Half | Runs | Lives on | Needs |
|---|---|---|---|
| `client/` | React 19 + Vite | Vercel | one variable |
| `server/` | Express 4 + Mongoose 8 | Render | the rest |
| Database | MongoDB 6 | MongoDB Atlas | a connection string |

Both halves deploy from `main` on push. They are independent: the browser talks
to the server over HTTP and shares nothing but the API.

There is no build step on the server and no bundler — `node index.js` is the
whole of it.

---

## 1. The database

Make a free MongoDB Atlas cluster, add a database user, and allow access from
anywhere (`0.0.0.0/0`) — Render's outbound addresses are not fixed, so an IP
allowlist cannot be made to work there.

Take the connection string. It looks like:

```
mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/car-rental?retryWrites=true&w=majority
```

The database name goes in the path (`/car-rental` above). Without one, Mongoose
quietly uses `test`, and you will spend an evening wondering where your data
went.

**Nothing needs creating by hand.** Collections and indexes are made on first
use, and the settings document, the locations and the admin account all come
from section 6.

---

## 2. The server's environment

On Render: **Environment → Environment Variables**. Locally: a `server/.env`
file, which is git-ignored.

### Required

| Variable | What it is |
|---|---|
| `MONGO_URI` | The connection string from section 1. |
| `JWT_SECRET` | Any long random string. It signs every login token, so changing it logs everybody out. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `CLIENT_URL` | Where the browser half is served, with no trailing slash. Every link in every email and every return address Stripe sends people back to is built from it. Get this wrong and payments work but nobody comes back to the site. |

### Payments — required to take money

| Variable | What it is |
|---|---|
| `STRIPE_SECRET_KEY` | From the Stripe dashboard, **Developers → API keys**. Starts `sk_test_` while you are testing and `sk_live_` when you are not. |
| `STRIPE_WEBHOOK_SECRET` | From **Developers → Webhooks**, after you add an endpoint pointing at `https://YOUR-SERVER/api/payments/webhook`. Starts `whsec_`. |

Without these the system runs, pages load and bookings can be made right up to
the payment, which then fails. That is the correct behaviour for an install
nobody has finished, but it is not a working business.

Subscribe the webhook to `checkout.session.completed`,
`checkout.session.async_payment_succeeded` and `charge.refund.updated`. The server re-checks every payment against Stripe
directly rather than trusting the webhook's contents, so a missed webhook is
recoverable — it only means somebody who closes the tab has to open their
bookings page once for the payment to be noticed.

### Email — required for sign-up

New accounts verify by emailed code, so without a mail route nobody can
register.

| Variable | What it is |
|---|---|
| `BREVO_API_KEY` | A Brevo (formerly Sendinblue) API key. Their free tier is enough. |
| `BREVO_SENDER_EMAIL` | An address **verified in that Brevo account**. Brevo refuses to send as anything else, so this is not a free choice. |
| `BREVO_SENDER_NAME` | What the From line reads. Defaults to the brand name. |

Render blocks outbound SMTP on its free tier, which is why this goes over an
HTTP API rather than a mail server. `RESEND_API_KEY`, or `GMAIL_USER` plus
`GMAIL_APP_PASSWORD`, work as alternatives — the first one configured wins, and
with none of them codes are written to the server log, which is fine for local
work and useless in production.

Until the business owns a domain, a single verified sender address is the whole
of the mail setup. Once it does, verify the domain in Brevo and change
`BREVO_SENDER_EMAIL` — nothing else moves.

### Images — required to upload photographs

| Variable | What it is |
|---|---|
| `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT` | From the ImageKit dashboard. |

Vehicle photographs, licence photographs and payment receipts all go here.
Identity documents and vehicle papers are served as **signed links that expire**,
never as public URLs — see `server/utils/privacy.js`. Leave that alone.

Without ImageKit, everything works except uploading a picture.

### Optional

| Variable | What it is |
|---|---|
| `PORT` | Defaults to 5000. Render sets it for you. |
| `AIKA_PASSWORD` | A GPS tracker integration. Leave it unset unless you have the hardware; the GPS screens then show nothing rather than failing. |

---

## 3. The browser's environment

One variable, in Vercel's project settings or `client/.env`:

```
VITE_API_URL=https://your-server.onrender.com/api
```

Including `/api`. Vite bakes this in at build time, so changing it needs a
redeploy, not a restart.

---

## 4. Running it locally

```
cd server && npm install && npm run dev      # http://localhost:5000
cd client && npm install && npm run dev      # http://localhost:5173
```

With `CLIENT_URL=http://localhost:5173` and
`VITE_API_URL=http://localhost:5000/api`.

Before committing anything:

```
cd server && npm test        # 1,476 checks on the money and availability rules
cd client && npm run build   # catches most real breakage
cd client && npm run lint    # must not rise above its current count
cd client && npm run check:jsx   # components used but never imported
```

`npm test` needs no database and no network. It is the whole arithmetic of the
system — pricing, tax, refunds, availability, payouts, the document rules — and
it runs in under two seconds. When a bug gets out, the reproduction becomes a
test.

---

## 5. What to make yours first

**The details a business changes its mind about are an admin screen.** Sign in as
admin and open **Brand**: business name, phone, support email, address, city,
state and opening hours. Save, and every screen and every email follows — no
deploy, no developer.

Each field is an override: leave one empty and it keeps what the system was built
with, which the screen shows in grey behind the box. Clearing a field you had
filled in puts the built-in value back.

That list is short on purpose. The test for being on it is whether somebody would
ring up and ask for it to be changed. These are **not** on it, and each is a
one-line edit in the two files below:

- **The tagline, strapline, short name and admin title.** Marketing copy and
  typography, written once with the rest of the site's words.
- **The logo.** Changing it means putting a file somewhere, which is the real work.
- **The currency, timezone, language and distance unit.** Not things anybody
  changes their mind about — they are what a deployment *is*, and a typo in the
  timezone would move every booking in the system between days.
- **The accent colour.** A hundred files read it once when they load, so a colour
  arriving from the database later would repaint the CSS variables and not the
  inline styles. Half a page looks worse than none.
- **The browser tab before any JavaScript runs**, which lives in `index.html`
  along with the link-preview tags.

Those files are also where the DEFAULTS live — what a brand-new install shows
before anybody has configured anything, and what the browser paints in the first
second while it waits for the server. Two files, one per half, and they are twins.
Change one and change the other:

- `client/src/brand.js` — name, wordmark, phone, email, address, cities, hours,
  logo, accent colour, and `LOCALE` (currency, locale, timezone, distance unit)
- `server/config/brand.js` — the same values the server needs, plus `CLIENT_URL`'s
  fallback

Everything downstream reads those: the theme, every price, every date, every
distance, every email signature.

Changing the currency to `GBP` and the unit to `km` changes every figure in the
system and needs no other edit.

Why defaults in code AND overrides in the database for the handful of fields that
have both, when that looks like two sources of truth: the browser needs a name
before it can draw a page, and a free Render instance can take thirty seconds to
wake up. Asking the server first would mean a blank screen for that long. So the
page renders with the compiled-in name immediately and swaps when the answer
lands — usually within a second. The code holds the defaults, the database holds
the changes, and a blank field in the database means "no change". See
`utils/brandOverrides.js`.

The cities in `BRAND.locations` **seed the Location collection on first use and
are never read again**. After that, locations are records you edit in the admin
screens. If you change your mind about your cities later, do it there, not here.

Then replace `client/public/logo.svg` and the favicon.

What is *not* in those files, on purpose: anything an operator should change
without a developer. Tax rates, the young-driver surcharge, the damage waiver,
the card hold, delivery distances and rates, the host revenue split, long-rental
discounts and the inspection calendar are all admin screens. See
`server/models/Settings.js`.

---

## 6. First run

1. Deploy both halves. The server answers `GET /api/locations` once it is up —
   that is the cheapest thing to curl.
2. **Seed a demo business**, so you are looking at a working system rather than
   empty screens:
   ```
   cd server
   node scripts/seedDemo.mjs           # says what it would create
   node scripts/seedDemo.mjs --apply   # creates it
   ```
   Three cities, eight vehicles, two hosts, eleven clients and thirteen bookings
   spread across the past and the next few weeks. It **refuses to run against a
   database with anything in it** — it never deletes or overwrites — and every
   record it writes carries `demoSeed: true`, so the lot can be found and removed
   when you are ready to trade. It prints a generated admin password once; copy
   it.
3. If you would rather start empty: register an account, then flip its `role` to
   `admin` in Atlas by hand. There is deliberately no way to make an admin from
   the browser.
4. In the admin screens, in this order:
   - **Locations** — your cities, each with its pin placed on the map, and the
     tax rates. Delivery is measured from these pins, so an unpinned city falls
     back to the single base in Delivery settings.
   - **Delivery** — the base pin, the free distance, the rate and how far you go.
   - **Locations**, lower down — tax, the young-driver surcharge, the damage
     waiver and the card hold.
   - **Manage Cars** — your vehicles, each in a city, with registration and
     insurance expiry dates.

---

## 7. Before you take real money

- [ ] Swap the Stripe keys from `sk_test_`/`whsec_` to live ones, and re-point
      the webhook at the production server.
- [ ] Put in **real tax rates**. The ones shipped — 5.6% plus 3.25% — are
      placeholders chosen to look like Arizona and are not researched. US rental
      tax varies by city and county.
- [ ] Decide the **damage waiver price**, or set it to zero to stop it being
      offered.
- [ ] Answer the **insurance question**. A waiver is not insurance, and nothing
      in this system claims it is — but peer-to-peer car sharing is regulated
      state by state and a personal auto policy normally excludes commercial use.
      This is a question for an insurer, not a developer.
- [ ] Remove the demo data: `demoSeed: true` finds all of it.
- [ ] Clear what is left of the previous life of this database. On the
      deployment this repository was developed against, that means: eight test
      vehicle drafts (plates `ABC 1235`–`ABC 1242`), fifteen repriced live
      vehicles, two test payout rows, the wrongly-seeded `Main office` location,
      and the orphaned `freeKm` / `ratePerKm` / `maxKm` keys left on the settings
      document when delivery went unit-neutral. Some test accounts on that
      deployment are deliberately kept — check before deleting a user.
      **Nothing in this repository deletes production data, on purpose.**
- [ ] Rotate `JWT_SECRET`, the database password and the admin password if any of
      them has ever been pasted into a chat, an issue or a screenshot.
- [ ] Set your own name, number, address and hours on the **Brand** screen.
- [ ] Replace `logo.svg` and the favicon, and set the currency, timezone and
      units in `brand.js` if you are not operating in Arizona.
- [ ] Check the footer, the Help page and the Terms text say true things about
      *your* business. They are written for a small operator and name hours,
      pickup requirements and a cancellation policy.

---

## Where things are

```
server/
  index.js            routes mounted, middleware, the one entry point
  models/             the shape of everything stored
  routes/             one file per resource
  utils/              THE RULES. Pricing, availability, tax, refunds, payouts.
  tests/              npm test. No database, no network.
  scripts/            one-off migrations and the demo seed
client/src/
  brand.js            identity and locale
  theme.js            colours derived from the accent
  pages/              one file per screen
  components/         shared pieces
  utils/              VERBATIM COPIES of server/utils rule files
```

**The shared `utils/` files are the thing to understand before changing
anything.** A dozen files exist twice, byte for byte apart from one comment, so
the price shown in the browser and the price charged by the server come from the
same arithmetic. The server recomputes every quote and never trusts a figure
that arrived from a browser — the copy exists so the customer is quoted what
they will be charged, not so the server can take the browser's word for it.

If you change one, change its twin. `npm test` runs against the server's copy,
so a drift in the client's is invisible until somebody is charged the wrong
amount.

---

## Decisions already made, and why

Worth reading before you undo one. Each is argued at length in the file that
implements it.

- **The rental is paid in full by card at booking**, with a hold placed on the
  same card at pickup for fuel and damage. `utils/bookingQuote.js`.
- **Payouts to hosts are recorded, not sent.** Disbursing to a third party needs
  a licensed facility. `utils/payouts.js`.
- **We store the last four digits of a host's account and no more.** The system
  never sends the payment, so the full number would add nothing but a reason to
  steal the database. `models/User.js`.
- **A licence expiry is set by whoever held the card**, never by the person it
  belongs to. Self-drive turns on it. `routes/users.js`.
- **A vehicle lives in one city and never moves between them.** Transfers are a
  logistics feature and half of one would break every availability answer.
  `models/Location.js`.
- **The stored role is `consignor`; every word a human reads is "host".** That is
  a boundary, not an unfinished rename. `models/User.js`.
- **Walk-in bookings are out of scope.** Every booking has an account behind it.

See `docs/US-MIGRATION.md` for how the system got here, including what was built,
what was rejected and what is still open.
