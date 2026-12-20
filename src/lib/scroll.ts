import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReduced } from './gsap';
import { qsa } from './dom';

export let lenis: Lenis | null = null;

export function initScroll(): void {
  if (prefersReduced()) return;
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  if (document.documentElement.classList.contains('loader-on')) lenis.stop();
}

export function scrollToHash(hash: string): void {
  const target = hash === '#top' || hash === '' ? 0 : document.querySelector<HTMLElement>(hash);
  if (target === null) return;
  if (lenis) {
    lenis.scrollTo(target, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
  } else if (target === 0) {
    window.scrollTo({ top: 0 });
  } else {
    target.scrollIntoView();
  }
  history.replaceState(null, '', hash === '#top' ? location.pathname : hash);
}

export function bindAnchors(): void {
  qsa<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const hash = a.getAttribute('href') ?? '';
      if (hash.length < 2 && hash !== '#') return;
      e.preventDefault();
      scrollToHash(hash === '#' ? '#top' : hash);
    });
  });
}
