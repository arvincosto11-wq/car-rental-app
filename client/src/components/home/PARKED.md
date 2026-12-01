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

One behaviour went with them and is worth knowing about: the old homepage used
`useScrollMemory`, because the page grew by about 900px when the reviews
arrived and somebody's scroll position had to survive that. The new page has no
late-arriving block, so there is nothing to restore. If a section that loads
after first paint comes back, the scroll memory comes back with it.
