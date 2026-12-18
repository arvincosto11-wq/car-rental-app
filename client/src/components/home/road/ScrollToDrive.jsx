import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, EASE, MM } from './gsapSetup';
import { videoSrc, poster } from './media';

// "Scroll to drive": three screens tall, with a full-screen clip over a
// car's hood held in place while you scroll through it. Scrolling moves
// the clip — forward when you scroll down, back when you scroll up — and
// walks through the three steps of renting, one at a time over the road.
//
// SMOOTH SCRUBBING. A video cannot seek to a new frame while it is still
// finding the last one; asking it to anyway queues the seeks up and the
// picture lurches. So it seeks only once the previous seek has landed
// ("seeked"), and then to wherever the scroll is by now.
//
// THE CLIP IS NOT LOADED UNTIL IT IS NEARLY NEEDED: no src at all until the
// section is within one screen. It is 3 to 9 MB, and most of the people
// who open the homepage never scroll this far.
//
// Under reduced motion none of this happens: the poster stands still and
// the steps are a plain list.
//
// The steps are three of the four from the homepage's how-it-works copy —
// "Book and pay by card" is said by the promise line and the questions,
// and three is what fits over the road.

const ScrollToDrive = ({ steps }) => {
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const [src, setSrc] = useState(null);
  // The poster too waits until the section is near: it is 180 KB the first
  // screen does not need. Under reduced motion it is the whole picture.
  const [still, setStill] = useState(null);

  useGSAP(() => {
    const root = rootRef.current;
    const video = videoRef.current;
    const items = [...root.querySelectorAll('.rr-st3')];
    ScrollTrigger.create({
      trigger: root,
      start: 'top bottom+=100%',
      once: true,
      onEnter: () => setStill(poster('hood')),
    });

    const mm = gsap.matchMedia();

    mm.add(MM.motion, () => {
      // Load it a screen early.
      ScrollTrigger.create({
        trigger: root,
        start: 'top bottom+=100%',
        once: true,
        onEnter: () => setSrc(videoSrc('hood-scrub')),
      });

      let duration = 0;
      let want = 0;
      let busy = false;
      const seek = () => {
        if (busy || !duration) return;
        busy = true;
        video.currentTime = Math.min(duration - 0.05, want * duration);
      };
      const onSeeked = () => {
        busy = false;
        if (Math.abs(video.currentTime - want * duration) > 0.04) seek();
      };
      const onMeta = () => { duration = video.duration || 0; seek(); };
      video.addEventListener('seeked', onSeeked);
      video.addEventListener('loadedmetadata', onMeta);
      if (video.readyState >= 1) onMeta();

      const bar = root.querySelector('.rr-bar i');
      let shownStep = -1;
      ScrollTrigger.create({
        trigger: root,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (s) => {
          want = s.progress;
          seek();
          gsap.set(bar, { scaleX: s.progress });
          const k = Math.min(items.length - 1, Math.floor(s.progress * items.length));
          if (k === shownStep) return;
          shownStep = k;
          items.forEach((el, i) => gsap.to(el, {
            opacity: i === k ? 1 : 0,
            y: i === k ? 0 : (i < k ? -24 : 24),
            duration: 0.5, ease: EASE, overwrite: true,
          }));
        },
      });

      // The frame opens from a rounded inset as the section arrives.
      gsap.fromTo(root.querySelector('.rr-frame'),
        { clipPath: 'inset(10% 6% 10% 6% round 40px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
          scrollTrigger: { trigger: root, start: 'top bottom', end: 'top top', scrub: true } });

      return () => {
        video.removeEventListener('seeked', onSeeked);
        video.removeEventListener('loadedmetadata', onMeta);
      };
    });
  }, { scope: rootRef });

  return (
    <section className="rr-ride" id="ride" aria-labelledby="home-steps" ref={rootRef}>
      <div className="rr-stick">
        <div className="rr-frame">
          <video
            ref={videoRef}
            src={src || undefined}
            poster={still || undefined}
            muted
            playsInline
            // Nothing until the src is set; then the whole clip, because a
            // scrub needs every frame within reach.
            preload={src ? 'auto' : 'none'}
            aria-hidden="true"
          />
          <span className="rr-sc" />
        </div>
        <p className="rr-lab" aria-hidden="true"><span>Scroll to drive</span><span className="rr-bar"><i /></span></p>
        <h2 id="home-steps" className="sr-only">How it works</h2>
        <ol className="rr-steps3">
          {steps.map(([title, text], i) => (
            <li className="rr-st3" key={title}>
              <span className="rr-sn">Step {i + 1} of {steps.length}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <p className="rr-vcr">Video by Denys Gromov on Pexels</p>
      </div>
    </section>
  );
};

export default ScrollToDrive;
