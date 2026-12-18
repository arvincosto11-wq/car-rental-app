// Scrolling to a section from a button, clear of the navbar.
//
// The focus (when there is one) waits for the scroll to land: focusing
// mid-scroll stops a smooth scroll short in Chrome, which once left the
// dates hidden under the bar. The timer covers browsers without scrollend.
const NAV_CLEARANCE = 96;

export function goTo(id, { focusId, reduced } = {}) {
  const target = document.getElementById(id);
  if (!target) return;
  const top = target.getBoundingClientRect().top + window.scrollY - NAV_CLEARANCE;
  const focus = () => focusId && document.getElementById(focusId)?.focus({ preventScroll: true });
  if (reduced) {
    window.scrollTo(0, top);
    focus();
    return;
  }
  let done = false;
  const land = () => {
    if (done) return;
    done = true;
    window.removeEventListener('scrollend', land);
    focus();
  };
  window.addEventListener('scrollend', land);
  setTimeout(land, 1500);
  window.scrollTo({ top, behavior: 'smooth' });
}

// "Find a vehicle": to the search, with the cursor in Pick-up date — the
// first thing somebody has to decide.
export const goToSearch = (reduced) => goTo('search', { focusId: 'home-pickup-date', reduced });
