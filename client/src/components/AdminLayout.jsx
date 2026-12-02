import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { GOLD, GOLD_DARK, GOLD_TINT, GOLD_TINT_DARK, ON_GOLD, goldInk} from '../theme';
// The admin bell is a different component from the renter's, because it
// answers a different question: what is waiting on the office, rather
// than what has happened to one booking. The renter's is RenterBell,
// which is a way to their notifications page rather than a panel.
import NeedsYouBell from './NeedsYouBell';
import { MenuCloseIcon } from './AnimatedStateIcons';
import useAdminPendingCounts from '../hooks/useAdminPendingCounts';
import { SunGlyph, MoonGlyph } from './Glyphs';
import { BRAND } from '../brand';

// Small line icons for the sidebar nav — hand-drawn inline SVGs (same
// approach as FlowButton's arrow) rather than pulling in an icon library
// for a handful of simple glyphs.
// "Admin" -> A, "Maria Santos" -> MS. Kept identical to the rule on the
// Account Settings page: two screens showing different initials for one
// person would look like two accounts.
const initialsOf = (name) => {
  const words = String(name || 'Admin').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'A';
  return ((words[0][0] || '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
};

const NavIcon = ({ children }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    {children}
  </svg>
);
const DashboardIcon = () => <NavIcon><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></NavIcon>;
const AnalyticsIcon = () => <NavIcon><line x1="4" y1="20" x2="4" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="20" y1="20" x2="20" y2="14" /></NavIcon>;
const AddVehicleIcon = () => <NavIcon><circle cx="12" cy="12" r="9" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></NavIcon>;
const CarIcon = () => <NavIcon><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11" /><rect x="3" y="11" width="18" height="6" rx="2" /><circle cx="7.5" cy="17" r="1.3" /><circle cx="16.5" cy="17" r="1.3" /></NavIcon>;
const GpsIcon = () => <NavIcon><path d="M12 21s7-6.4 7-12a7 7 0 0 0-14 0c0 5.6 7 12 7 12z" /><circle cx="12" cy="9" r="2.5" /></NavIcon>;
const BookingsIcon = () => <NavIcon><rect x="3" y="4" width="18" height="17" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="16" y1="2" x2="16" y2="6" /></NavIcon>;
const ClientsIcon = () => <NavIcon><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17.5" cy="9" r="2.3" /><path d="M15.5 14.3c2.3.5 3.8 2.6 3.8 5.7" /></NavIcon>;
const ConsignmentsIcon = () => <NavIcon><path d="M3 12l3-7h12l3 7" /><path d="M3 12v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6" /><path d="M3 12h5l1 3h6l1-3h5" /></NavIcon>;
const AvailabilityIcon = () => <NavIcon><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" /></NavIcon>;
const AppointmentIcon = () => <NavIcon><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="m9 15 2 2 4-4" /></NavIcon>;
const BrandIcon = () => <NavIcon><path d="M4 7h16" /><path d="M7 7v12" /><path d="M12 7v12" /><path d="M17 7v12" /><path d="M4 4h16" /></NavIcon>;
const LocationIcon = () => <NavIcon><path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2.4" /></NavIcon>;
const DeliveryIcon = () => <NavIcon><path d="M3 16V7h11v9" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></NavIcon>;
const ReviewsIcon = () => <NavIcon><polygon points="12 2 15 9 22 9.5 16.5 14.3 18.3 21 12 17.2 5.7 21 7.5 14.3 2 9.5 9 9" /></NavIcon>;
const ClientRatingsIcon = () => <NavIcon><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6h.8" /><polygon points="17 12 18.6 15.2 22 15.7 19.5 18.1 20.1 21.5 17 19.9 13.9 21.5 14.5 18.1 12 15.7 15.4 15.2" /></NavIcon>;
const AccountIcon = () => <NavIcon><circle cx="12" cy="8" r="4" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></NavIcon>;
const DriverIcon = () => <NavIcon><circle cx="12" cy="7" r="3.2" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /><path d="M8.5 13.5 12 17l3.5-3.5" /></NavIcon>;
const PickupIcon = () => <NavIcon><path d="M15 7h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2" /><rect x="9" y="3" width="6" height="5" rx="1.5" /><polyline points="9 13 11 15 15 11" /></NavIcon>;
const ExpiringDocsIcon = () => <NavIcon><path d="M6 2h9l4 4v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" /><path d="M14 2v5h5" /><line x1="12" y1="12" x2="12" y2="16" /><line x1="12" y1="18.5" x2="12" y2="18.5" /></NavIcon>;

const AdminLayout = ({ children, activePage }) => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { counts } = useAdminPendingCounts();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  const s = {
    // --rd-app-bg, not --rd-sunk. The sweep maps the near-white this
    // used to the colour of a well sunk INTO a card, which is right
    // everywhere except under everything: a ground is not a well, and
    // the sidebar and topbar on it would have had nothing to stand out
    // against. Same correction the car page needed.
    page: { minHeight: '100vh', background: 'var(--rd-app-bg)' },
    topbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 32px', background: 'var(--rd-surface)', borderBottom: '1px solid var(--rd-line)' },
    topRight: { display: 'flex', alignItems: 'center', gap: '12px' },
    welcome: { fontSize: '13px', color: 'var(--rd-ink-muted)' },
    toggleBtn: { padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--rd-line-strong)', background: 'var(--rd-sunk)', color: 'var(--rd-ink)', fontSize: '16px', cursor: 'pointer' },
    logoutBtn: { padding: '7px 16px', background: isDark ? GOLD_DARK : GOLD, color: ON_GOLD, border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer' },
    layout: { display: 'grid', gridTemplateColumns: '180px 1fr' },
    sidebar: { background: 'var(--rd-surface)', borderRight: '1px solid var(--rd-line)', padding: '24px 0', minHeight: 'calc(100vh - 45px)' },
    avatarImg: { width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' },
    avatar: { width: '48px', height: '48px', overflow: 'hidden', borderRadius: '50%', background: isDark ? GOLD_DARK : GOLD, color: ON_GOLD, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: '600', margin: '0 auto 8px' },
    adminName: { textAlign: 'center', fontSize: '13px', fontWeight: '600', color: 'var(--rd-ink)', marginBottom: '24px' },
    sideNav: { display: 'flex', flexDirection: 'column', padding: '0 12px' },
    sideGroup: { display: 'flex', flexDirection: 'column', gap: '2px' },
    // Every group after the first gets a divider line above it — the first
    // group sits right under the admin name/avatar, which already reads as
    // a natural break, so it doesn't need one too.
    sideGroupSpacer: (first) => ({
      marginTop: first ? 0 : '18px', paddingTop: first ? 0 : '16px',
      borderTop: first ? 'none' : '1px solid var(--rd-line)',
    }),
    sideGroupLabel: {
      fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase',
      color: 'var(--rd-ink-faint)', padding: '0 14px', marginBottom: '6px',
    },
    sideItem: { display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 14px', borderRadius: '10px', fontSize: '13px', color: 'var(--rd-ink-muted)', textDecoration: 'none' },
    sideItemActive: { background: isDark ? GOLD_TINT_DARK : GOLD_TINT, color: goldInk(isDark), fontWeight: '600' },
    sideItemLabel: { flex: 1 },
    sideDot: { width: '8px', height: '8px', borderRadius: '50%', background: '#dc2626', flexShrink: 0 },
  };

  const sideGroups = [
    {
      label: 'Core', links: [
        { to: '/admin', label: 'Dashboard', Icon: DashboardIcon },
        { to: '/admin/analytics', label: 'Analytics', Icon: AnalyticsIcon },
        { to: '/admin/manage-bookings', label: 'Manage Bookings', Icon: BookingsIcon },
        { to: '/admin/pickups', label: 'Pickup Desk', Icon: PickupIcon },
      ],
    },
    {
      label: 'Vehicles', links: [
        { to: '/admin/add-car', label: 'Add Vehicle', Icon: AddVehicleIcon },
        { to: '/admin/manage-cars', label: 'Manage Cars', Icon: CarIcon },
        { to: '/admin/gps-tracking', label: 'GPS Tracking', Icon: GpsIcon },
        { to: '/admin/availability-requests', label: 'Availability Requests', Icon: AvailabilityIcon },
      ],
    },
    {
      label: 'Operations', links: [
        { to: '/admin/manage-clients', label: 'Manage Clients', Icon: ClientsIcon },
        { to: '/admin/rate-clients', label: 'Client Ratings', Icon: ClientRatingsIcon },
        { to: '/admin/manage-consignments', label: 'Hosts', Icon: ConsignmentsIcon },
        { to: '/admin/appointments', label: 'Appointments', Icon: AppointmentIcon },
        { to: '/admin/drivers', label: 'Drivers', Icon: DriverIcon },
        { to: '/admin/manage-reviews', label: 'Manage Reviews', Icon: ReviewsIcon },
        { to: '/admin/expiring-documents', label: 'Expiring Documents', Icon: ExpiringDocsIcon },
        { to: '/admin/locations', label: 'Locations', Icon: LocationIcon },
        { to: '/admin/delivery', label: 'Delivery', Icon: DeliveryIcon },
      ],
    },
    {
      label: 'You', links: [
        { to: '/admin/brand', label: 'Brand', Icon: BrandIcon },
        { to: '/admin/account', label: 'Account Settings', Icon: AccountIcon },
      ],
    },
  ];

  return (
    <div style={s.page}>
      <div style={s.topbar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            className="admin-mobile-toggle"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle menu"
            style={{ alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '8px', border: '1px solid var(--rd-line-strong)', background: 'var(--rd-sunk)', color: 'var(--rd-ink)', fontSize: '15px', cursor: 'pointer' }}
          >
            <MenuCloseIcon active={sidebarOpen} size={16} />
          </button>
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: '600', color: 'var(--rd-ink)' }}>
            <img src={BRAND.logo} alt="" style={{ width: '28px', height: '28px', borderRadius: '50%' }} />
            {BRAND.adminTitle}
          </span>
        </div>
        <div style={s.topRight}>
          <span className="admin-welcome-text" style={s.welcome}>Welcome, {user?.name}</span>
          <NeedsYouBell
            iconColor={'var(--rd-ink)'}
            btnBg={'var(--rd-sunk)'}
            btnBorder={'var(--rd-line-strong)'}
          />
          <button style={s.toggleBtn} onClick={toggleTheme} aria-label="Toggle theme">{isDark ? <SunGlyph size={16} /> : <MoonGlyph size={16} />}</button>
          <button style={s.logoutBtn} onClick={handleLogout}>Logout</button>
        </div>
      </div>
      <div className="admin-layout" style={s.layout}>
        <div className={`admin-sidebar${sidebarOpen ? ' open' : ''}`} style={s.sidebar}>
          {/* The photo once there is one, the initials until then — the
              same two states Account Settings shows. Initials are the
              first and last words, so "Maria Santos" reads MS rather
              than one lonely letter. */}
          <div style={s.avatar}>
            {user?.image
              ? <img src={user.image} alt="" style={s.avatarImg} />
              : initialsOf(user?.name)}
          </div>
          <div style={s.adminName}>{user?.name}</div>
          <nav style={s.sideNav}>
            {sideGroups.map((group, gi) => (
              <div key={group.label} style={s.sideGroupSpacer(gi === 0)}>
                <div style={s.sideGroupLabel}>{group.label}</div>
                <div style={s.sideGroup}>
                  {group.links.map((link) => {
                    const count = counts[link.to] || 0;
                    const Icon = link.Icon;
                    return (
                      <Link
                        key={link.to}
                        to={link.to}
                        onClick={() => setSidebarOpen(false)}
                        className={`admin-side-item${activePage === link.label ? ' is-active' : ''}`}
                        style={activePage === link.label ? { ...s.sideItem, ...s.sideItemActive } : s.sideItem}
                      >
                        <Icon />
                        <span style={s.sideItemLabel}>{link.label}</span>
                        {count > 0 && <span className="pending-dot" style={s.sideDot} title={`${count} needs attention`} />}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
        <div style={{ padding: '28px 32px', minWidth: 0 }}>{children}</div>
      </div>
    </div>
  );
};

export default AdminLayout;