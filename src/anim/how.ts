import { gsap, ScrollTrigger } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';
import { initFeed } from './feed';
import { initGraph } from './graph';
import { initGovern } from './govern';

type TL = gsap.core.Timeline;

/* Each builder returns a short timeline (~1 unit) for one panel. The first panel is a live feed (feed.ts). */

function buildGraph(panel: HTMLElement): TL {
  const nodes = qsa('[data-node]', panel);
  const edges = qsa<SVGPathElement>('[data-edge]:not([data-late])', panel);
  const late = qsa('[data-late]', panel);
  // Edges (pathLength="1" in the markup) draw in by dash offset on a normalised length, so they stay correct while nodes are dragged.
  gsap.set(edges, { strokeDasharray: 1 });
  return gsap
    .timeline({ paused: true })
    .from(nodes, { scale: 0, autoAlpha: 0, duration: 0.3, stagger: 0.07, ease: 'back.out(2)' }, 0)
    .fromTo(edges, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, stagger: 0.08, ease: 'power2.inOut' }, 0.25)
    .from(late, { autoAlpha: 0, duration: 0.3, stagger: 0.08 }, 0.8);
}

function buildGuard(panel: HTMLElement): { tl: TL; restore: () => void } {
  const typed = qs('[data-type]', panel);
  const full = typed.dataset.text ?? typed.textContent ?? '';
  const caret = qs('[data-caret]', panel);
  const check = qs('[data-check]', panel);
  const alert = qs('[data-alert]', panel);
  const parts = (Array.from(alert.children) as HTMLElement[]).filter((el) => !el.hasAttribute('data-res'));
  const c = { n: 0 };
  typed.textContent = '';

  const tl = gsap
    .timeline({ paused: true })
    .to(c, {
      n: full.length,
      duration: 0.4,
      ease: 'none',
      onUpdate: () => {
        typed.textContent = full.slice(0, Math.round(c.n));
      },
    })
    .from(check, { autoAlpha: 0, y: 8, duration: 0.12 })
    .from(alert, { autoAlpha: 0, y: 18, duration: 0.2, ease: 'power3.out' }, '>+0.04')
    .from(parts, { autoAlpha: 0, y: 8, duration: 0.18, stagger: 0.07 }, '<+0.06');
  // Caret hands over to the result once typing is done.
  tl.fromTo(caret, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.05 }, '>-0.1');

  return {
    tl,
    restore: () => {
      typed.textContent = full;
    },
  };
}

export function initHow(): void {
  const section = qs('[data-how]');
  const pin = qs('[data-how-pin]');
  const steps = qsa('[data-step]', section);
  const panels = qsa('[data-panel]', section);
  const rail = qs('[data-rail]', section);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const feed = initFeed(panels[0], !reduce);
  initGraph(panels[1]);
  const govern = initGovern(panels[2]);

  const mm = gsap.matchMedia();

  // Desktop: the section pins and scroll scrubs through the three panels.
  mm.add('(min-width: 960px) and (orientation: landscape) and (prefers-reduced-motion: no-preference)', () => {
    const graph = buildGraph(panels[1]);
    const guard = buildGuard(panels[2]);

    gsap.set([panels[1], panels[2]], { autoAlpha: 0 });

    // The live feed only runs while its panel is the one on show.
    let live = false;
    const sync = (active: boolean, i: number) => {
      if (!(active && i === 2)) govern.reset();
      const want = active && i === 0;
      if (want === live) return;
      live = want;
      if (want) feed.play();
      else feed.pause();
    };

    const master = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: section,
        pin,
        start: 'top top',
        end: '+=320%',
        scrub: 0.7,
        anticipatePin: 1,
        onUpdate(self) {
          const i = Math.min(2, Math.floor(self.progress * 3));
          steps.forEach((s, idx) => s.classList.toggle('is-active', idx === i));
          sync(self.isActive, i);
        },
        onToggle(self) {
          sync(self.isActive, Math.min(2, Math.floor(self.progress * 3)));
        },
      },
    });

    master
      .to(rail, { scaleY: 1, duration: 3 }, 0)
      // → graph
      .to(panels[0], { autoAlpha: 0, y: -24, scale: 0.97, duration: 0.22, ease: 'power2.in' }, 0.98)
      .fromTo(panels[1], { autoAlpha: 0, y: 24, scale: 1.03 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.22, ease: 'power2.out' }, 1.1)
      .add(graph.paused(false), 1.14)
      // → guard
      .to(panels[1], { autoAlpha: 0, y: -24, scale: 0.97, duration: 0.22, ease: 'power2.in' }, 1.98)
      .fromTo(panels[2], { autoAlpha: 0, y: 24, scale: 1.03 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.22, ease: 'power2.out' }, 2.1)
      .add(guard.tl.paused(false), 2.14)
      .to({}, { duration: 0.2 }, 2.9);

    return () => {
      feed.pause();
      guard.restore();
      steps.forEach((s, i) => s.classList.toggle('is-active', i === 0));
    };
  });

  // Tablet / phone: panels stack and play once as they arrive.
  mm.add('((max-width: 959px) or (orientation: portrait)) and (prefers-reduced-motion: no-preference)', () => {
    const guard = buildGuard(panels[2]);
    const items: Array<[HTMLElement, TL]> = [
      [panels[1], buildGraph(panels[1])],
      [panels[2], guard.tl],
    ];
    items.forEach(([panel, tl]) => {
      ScrollTrigger.create({ trigger: panel, start: 'top 78%', once: true, onEnter: () => tl.play() });
    });
    // The feed plays while it is on screen.
    ScrollTrigger.create({
      trigger: panels[0],
      start: 'top 85%',
      end: 'bottom 10%',
      onToggle: (self) => (self.isActive ? feed.play() : feed.pause()),
    });
    gsap.from(steps, {
      y: 30,
      autoAlpha: 0,
      duration: 0.9,
      stagger: 0.12,
      ease: 'expo.out',
      scrollTrigger: { trigger: '.steps', start: 'top 82%', once: true },
    });
    return () => {
      feed.pause();
      guard.restore();
    };
  });
}
