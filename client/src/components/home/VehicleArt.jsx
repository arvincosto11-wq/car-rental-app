// The three vehicles the homepage draws: a sedan, an SUV and a 4x4.
//
// Copied path for path from the chosen design
// (design/landing/rentdrive-home-reference.html), not redrawn. They appear
// in four places — on the road in the hero, as the stand-in on a vehicle
// card with no photograph, and driving across the final band — and every
// one of them is this file, so the drawing cannot drift between them.
//
// Colours are the picture's own tints (--rd-scene-*, on .rd-home in
// index.css), not palette tokens: nothing else in the system should reach
// for a body-panel grey-blue.
//
// The keys are the design's own: civic, crv and wr. They name the drawing,
// not a vehicle we sell — a Honda Accord on the books is drawn as "civic"
// because it is a sedan, not because it is a Civic.

// Each wheel's five spokes, as the design wrote them. Kept literal rather
// than worked out with sin and cos: the design rounded them its own way
// ("-5.49" where arithmetic says -5.50) and the brief is to copy.
const WHEEL = {
  civic: {
    r: 17, rim: 10.2, hub: 3.4,
    spokes: ['l9.35 0.00', 'l2.89 8.89', 'l-7.56 5.50', 'l-7.56 -5.49', 'l2.89 -8.89'],
  },
  crv: {
    r: 19, rim: 11.4, hub: 3.8,
    spokes: ['l10.45 0.00', 'l3.23 9.94', 'l-8.45 6.14', 'l-8.45 -6.14', 'l3.23 -9.94'],
  },
  wr: {
    r: 21, rim: 12.6, hub: 4.2,
    spokes: ['l11.55 0.00', 'l3.57 10.98', 'l-9.34 6.79', 'l-9.34 -6.79', 'l3.57 -10.99'],
  },
};

const BODY = {
  civic: {
    beam: { points: '246,66 410,40 410,108 246,75', lift: 5 },
    shell: 'M14 80 C14 70 18 66 28 64 L70 58 L98 36 C104 31 110 29 118 29 L166 29 C176 29 184 32 192 38 L214 56 L238 62 C246 64 250 68 250 76 L250 82 C250 86 247 88 243 88 L216 88 A20 20 0 0 0 176 88 L82 88 A20 20 0 0 0 42 88 L20 88 C16 88 14 85 14 82 Z',
    glass: [
      'M80 57 L102 38 C106 35 110 34 116 34 L136 34 L136 57 Z',
      'M142 34 L166 34 C173 34 179 36 185 41 L203 57 L142 57 Z',
    ],
    doors: 'M139 60 V86 M118 64 h10 M168 64 h10',
    lamp: 'M236 65 L248 68 L248 74 L236 72 Z',
    tail: 'M15 69 L24 67 L24 74 L15 75 Z',
    axles: [62, 196],
  },
  crv: {
    beam: { points: '246,58 410,32 410,100 246,67', lift: 3 },
    shell: 'M14 84 L14 52 C14 46 18 42 24 41 L44 40 L64 20 C68 16 72 14 78 14 L172 14 C180 14 186 17 190 22 L210 44 L240 52 C247 54 250 58 250 64 L250 82 C250 86 247 88 243 88 L215 88 A22 22 0 0 0 173 88 L85 88 A22 22 0 0 0 43 88 L20 88 C16 88 14 87 14 84 Z',
    glass: [
      'M50 44 L68 24 C70 21 73 20 77 20 L110 20 L110 44 Z',
      'M116 20 L150 20 L150 44 L116 44 Z',
      'M156 20 L172 20 C177 20 181 22 184 26 L200 44 L156 44 Z',
    ],
    doors: 'M113 48 V86 M153 48 V86 M92 54 h10 M132 54 h10',
    lamp: 'M237 55 L248 58 L248 66 L237 64 Z',
    tail: 'M14 50 L22 50 L22 60 L14 60 Z',
    axles: [64, 194],
  },
  wr: {
    beam: { points: '243,48 410,22 410,92 243,56', lift: 1 },
    shell: 'M12 82 L12 44 C12 40 14 38 18 38 L30 38 L34 16 C35 13 37 12 40 12 L150 12 C153 12 155 13 156 16 L162 38 L232 40 C238 40 242 42 244 46 L248 56 L248 80 C248 85 245 88 240 88 L219 88 A23 23 0 0 0 173 88 L89 88 A23 23 0 0 0 43 88 L18 88 C14 88 12 86 12 82 Z',
    glass: [
      'M38 18 L74 18 L74 36 L36 36 Z',
      'M80 18 L114 18 L114 36 L80 36 Z',
      'M120 18 L150 18 L156 36 L120 36 Z',
    ],
    doors: 'M77 40 V86 M117 40 V86 M92 46 h12 M132 46 h12',
    lamp: 'M238 46 A5 5 0 1 1 238 56 A5 5 0 1 1 238 46 Z',
    tail: 'M12 46 L19 46 L19 56 L12 56 Z',
    axles: [66, 196],
  },
};

// Which category gets which drawing lives in homeRules.js.

function Wheel({ kind, cx }) {
  const w = WHEEL[kind];
  return (
    <g className="dd-wheel">
      <circle cx={cx} cy="88" r={w.r} fill="var(--rd-scene-cl)" />
      <circle cx={cx} cy="88" r={w.rim} fill="var(--rd-scene-rim)" />
      <g stroke="var(--rd-scene-cl)" strokeWidth="2.2" strokeLinecap="round">
        {w.spokes.map((d) => <path key={d} d={`M${cx} 88 ${d}`} />)}
      </g>
      <circle cx={cx} cy="88" r={w.hub} fill="var(--rd-scene-cl)" />
    </g>
  );
}

// The drawing itself, as an SVG group, for placing inside a larger SVG.
export function VehicleGroup({ kind }) {
  const b = BODY[kind] || BODY.crv;
  const k = BODY[kind] ? kind : 'crv';
  return (
    <g className={`dd-veh dd-v-${k}`}>
      <ellipse className="dd-v-sh" cx="130" cy="111" rx="118" ry="5" />
      <polygon className="dd-beam" points={b.beam.points} transform={`translate(0 ${b.beam.lift})`} />
      <g transform={`translate(0 ${b.beam.lift})`}>
        <path className="dd-v-b" d={b.shell} />
        {b.glass.map((d) => <path key={d} className="dd-v-g" d={d} />)}
        <path className="dd-v-d" d={b.doors} />
        <path className="dd-v-l" d={b.lamp} />
        <path className="dd-v-t" d={b.tail} />
        {b.axles.map((cx) => <Wheel key={cx} kind={k} cx={cx} />)}
      </g>
    </g>
  );
}

// The drawing as a standalone picture: the card stand-in and the band.
export function VehicleSvg({ kind, className = '' }) {
  return (
    <svg className={`dd-vsvg ${className}`.trim()} viewBox="-6 0 272 118" aria-hidden="true" focusable="false">
      <VehicleGroup kind={kind} />
    </svg>
  );
}
