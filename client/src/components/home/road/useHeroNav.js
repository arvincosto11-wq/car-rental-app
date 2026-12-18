import { useEffect } from 'react';
import { ScrollTrigger } from './gsapSetup';

// The navbar over the hero, on the homepage only.
//
// Navbar.jsx is not changed beyond the one class name it carries
// (rd-navbar) so it can be found. Its links, its menus and what they do
// stay its own. This adds two classes to it from outside:
//
//   rd-nav-over  while the hero video is in view: translucent and dark,
//                with white lettering, so it reads over the picture.
//   rd-nav-hide  scrolling down past 500px: it slides away, and comes back
//                the moment somebody scrolls up.
//
// Both come off when the homepage unmounts, so no other page ever sees
// them. The hide is the one raw scroll listener on the page, passive, as
// the brief allows; it never hides the bar while one of its menus is open.
const HIDE_AFTER = 500;

export default function useHeroNav(heroSelector) {
  useEffect(() => {
    const nav = document.querySelector('.rd-navbar');
    const hero = document.querySelector(heroSelector);
    if (!nav || !hero) return undefined;

    const over = ScrollTrigger.create({
      trigger: hero,
      start: 'top bottom',
      end: '70% top',
      toggleClass: { targets: nav, className: 'rd-nav-over' },
    });

    let last = window.scrollY;
    // Only a real move changes anything: browsers send a second scroll
    // event at the same position (after a smooth scroll lands, or when
    // ScrollTrigger re-measures), and "not further down" is not "up".
    const onScroll = () => {
      const y = window.scrollY;
      if (y === last) return;
      const menuOpen = nav.querySelector('.navbar-mobile-menu.open');
      if (y > last && y > HIDE_AFTER && !menuOpen) nav.classList.add('rd-nav-hide');
      else if (y < last || y <= HIDE_AFTER) nav.classList.remove('rd-nav-hide');
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      over.kill();
      window.removeEventListener('scroll', onScroll);
      nav.classList.remove('rd-nav-over', 'rd-nav-hide');
    };
  }, [heroSelector]);
}
