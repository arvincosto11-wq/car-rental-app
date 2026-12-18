// One scroll listener for the whole homepage.
//
// The statement lighting word by word and the road line filling under the
// steps both depend on scroll position. Each with its own listener would
// mean two handlers measuring the page on every scroll event, which fires
// far more often than the screen redraws. This is one passive listener
// that does nothing but ask for a frame, and on that frame everything that
// subscribed is told the scroll position and the viewport height once.
//
//   const loop = createScrollLoop();
//   const stop = loop.subscribe((y, vh) => { ... });   // returns unsubscribe
//   loop.start(); ... loop.stop();
//
// A subscriber is also run once as soon as it subscribes, so a section
// that mounts halfway down the page draws its correct state without
// waiting for somebody to scroll.

export function createScrollLoop() {
  const subscribers = new Set();
  let ticking = false;
  let running = false;

  const frame = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    subscribers.forEach((fn) => fn(y, vh));
  };

  const request = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(frame);
  };

  return {
    subscribe(fn) {
      subscribers.add(fn);
      requestAnimationFrame(() => {
        if (subscribers.has(fn)) fn(window.scrollY, window.innerHeight);
      });
      return () => subscribers.delete(fn);
    },
    start() {
      if (running) return;
      running = true;
      window.addEventListener('scroll', request, { passive: true });
      window.addEventListener('resize', request);
    },
    stop() {
      running = false;
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
    },
  };
}
