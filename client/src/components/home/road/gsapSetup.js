// GSAP for the "Real road" homepage: registered once, here, and imported
// from here by every section, so no component registers a plugin twice
// and no section reaches for a plugin nobody registered.
//
// Every plugin below has been free since GSAP 3.13. useGSAP is registered
// too: it is what ties each section's animations to a scope ref and
// reverts all of them — ScrollTriggers, pins, SplitText — when the section
// unmounts or its data changes.
//
// The homepage animates with GSAP ONLY. The rest of the app keeps
// `motion`; the two never touch the same element.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { CustomEase } from 'gsap/CustomEase';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, Draggable, InertiaPlugin, CustomEase);

// The motion system's one curve, cubic-bezier(.22,1,.36,1), as a GSAP ease,
// so a GSAP tween and a CSS transition on the same page end the same way.
// The same value is --rd-ease in index.css.
CustomEase.create('rd', 'M0,0 C0.22,1 0.36,1 1,1');
export const EASE = 'rd';

// The motion tokens, in seconds, for GSAP. The CSS has them in ms as
// --rr-snappy and so on.
export const T = { snappy: 0.16, smooth: 0.28, slow: 0.38, story: 0.7, stagger: 0.045 };

// Phones and reduced motion, as gsap.matchMedia conditions. Desktop is
// over 760px, the reference's breakpoint.
export const MM = {
  wide: '(min-width: 761px)',
  narrow: '(max-width: 760px)',
  motion: '(prefers-reduced-motion: no-preference)',
  hover: '(hover: hover) and (pointer: fine)',
};

export { gsap, ScrollTrigger, SplitText, Draggable, useGSAP };
