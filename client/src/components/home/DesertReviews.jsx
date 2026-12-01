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
const DesertReviews = ({ testimonials }) => {
  if (!testimonials?.length) return null;

  const s = {
    section: { maxWidth: '1280px', margin: '88px auto 0', padding: '0 32px' },
    head: { textAlign: 'center', maxWidth: '620px', margin: '0 auto 36px' },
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

  return (
    <section style={s.section} aria-labelledby="home-reviews">
      <div style={s.head}>
        <h2 className="rd-h2" id="home-reviews" style={s.h2}>What renters say</h2>
        <p style={s.lead}>
          Every one of these is from somebody who booked a vehicle here and brought it back.
        </p>
      </div>

      <div className="rd-reviews">
        {testimonials.map((t) => (
          <figure key={t._id} style={s.card}>
            {/* The stars first, then the words. Somebody skimming reads
                the score; somebody interested reads the quote. */}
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
        ))}
      </div>
    </section>
  );
};

export default DesertReviews;
