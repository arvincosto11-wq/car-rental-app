# Four homepage sections, parked

`StackedCarCarousel.jsx` (in `components/`), `ExperienceSection.jsx`,
`HowItWorks.jsx`, `OccasionsSection.jsx` and `ReviewsSection.jsx` are no longer
imported by anything, as of the Desert Neighbour homepage on 2026-12-01.

**They are not dead code and should not be deleted.** The redesign drew the
hero, the search card, the trust line, How it works and the footer. It did not
draw these four, and guessing at them in a direction somebody else set is how a
direction gets diluted. They are back with the designer. When the new versions
land, these are what the copy and the behaviour get carried across from.

What each one was doing, so the next version does not lose it:

- **StackedCarCarousel** — the hero's right-hand side: real vehicles from the
  database, stacked and cycling. The new hero has an illustration there instead.
- **ExperienceSection** — a band of claims about the service.
- **HowItWorks** — replaced. The new homepage has its own four steps, written
  in the new direction, reading the age rules from `utils/renterAge.js` rather
  than spelling them out.
- **OccasionsSection** — weddings, trips and so on, each with a vehicle
  photograph pulled from the live list and a call-to-arrange. This one is the
  hardest to redo, because it is built on photographs we do not have: the
  vehicles in the system carry test images.
- **ReviewsSection** — real review quotes from finished rentals, via
  `GET /cars/reviews/featured`. That endpoint now has no caller in the browser.
  It stays on the server for the same reason these files stay here.

`DesertScene.jsx` is parked too, as of the same day. The approved direction
put an illustrated desert beside the headline; the vehicle stack went back
there instead, and the desert ran for a few hours as a band between the search
and the steps before that was dropped as well. The drawing is good and it is
the direction's own artwork, so it stays on disk: a band, a page header or a
link preview could still want it. Nothing imports it today.

## The Desert drive homepage, parked 2026-12-18

The "Real road" homepage (`components/home/road/`) replaced the Desert drive
page the same day it went live. These are no longer imported by anything that
runs, and stay on disk for the same reason as the four above:

- **DesertDrive** — the drawn hero: the desert road, the three drawn vehicles
  that followed the type select, the sunset when dark mode came on.
- **HomeSearch** and **RentalGauge** — the search card and the gauge beside it.
  Their rules carried over unchanged into `road/RoadSearch.jsx`: the same two
  checks and words, the same "from" rate (`homeRules.js`, still in use).
- **MileMarkers** — how it works as four markers on a road line. The new page
  shows three of the four steps over the hood video (`road/ScrollToDrive.jsx`).
- **FeaturedVehicles** — three vehicle cards, a drawing where there was no photo.
- **DesertReviews** — up to three reviews in a grid, a snap scroller on phones.
- **HomeFaq** — seven questions as `<details>`, the cancellation answer written
  in words ("three days"). The new one (`road/RoadFaq.jsx`) has the design's
  five questions and says the hours as numbers.
- **FinalCta** — the closing green band with the small SUV driving across.
- **VehicleArt** — the three vehicle drawings. Only the parked files above use it.
- **scrollLoop** — the one shared scroll listener those sections ran on. The new
  page runs on GSAP's ScrollTrigger instead.
- `hooks/useReveal.js` — now used only by the parked files at the top of this
  note. The new page reveals with `ScrollTrigger.batch`.

Their `dd-` styles stay in `index.css` with them. `HomeStatement`, `ddIcons`,
`homeRules`, `useReducedMotion` and `HomeFooter` are still in use.

## The draggable reviews, parked 2026-12-19

- `road/RoadReviews.jsx` and its `rr-rv…` rules in `index.css` (`.rr-revs`,
  `.rr-rvctl`, `.rr-rvvp`, `.rr-rvtr`, `.rr-rv`, `.rr-stars`, `.rr-star-off`,
  `.rr-who`, `.rr-dragtip`). Replaced by `road/RoadLanesReviews.jsx`, the
  "On the road with us" scene. It was the only user of GSAP's `Draggable` and
  `InertiaPlugin`, which are still registered in `road/gsapSetup.js`.

## Three type photos, parked 2026-12-19

`public/landing/suv-*.jpg` (a Honda CR-V), `wr-*.jpg` (a Jeep Wrangler) and
`moto-*.jpg` (a delivery scooter) showed vehicles RentDrive does not rent. The
search card and the vehicle panels now use the photos of the six vehicles it
does, in `public/vehicles/`. Their entries stay in `road/media.js` and their
credits in `public/landing/CREDITS.md`; nothing on the page shows them.

## Scroll memory

One behaviour went with them and is worth knowing about: the old homepage used
`useScrollMemory`, because the page grew by about 900px when the reviews
arrived and somebody's scroll position had to survive that. The new page has no
late-arriving block, so there is nothing to restore. If a section that loads
after first paint comes back, the scroll memory comes back with it. It did, with
the Desert drive page's vehicles and reviews, and the Real road page keeps it.
