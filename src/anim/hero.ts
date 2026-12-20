import { gsap, ScrollTrigger, SplitText, canHover, prefersReduced } from '../lib/gsap';
import { qs } from '../lib/dom';

let titleSplit: SplitText | null = null;
let titleShown = false;

/** Splits the headline into masked lines and parks them below the mask. */
export function prepareHeroTitle(): HTMLElement[] {
  const title = qs('[data-hero-title]');
  titleSplit = SplitText.create(title, {
    type: 'lines',
    mask: 'lines',
    linesClass: 'line',
    autoSplit: true,
    onSplit(self) {
      if (!titleShown) gsap.set(self.lines, { yPercent: 118 });
    },
  });
  return titleSplit.lines as HTMLElement[];
}

export function markHeroTitleShown(): void {
  titleShown = true;
}

export function getHeroLines(): HTMLElement[] {
  return (titleSplit?.lines ?? []) as HTMLElement[];
}

/** Crosshair that tracks the pointer, a lit dot-grid under it, and scroll parallax. */
export function initHero(): void {
  const hero = qs('[data-hero]');
  const grid = qs('.hero__grid', hero);
  const axV = qs('[data-ax-v]', hero);
  const axH = qs('[data-ax-h]', hero);
  const pt = qs('[data-ax-pt]', hero);

  let w = hero.clientWidth;
  let h = hero.clientHeight;

  const toVx = gsap.quickTo(axV, 'x', { duration: 0.7, ease: 'power3' });
  const toHy = gsap.quickTo(axH, 'y', { duration: 0.7, ease: 'power3' });
  const toPx = gsap.quickTo(pt, 'x', { duration: 0.7, ease: 'power3' });
  const toPy = gsap.quickTo(pt, 'y', { duration: 0.7, ease: 'power3' });
  const toMx = gsap.quickTo(grid, '--mx', { duration: 0.5, ease: 'power3' });
  const toMy = gsap.quickTo(grid, '--my', { duration: 0.5, ease: 'power3' });

  const move = (x: number, y: number) => {
    toVx(x);
    toHy(y);
    toPx(x);
    toPy(y);
    toMx(x);
    toMy(y);
  };

  const rest = () => ({ x: w * 0.5, y: h * 0.28 });
  const place = (x: number, y: number) => {
    gsap.set(axV, { x });
    gsap.set(axH, { y });
    gsap.set(pt, { x, y });
    gsap.set(grid, { '--mx': x, '--my': y });
  };
  place(rest().x, rest().y);

  window.addEventListener('resize', () => {
    w = hero.clientWidth;
    h = hero.clientHeight;
  });

  if (canHover() && !prefersReduced()) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      move(e.clientX - r.left, e.clientY - r.top);
    });
    hero.addEventListener('pointerleave', () => {
      const p = rest();
      move(p.x, p.y);
    });
  } else if (!prefersReduced()) {
    // Touch devices: let the crosshair drift on its own.
    const p = { t: 0 };
    gsap.to(p, {
      t: 1,
      duration: 9,
      ease: 'none',
      repeat: -1,
      onUpdate: () => {
        const a = p.t * Math.PI * 2;
        move(w * (0.5 + 0.22 * Math.cos(a)), h * (0.28 + 0.12 * Math.sin(a * 2)));
      },
    });
  }

  ScrollTrigger.refresh();
}
