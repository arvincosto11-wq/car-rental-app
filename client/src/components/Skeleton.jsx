// Shimmering placeholder block used while data is loading.
// No isDark any more: the tokens know which theme they are in, and the
// greys below were the last of the old palette in a loading state —
// they survived the repaint because they live inside a gradient string
// rather than in an isDark ternary, so nothing matched them. Callers may
// still pass isDark; it goes nowhere and harms nothing.
const Skeleton = ({ width = '100%', height = '16px', radius = '6px', style = {} }) => (
  <div
    className="skeleton"
    style={{
      width,
      height,
      borderRadius: radius,
      background: 'linear-gradient(90deg, var(--rd-sunk) 25%, var(--rd-chip) 37%, var(--rd-sunk) 63%)',
      backgroundSize: '400% 100%',
      ...style,
    }}
  />
);

// Shared placeholder shape for a booking-style list row (thumbnail + a
// couple of text lines), used by My Bookings, Rate My Bookings, Rate
// Clients, and the consignor booking list while data is loading.
export const SkeletonListCard = ({ isDark, count = 3 }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        style={{
          display: 'flex', gap: '16px', alignItems: 'center', padding: '16px',
          border: '1px solid var(--rd-line)', borderRadius: '12px',
          background: 'var(--rd-surface)',
        }}
      >
        <Skeleton width="100px" height="70px" radius="8px" isDark={isDark} style={{ flexShrink: 0 }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Skeleton width="35%" height="11px" isDark={isDark} />
          <Skeleton width="65%" height="16px" isDark={isDark} />
          <Skeleton width="45%" height="11px" isDark={isDark} />
        </div>
      </div>
    ))}
  </div>
);

// Placeholder shape for a table's body rows, used by admin list pages.
export const SkeletonTableRows = ({ isDark, rows = 5, columns = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, r) => (
      <tr key={r}>
        {Array.from({ length: columns }).map((_, c) => (
          <td key={c} style={{ padding: '12px 16px' }}>
            <Skeleton height="14px" width={c === 0 ? '80%' : '60%'} isDark={isDark} />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export default Skeleton;
