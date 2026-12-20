import { gsap, ScrollTrigger } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';
import { lenis, scrollToHash } from '../lib/scroll';

export function initNav(): void {
  const nav = qs('[data-nav]');
  const progress = qs('[data-progress]');
  const setProgress = gsap.quickSetter(progress, 'scaleX');
  const menu = qs('[data-menu]');
  const menuBtn = qs<HTMLButtonElement>('[data-menu-btn]');
  const menuLinks = qsa<HTMLAnchorElement>('[data-menu-link]');
  let menuOpen = false;

  // Hide on the way down, return on the way up; progress bar follows the page.
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate(self) {
      const y = self.scroll();
      nav.classList.toggle('is-stuck', y > 40);
      setProgress(self.progress);
      if (menuOpen) return;
      if (y > 320 && self.direction === 1) nav.classList.add('is-hidden');
      else if (self.direction === -1 || y < 320) nav.classList.remove('is-hidden');
    },
  });

  // Current-section highlight.
  qsa<HTMLAnchorElement>('[data-link]').forEach((link) => {
    const target = document.querySelector<HTMLElement>(link.getAttribute('href') ?? '');
    if (!target) return;
    ScrollTrigger.create({
      trigger: target,
      start: 'top 55%',
      end: 'bottom 55%',
      onToggle: (self) => link.classList.toggle('is-active', self.isActive),
    });
  });

  // Mobile menu.
  const setMenu = (open: boolean, then?: () => void) => {
    menuOpen = open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', String(!open));
    if (open) {
      nav.classList.remove('is-hidden');
      menu.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      lenis?.stop();
      gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.85, ease: 'expo.inOut' });
      gsap.fromTo(menuLinks, { yPercent: 45, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1, stagger: 0.07, delay: 0.3, ease: 'expo.out' });
    } else {
      gsap.to(menu, {
        clipPath: 'inset(0 0 100% 0)',
        duration: 0.65,
        ease: 'expo.inOut',
        onComplete: () => {
          menu.classList.remove('is-open');
          document.body.style.overflow = '';
          lenis?.start();
          then?.();
        },
      });
    }
  };

  menuBtn.addEventListener('click', () => setMenu(!menuOpen));
  menuLinks.forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const hash = a.getAttribute('href') ?? '#top';
      setMenu(false, () => scrollToHash(hash));
    }),
  );
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) setMenu(false);
  });
  window.addEventListener('resize', () => {
    if (menuOpen && window.innerWidth > 860) setMenu(false);
  });
}
