import StarRating from '../StarRating';
import { BRAND } from '../../brand';

// What people who have actually rented say, in the Desert Neighbour
// direction.
//
// The old ReviewsSection is parked beside this one and carries the same
// data from the same endpoint. This is a new file rather than a repaint
// of that one because the two designs disagree about more than colour:
// that version led with a vehicle thumbnail in a 60x44 box, this one
// leads with the words.
//
// THE CARDS LEAD WITH THE VEHICLE, NOT THE REVIEWER. A name masked to an
// initial tells somebody nothing; "Toyota Corolla" is the thing they are
// deciding about.
//
// NOTHING HERE IS WRITTEN BY US. Every quote comes from a finished
// rental. If there are none, the section does not render — a reviews
// heading over an empty grid is worse than no reviews heading.
// These two have to match .rd-marquee-card and the row's gap in
// index.css. They are here because the copy count below is arithmetic on
// them, and there is no way to ask CSS a question like that before the
// first paint.
const CARD_WIDTH = 340;
const CARD_GAP = 18;

// The widest screen this is expected to loop seamlessly on.
const WIDEST = 2600;

const DesertReviews = ({ testimonials }) => {
  if (!testimonials?.length) return null;

  // HOW MANY TIMES THE SET IS REPEATED, and why it is not simply twice.
  //
  // A marquee loops without a seam when the track still covers the
  // screen at the instant it jumps back. It jumps back by exactly one
  // set, so the track has to be at least one screen PLUS one set wide.
  // Two copies of three cards is about 2,100px; on a 1,920px screen
  // that left roughly 850px of empty page sweeping across once a cycle,
  // which is what the glitch was.
  //
  // So the count comes from the content. WIDEST is the biggest screen
  // this is expected to look right on — past it the gap returns, and
  // 2,600 covers every laptop and most desktops without stacking up
  // pointless copies for the common case.
  const setWidth = testimonials.length * CARD_WIDTH + (testimonials.length - 1) * CARD_GAP;
  const copies = Math.max(2, Math.ceil(WIDEST / setWidth) + 1);

  const s = {
    // Full width, unlike every other section on this page. A marquee
    // that stops at a 1280 column has cards appearing out of nothing at
    // a line you can see; running to the edge means they arrive from
    // off-screen, which is what makes it read as a passing stream. The
    // heading above it keeps the column.
    section: { margin: '88px 0 0' },
    head: { textAlign: 'center', maxWidth: '620px', margin: '0 auto 36px', padding: '0 32px' },
    h2: {
      fontFamily: 'var(--rd-font-display)', fontWeight: 600, lineHeight: 1.1,
      margin: 0, letterSpacing: '-0.015em', textWrap: 'balance',
    },
    lead: { margin: '12px 0 0', color: 'var(--rd-ink-muted)', fontSize: '18px' },
    card: {
      background: 'var(--rd-surface)', borderRadius: 'var(--rd-radius-card)',
      padding: '28px', margin: 0, minWidth: 0,
      display: 'flex', flexDirection: 'column', gap: '14px',
    },
    quote: {
      margin: 0, fontFamily: 'var(--rd-font-display)', fontWeight: 500,
      fontSize: '19px', lineHeight: 1.45, letterSpacing: '-0.01em',
      color: 'var(--rd-ink)', textWrap: 'pretty',
    },
    foot: { display: 'flex', alignItems: 'center', gap: '12px', marginTop: 'auto' },
    thumb: {
      width: '48px', height: '48px', borderRadius: '50%', flexShrink: 0,
      objectFit: 'cover', background: 'var(--rd-bg)',
    },
    noThumb: {
      width: '48px', height: '48px', borderRadius: '50%', flexShrink: 0,
      background: 'var(--rd-bg)', border: '1px solid var(--rd-line)',
    },
    vehicle: { fontWeight: 800, fontSize: '15px', color: 'var(--rd-ink)' },
    who: { fontSize: '14px', color: 'var(--rd-ink-muted)' },
  };

  // One card. Taken out of the loop because it is now rendered four
  // times — two rows, each twice — and a copy of this inline in each
  // would be four places to forget.
  const card = (t, copy) => (
    <figure key={`${t._id}-${copy}`} className="rd-marquee-card" style={s.card}>
      {/* The stars first, then the words. Somebody skimming reads the
          score; somebody interested reads the quote. */}
      <StarRating value={t.overall} size={15} readOnly />
      {t.comment && <blockquote style={s.quote}>&ldquo;{t.comment}&rdquo;</blockquote>}
      <figcaption style={s.foot}>
        {t.car?.image
          ? <img src={t.car.image} alt="" loading="lazy" style={s.thumb} />
          : <span style={s.noThumb} aria-hidden="true" />}
        <span style={{ minWidth: 0 }}>
          <span style={{ ...s.vehicle, display: 'block' }}>
            {t.car ? `${t.car.brand} ${t.car.model}` : BRAND.name}
          </span>
          <span style={{ ...s.who, display: 'block' }}>{t.reviewerName}</span>
        </span>
      </figcaption>
    </figure>
  );

  return (
    <section style={s.section} aria-labelledby="home-reviews">
      <div style={s.head}>
        <h2 className="rd-h2" id="home-reviews" style={s.h2}>What renters say</h2>
        <p style={s.lead}>
          Every one of these is from somebody who booked a vehicle here and brought it back.
        </p>
      </div>

      <div className="rd-marquee">
        <div
          className="rd-marquee-row"
          // One set, as a share of the whole track. Three copies slide
          // a third, five slide a fifth. The keyframes read this.
          style={{ '--rd-marquee-shift': `-${(100 / copies).toFixed(4)}%` }}
        >
          {/* Every copy after the first is aria-hidden: it is the same
              reviews again, and a screen reader reading them three
              times would be reporting eighteen. */}
          {Array.from({ length: copies }, (_, copy) => (
            <div
              key={`copy-${copy}`}
              className="rd-marquee-copy"
              aria-hidden={copy > 0 ? 'true' : undefined}
            >
              {testimonials.map((t) => card(t, copy))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DesertReviews;
