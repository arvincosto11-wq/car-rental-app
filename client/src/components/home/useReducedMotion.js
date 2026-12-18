import { useEffect, useState } from 'react';

// Whether somebody has asked their system for less motion, kept current if
// they change it with the page open.
//
// The stylesheet already switches every animation and transition off for
// them (the reduced-motion block under .rd-home in index.css). This is for
// the motion that lives in JavaScript instead — the pointer parallax, the
// word-by-word statement, the road line, the sunset glow — which no
// stylesheet rule can reach.
const QUERY = '(prefers-reduced-motion: reduce)';

const read = () => typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches;

export default function useReducedMotion() {
  const [reduced, setReduced] = useState(read);
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return undefined;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}
