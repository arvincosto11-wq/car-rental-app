// The desert the hero sits beside.
//
// Drawn rather than photographed, for a reason that is not taste: we have
// no photographs. The vehicles in the system carry test images and the old
// banner was deleted because it showed the previous owner's logo and a
// volcano in the Philippines. An illustration is honest about being an
// illustration; a stock photograph of somebody else's car in somebody
// else's desert is not.
//
// Its colours are tints, not tokens. They belong to this picture and are
// not part of the palette — nothing else in the system should reach for a
// mesa brown. The two sets below are the light and dark comps as drawn.
//
// The two vehicles are a CR-V and a Wrangler, which are vehicles we
// actually have.
const SCENE = {
  light: {
    sky: '#f6e3bd',
    sun: '#f2c777',
    farMesa: '#e9c9a2',
    nearMesa: '#d8b284',
    ground: '#cda070',
    roadLine: '#f6e3bd',
    suv: '#527c4b',
    wrangler: '#d0c9bd',
    glass: '#f6e3bd',
    tyre: '#2a2118',
    hub: '#f6e3bd',
    rim: '#cda070',
    shadow: '#2a2118',
  },
  dark: {
    sky: '#2a2218',
    sun: '#7d6636',
    farMesa: '#3a2f22',
    nearMesa: '#4a3b28',
    ground: '#54432c',
    roadLine: '#2a2218',
    suv: '#759e65',
    wrangler: '#464138',
    glass: '#f3e9d6',
    tyre: '#2a2118',
    hub: '#f3e9d6',
    rim: '#54432c',
    shadow: '#2a2118',
  },
};

// One vehicle, squashed slightly taller than the path data so the two read
// as different shapes at a glance rather than the same body twice.
const Vehicle = ({ body, roof, cab, c, width, height, style }) => (
  <svg width={width} height={height} viewBox="0 0 180 76" aria-hidden="true" style={{ display: 'block', position: 'absolute', ...style }}>
    <g transform="translate(0 58) scale(1 1.38) translate(0 -58)">
      <path d={body} fill={c.body} />
      <path d={roof} fill={c.glass} />
      <path d={cab} fill={c.glass} />
    </g>
    {[c.frontAxle, c.rearAxle].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy="58" r={c.tyreR} fill={c.rim} />
        <circle cx={cx} cy="58" r={c.tyreR * 0.79} fill={c.tyre} />
        <circle cx={cx} cy="58" r={c.tyreR * 0.33} fill={c.hub} />
      </g>
    ))}
    <path d="M2 70 H178" stroke={c.shadow} strokeOpacity=".25" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

// height comes from the stylesheet, not from here. It used to be an inline
// style, which beats a class rule — so the phone override that shrinks this
// to 210px never applied and a 420px picture pushed the search card off the
// screen.
const DesertScene = ({ isDark, className = '', radius = 28 }) => {
  const s = isDark ? SCENE.dark : SCENE.light;

  return (
    <div
      role="img"
      aria-label="Illustration: desert mesas with two vehicles parked on a road"
      className={className}
      style={{ position: 'relative', width: '100%', borderRadius: `${radius}px`, overflow: 'hidden' }}
    >
      <svg viewBox="0 0 600 420" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
        <rect width="600" height="420" fill={s.sky} />
        <circle cx="430" cy="130" r="58" fill={s.sun} />
        <path d="M0 250 L40 250 L60 200 L150 200 L170 250 L260 250 L285 225 L370 225 L390 250 L600 250 L600 420 L0 420Z" fill={s.farMesa} />
        <path d="M0 300 L90 300 L110 262 L210 262 L228 300 L360 300 L378 270 L470 270 L490 300 L600 300 L600 420 L0 420Z" fill={s.nearMesa} />
        <rect y="330" width="600" height="90" fill={s.ground} />
        <path d="M0 392 H600" stroke={s.roadLine} strokeWidth="3" strokeDasharray="26 18" strokeOpacity=".7" />
      </svg>

      <Vehicle
        width={200}
        height={84}
        style={{ left: '44px', bottom: '46px' }}
        body="M6 58 L6 46 C6 43 8 42 11 41 L36 38 L50 24 C52 22 55 21 58 21 L118 21 C124 21 128 23 132 28 L158 38 C165 40 170 43 170 48 L170 58 Z"
        roof="M54 37 L62 26 L84 26 L84 37 Z"
        cab="M90 26 L116 26 C120 26 122 28 125 32 L130 37 L90 37 Z"
        c={{ ...s, body: s.suv, frontAxle: 36, rearAxle: 140, tyreR: 14 }}
      />

      <Vehicle
        width={190}
        height={80}
        style={{ right: '50px', bottom: '34px' }}
        body="M10 58 L10 38 C10 36 12 35 14 35 L24 35 L26 24 L28 22 L108 22 L112 24 L114 35 L160 35 C163 35 166 37 166 40 L166 58 Z"
        roof="M30 33 L32 25 L66 25 L66 33 Z"
        cab="M72 25 L106 25 L108 33 L72 33 Z"
        c={{ ...s, body: s.wrangler, frontAxle: 38, rearAxle: 138, tyreR: 15.5 }}
      />
    </div>
  );
};

export default DesertScene;
