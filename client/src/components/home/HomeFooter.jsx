import { Link } from 'react-router-dom';
import { BRAND } from '../../brand';
import { HOME_ICONS } from './desertIcons';

// The footer, in the Desert Neighbour direction.
//
// SEPARATE FROM components/Footer.jsx ON PURPOSE, AND TEMPORARILY. The
// redesign starts with the homepage and the rest of the site keeps the
// gold-on-grey design until its own turn comes, so there are two footers
// for as long as that takes. Repainting the shared one would have carried
// sand and green onto thirty pages laid out for a different palette.
//
// When the rest of the site lands in this direction, this file replaces
// components/Footer.jsx rather than joining it. If that has not happened
// and somebody is reading this months later: that is the job.
const HomeFooter = () => {
  const Icon = HOME_ICONS;
  const s = {
    // 96px above, as the Desert drive design spaces it. The rest of the
    // footer was already at the design's measurements.
    footer: { background: 'var(--rd-surface)', borderTop: '1px solid var(--rd-line)', marginTop: '96px' },
    inner: { maxWidth: '1280px', margin: '0 auto', padding: '56px 32px 40px' },
    cols: { display: 'grid', gap: '32px' },
    wordmark: {
      fontFamily: 'var(--rd-font-display)', fontWeight: 700, fontSize: '26px',
      color: 'var(--rd-ink)', letterSpacing: '-0.01em',
    },
    accent: { color: 'var(--rd-accent-text)' },
    about: { color: 'var(--rd-ink-muted)', fontSize: '15px' },
    colHead: { fontSize: '13px', fontWeight: 700, color: 'var(--rd-ink-muted)', marginBottom: '12px' },
    list: { display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '15px' },
    row: { display: 'flex', gap: '8px', alignItems: 'center' },
    small: {
      margin: '36px 0 0', paddingTop: '20px', borderTop: '1px solid var(--rd-line)',
      color: 'var(--rd-ink-muted)', fontSize: '13px', maxWidth: '780px', lineHeight: 1.6,
    },
    credits: { margin: '10px 0 0', color: 'var(--rd-ink-faint)', fontSize: '12px', maxWidth: '780px', lineHeight: 1.7 },
  };

  return (
    <footer style={s.footer}>
      <div style={s.inner}>
        <div className="rd-footer-cols" style={s.cols}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '300px' }}>
            <Link to="/" style={s.wordmark}>
              {BRAND.wordmark.lead}<span style={s.accent}>{BRAND.wordmark.accent}</span>
            </Link>
            <span style={s.about}>Vehicles for rent in Arizona, from a small local operator.</span>
          </div>

          <div>
            <div style={s.colHead}>Contact</div>
            <div style={s.list}>
              {/* The number and the address are read from brand.js, not
                  typed here: an operator changes them on the Brand screen
                  and this follows. The comp showed a placeholder address
                  that does not exist. */}
              <a href={`tel:${BRAND.phone.replace(/\D/g, '')}`} style={s.row}>
                <Icon name="phone" />{BRAND.phone}
              </a>
              <a href={`mailto:${BRAND.email}`} style={s.row}>
                <Icon name="mail" />{BRAND.email}
              </a>
            </div>
          </div>

          <div>
            <div style={s.colHead}>Cities</div>
            <div style={s.list}>
              {BRAND.locations.map((city) => <span key={city}>{city}</span>)}
            </div>
          </div>

          <div>
            <div style={s.colHead}>Hours</div>
            <div style={s.list}>
              <span style={s.row}><Icon name="clock" />{BRAND.hours}</span>
              <span style={{ color: 'var(--rd-ink-muted)', fontSize: '14px' }}>
                Pick-up and return by arrangement at each city.
              </span>
            </div>
          </div>
        </div>

        {/* The rules somebody can be held to, said once, where a footer is
            the conventional place to say them. */}
        <p style={s.small}>
          Self-drive renters must be 21. To hold an account and book with a driver, 18. Rentals are
          paid in full by card at booking, with a hold placed on the same card at pickup for fuel
          and damage.
        </p>

        {/* Who made the homepage's pictures, from public/landing/CREDITS.md
            and public/vehicles/CREDITS.md.
            Neither site asks for credit; we give it anyway. */}
        <p style={s.credits}>
          Videos from Pexels: desert highway drone shot by RDNE Stock project, hood view by Denys
          Gromov. Photos from Unsplash by Tyke Jones, Ysmay Walsh, Jim Witkowski, Fabrizio Coco,
          TopSphere Media, Bestami Sarıkaya, Krish Parmar, Isaac Martin, Caleb White and amanda
          cropper.
        </p>
      </div>
    </footer>
  );
};

export default HomeFooter;
