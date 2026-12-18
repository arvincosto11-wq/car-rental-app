// The line icons the chosen homepage design draws, path for path.
//
// A separate set from desertIcons.jsx rather than additions to it: these
// are the reference's own drawings (a 24-unit grid, 1.8 stroke), and the
// older set is what HomeFooter and the parked sections were drawn with.
// Mixing the two in one picture is how a page ends up with two weights of
// line in one row of chips.
const PATHS = {
  star: null, // filled; drawn below
  shield: ['M12 3l7 3v5c0 4.5-3 8.2-7 9.5C8 19.2 5 15.5 5 11V6z', 'M9 12l2 2 4-4'],
  receipt: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6M9 12h6'],
  clock: null, // has a circle; drawn below
  pin: ['M12 21s-6-5.4-6-11a6 6 0 1 1 12 0c0 5.6-6 11-6 11z'],
  search: ['M20 20l-4.2-4.2'],
  pause: ['M9 6v12M15 6v12'],
  play: ['M8 5.5v13l10.5-6.5z'],
  plus: ['M12 5v14M5 12h14'],
  prev: ['M15 6l-6 6 6 6'],
  next: ['M9 6l6 6-6 6'],
};

const STAR = 'M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z';

export default function DdIcon({ name, size = 20, className = '' }) {
  const cls = `dd-ico ${className}`.trim();
  const box = { width: size, height: size };
  if (name === 'star') {
    return (
      <svg className={cls} style={box} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={STAR} fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg className={cls} style={box} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {name === 'clock' && <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>}
      {name === 'pin' && <circle cx="12" cy="10" r="2.2" />}
      {name === 'search' && <circle cx="11" cy="11" r="6.5" />}
      {(PATHS[name] || []).map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
