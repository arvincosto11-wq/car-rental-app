import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { isReturningVisit } from '../utils/navigationType';
import { useNotifications } from '../context/NotificationContext';
import { GOLD, GOLD_DARK, ON_GOLD, goldInk} from '../theme';
import RenterBell from './RenterBell';
import NeedsYouBell from './NeedsYouBell';
import { MenuCloseIcon } from './AnimatedStateIcons';
import { BRAND } from '../brand';

const ThemeIcon = ({ dark, size = 16 }) => (
  dark ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
);

const Navbar = () => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { unreadCountFor } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef(null);

  const isHome = location.pathname === '/';
  const transparent = isHome && !scrolled;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isHome) {
      setScrolled(true);
      return;
    }
    // Landing on the homepage should start at the top — but not when the
    // page is being reloaded or stepped back to, where somebody is
    // returning to a place they had already found. Home remembers that
    // position and puts them back once the reviews are in; jumping to the
    // top here would be a visible fight between the two.
    if (!isReturningVisit()) window.scrollTo(0, 0);
    setScrolled(false);
    const handleScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isHome]);

  const handleLogout = () => {
    setMenuOpen(false);
    setMobileOpen(false);
    logout();
    navigate('/');
  };

  // Used to force white when the hero had a dark photo behind it regardless
  // of light/dark theme — now that the hero background is theme-aware
  // (and can be near-white in light mode), always use the normal
  // theme-aware colors instead, or light-mode text would render invisibly
  // white-on-white while the navbar is still transparent at the top.
  const textColor = 'var(--rd-ink)';
  const mutedColor = 'var(--rd-ink-muted)';
  const btnBg = 'var(--rd-sunk)';
  // The accent. One value per role, no longer one per route.
  //
  // These were conditional on isHome for a few hours, while the homepage
  // was the only page in the new palette and the bar had to be gold the
  // moment it left. That condition is gone: theme.js now hands back the
  // palette tokens, so the three imports below ARE the green and the bar
  // matches whatever it is standing on without being told which page that
  // is. isHome still decides whether the bar is fixed and transparent,
  // which is a layout question and genuinely does belong to that route.
  //
  // accentInk rather than the fill for the wordmark: the accent as small
  // lettering is a darker green than the accent as a button, because 4.5:1
  // is the bar for text and 3:1 is the bar for a fill.
  const accent = isDark ? GOLD_DARK : GOLD;
  const onAccent = ON_GOLD;
  const accentInk = goldInk(isDark);

  const btnBorder = 'var(--rd-line-strong)';
  const menuBg = 'var(--rd-surface)';
  const menuBorder = 'var(--rd-line)';

  const navLinkStyle = {
    textDecoration: 'none',
    color: mutedColor,
    fontSize: '14px',
    paddingBottom: '2px',
    '--nav-hover-color': accent,
  };
  const mobileLinkStyle = {
    textDecoration: 'none',
    color: 'var(--rd-ink-muted)',
    fontSize: '14px',
    padding: '10px 0',
    borderBottom: '1px solid var(--rd-chip)',
  };
  const navBadgeStyle = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    minWidth: '16px', height: '16px', borderRadius: '20px', background: '#dc2626', color: '#fff',
    fontSize: '10px', fontWeight: '700', padding: '0 4px', marginLeft: '5px',
  };

  // '/' would match every notification link via startsWith (they're all
  // absolute paths), so Home is deliberately excluded from ever badging.
  const navBadgeCount = (to) => (to === '/' ? 0 : unreadCountFor(to));

  const navLinks = [
    ...(!user || user.role !== 'consignor' ? [{ to: '/', label: 'Home' }, { to: '/cars', label: 'Vehicles' }] : []),
    ...(user && user.role === 'user' ? [{ to: '/my-bookings', label: 'My Bookings' }, { to: '/my-favorites', label: 'Favorites' }] : []),
    ...(user && user.role === 'admin' ? [{ to: '/admin', label: 'Admin Dashboard' }] : []),
    ...(user && user.role === 'consignor' ? [{ to: '/host', label: 'My Vehicles' }] : []),
    ...(!user ? [{ to: '/host/apply', label: 'List Your Car' }] : []),
    { to: '/help', label: 'Help' },
  ];

  // rd-navbar is only a hook: the homepage finds the bar by it to make it
  // translucent over its hero video (components/home/road/useHeroNav.js).
  return (
    <nav className="rd-navbar" style={{
      position: isHome ? 'fixed' : 'sticky',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 100,
      borderBottom: transparent ? 'none' : `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)'}`,
      // Frosted rather than solid, so content dissolves as it scrolls
      // under the bar instead of disappearing at a hard edge. The two
      // opacities and the reason they differ are in index.css, with the
      // colour they are an alpha of.
      background: transparent ? 'transparent' : 'var(--rd-bar)',
      backdropFilter: transparent ? 'none' : 'blur(16px) saturate(140%)',
      WebkitBackdropFilter: transparent ? 'none' : 'blur(16px) saturate(140%)',
      transition: 'background 0.25s ease, border-color 0.25s ease',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        maxWidth: '1400px',
        margin: '0 auto',
        padding: '12px 32px',
      }}>
        {/* Logo and nav links grouped together on the left (matching the
            reference template) instead of the links being centered across
            the whole bar — only the actions/CTA group sits on the right. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '68px' }}>
          <Link to={user && user.role === 'consignor' ? '/host' : '/'} style={{
            fontSize: '18px',
            fontWeight: '700',
            letterSpacing: '-0.02em',
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}>
            <span style={{ color: textColor }}>{BRAND.wordmark.lead}</span>
            {BRAND.wordmark.gap ? ' ' : ''}
            <span style={{ color: accentInk }}>{BRAND.wordmark.accent}</span>
          </Link>

          <div className="navbar-nav-links" style={{ gap: '52px', alignItems: 'center' }}>
            {navLinks.map((link) => {
              const count = navBadgeCount(link.to);
              return (
                <Link key={link.to} to={link.to} className="nav-link" style={navLinkStyle}>
                  {link.label}
                  {count > 0 && <span style={navBadgeStyle}>{count > 9 ? '9+' : count}</span>}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="navbar-auth-group" style={{ gap: '14px', alignItems: 'center' }}>
          <button onClick={toggleTheme} aria-label="Toggle theme" style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '8px',
            borderRadius: '8px',
            border: `1px solid ${btnBorder}`,
            background: btnBg,
            color: textColor,
            cursor: 'pointer',
          }}>
            <ThemeIcon dark={isDark} />
          </button>

          {/* THE BELL FOLLOWS THE PERSON, NOT THE CHROME.
              An admin reading the public site is still an admin, and this
              bar is where they will see it from — swapping only the one
              inside AdminLayout left them the old "9+" panel everywhere
              except the dashboard, which is most of the site. A renter
              and a host get the renter's bell, because what needs the
              office is none of their business. */}
          {user && (user.role === 'admin'
            ? <NeedsYouBell iconColor={textColor} btnBg={btnBg} btnBorder={btnBorder} />
            : <RenterBell iconColor={textColor} btnBg={btnBg} btnBorder={btnBorder} />
          )}

          {user ? (
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button onClick={() => setMenuOpen((v) => !v)} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '8px',
                background: btnBg,
                border: `1px solid ${btnBorder}`,
                color: textColor,
                fontSize: '13px',
                cursor: 'pointer',
              }}>
                <span style={{
                  width: '22px', height: '22px', borderRadius: '50%',
                  background: accent, color: onAccent, fontSize: '11px',
                  fontWeight: '700', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', flexShrink: 0, overflow: 'hidden',
                }}>
                  {user.image ? (
                    <img src={user.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    user.name?.charAt(0).toUpperCase()
                  )}
                </span>
                {user.name}
                <span style={{ fontSize: '10px', opacity: 0.7 }}>{menuOpen ? '▲' : '▼'}</span>
              </button>

              {menuOpen && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  minWidth: '160px',
                  background: menuBg,
                  border: `1px solid ${menuBorder}`,
                  borderRadius: '8px',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                  overflow: 'hidden',
                  zIndex: 200,
                }}>
                  <Link
                    to="/profile"
                    onClick={() => setMenuOpen(false)}
                    style={{
                      display: 'block',
                      padding: '10px 16px',
                      textDecoration: 'none',
                      fontSize: '13px',
                      color: 'var(--rd-ink)',
                      borderBottom: '1px solid var(--rd-chip)',
                    }}
                  >
                    Profile
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="dropdown-item-btn"
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 16px',
                      background: 'none',
                      border: 'none',
                      fontSize: '13px',
                      color: isDark ? '#fca5a5' : '#dc2626',
                      cursor: 'pointer',
                    }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <span className="navbar-phone" style={{ fontSize: '13.5px', color: mutedColor, whiteSpace: 'nowrap' }}>
                {BRAND.phone}
              </span>
              {/* Reserve Now leads to browsing, not registration — anyone
                  not logged in gets sent to /login the moment they actually
                  try to book a specific car (see CarDetail.jsx), and Login
                  itself links onward to Register for anyone new. Keeping a
                  plain Log In link alongside it so returning users still
                  have an obvious, low-emphasis way back in. */}
              <Link className="nav-link" to="/login" style={{
                padding: '7px 4px',
                textDecoration: 'none',
                fontSize: '13.5px',
                color: textColor,
                whiteSpace: 'nowrap',
                '--nav-hover-color': accent,
              }}>Log In</Link>
              <Link className="btn-like" to="/cars" style={{
                padding: '12px 28px',
                borderRadius: '999px',
                background: accent,
                color: onAccent,
                textDecoration: 'none',
                fontSize: '13.5px',
                fontWeight: '500',
                border: 'none',
                whiteSpace: 'nowrap',
              }}>Reserve Now</Link>
            </div>
          )}
        </div>

        <div className="navbar-mobile-toggle-group" style={{ gap: '8px' }}>
          <button
            className="navbar-mobile-theme-toggle"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: `1px solid ${btnBorder}`,
              background: btnBg,
              color: textColor,
              cursor: 'pointer',
            }}
          >
            <ThemeIcon dark={isDark} />
          </button>
          <button
            className="navbar-mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: `1px solid ${btnBorder}`,
              background: btnBg,
              color: textColor,
              fontSize: '16px',
              cursor: 'pointer',
            }}
          >
            <MenuCloseIcon active={mobileOpen} size={18} />
          </button>
        </div>
      </div>

      <div className={`navbar-mobile-menu${mobileOpen ? ' open' : ''}`} style={{
        flexDirection: 'column',
        padding: '4px 20px 16px',
        background: menuBg,
        borderTop: `1px solid ${menuBorder}`,
      }}>
        {navLinks.map((link) => {
          const count = navBadgeCount(link.to);
          return (
            <Link key={link.to} to={link.to} onClick={() => setMobileOpen(false)} style={mobileLinkStyle}>
              {link.label}
              {count > 0 && <span style={navBadgeStyle}>{count > 9 ? '9+' : count}</span>}
            </Link>
          );
        })}

        {user ? (
          <>
            <Link to="/profile" onClick={() => setMobileOpen(false)} style={mobileLinkStyle}>Profile</Link>
            <button onClick={handleLogout} className="dropdown-item-btn" style={{ ...mobileLinkStyle, background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', width: '100%', color: isDark ? '#fca5a5' : '#dc2626' }}>
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" onClick={() => setMobileOpen(false)} style={mobileLinkStyle}>Log In</Link>
            <Link to="/cars" onClick={() => setMobileOpen(false)} style={{ ...mobileLinkStyle, color: goldInk(isDark), fontWeight: '600' }}>Reserve Now</Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
