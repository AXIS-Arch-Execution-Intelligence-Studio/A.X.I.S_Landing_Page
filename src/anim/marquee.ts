import { gsap, ScrollTrigger, prefersReduced } from '../lib/gsap';
import { qs } from '../lib/dom';

/** Endless ticker whose speed (and direction) follows scroll velocity. */
export function initMarquee(): void {
  if (prefersReduced()) return;
  const track = qs('[data-strip-track]');
  const group = qs('.strip__group', track);

  let tween: gsap.core.Tween | null = null;
  let dir = 1;
  let target = 1;
  const cur = { v: 1 };

  const build = () => {
    tween?.kill();
    track.querySelectorAll('.is-clone').forEach((n) => n.remove());
    gsap.set(track, { x: 0 });
    const w = group.offsetWidth;
    const copies = Math.ceil(window.innerWidth / w) + 1;
    for (let i = 0; i < copies; i++) {
      const clone = group.cloneNode(true) as HTMLElement;
      clone.classList.add('is-clone');
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    }
    tween = gsap.to(track, { x: -w, duration: w / 38, ease: 'none', repeat: -1 });
  };
  build();

  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth !== lastW) {
      lastW = window.innerWidth;
      build();
    }
  });

  ScrollTrigger.create({
    onUpdate(self) {
      dir = self.direction || dir;
      const boost = 1 + Math.min(Math.abs(self.getVelocity()) / 300, 7);
      target = dir * boost;
    },
  });

  gsap.ticker.add(() => {
    target += (dir - target) * 0.035;
    cur.v += (target - cur.v) * 0.09;
    tween?.timeScale(cur.v);
  });
}
