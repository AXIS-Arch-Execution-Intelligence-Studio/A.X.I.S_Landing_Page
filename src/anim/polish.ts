import { gsap, ScrollTrigger, canHover } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';

/**
 * Finishing touches, each one earning its place:
 * - feature illustrations assemble when their card arrives and replay on hover,
 * - a quiet chapter index says where you are on wide screens,
 * - the A.X.I.S. wordmark rises into place as the page ends.
 */

/** Feature illustrations: boxes settle in, lines draw between them, and it all replays gently on hover. */
function initFeatureArt(): void {
  qsa('[data-feat]').forEach((feat) => {
    const nodes = qsa('.il-n', feat);
    const lines = qsa<SVGGeometryElement>('.il-l', feat);
    const fades = qsa('.il-fade', feat);
    if (!nodes.length) return;

    const play = (fast = false) => {
      const tl = gsap.timeline();
      tl.fromTo(nodes, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: fast ? 0.35 : 0.7, stagger: fast ? 0.04 : 0.09, ease: 'power3.out' }, 0);
      if (lines.length) tl.fromTo(lines, { drawSVG: '0%' }, { drawSVG: '100%', duration: fast ? 0.4 : 0.8, stagger: fast ? 0.03 : 0.08, ease: 'power2.inOut' }, fast ? 0.1 : 0.3);
      if (fades.length) tl.fromTo(fades, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, fast ? 0.3 : 0.9);
      return tl;
    };

    gsap.set([...nodes, ...fades], { autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: feat,
      start: 'top 88%',
      once: true,
      onEnter: () => {
        play();
      },
    });

    if (canHover()) {
      let busy = false;
      feat.addEventListener('mouseenter', () => {
        if (busy) return;
        busy = true;
        play(true).eventCallback('onComplete', () => {
          busy = false;
        });
      });
    }
  });
}

function initChapter(): void {
  const el = qs('[data-chapter]');
  const n = qs('[data-chapter-n]', el);
  const t = qs('[data-chapter-t]', el);
  const chapters: Array<[string, string]> = [
    ['#problem', 'The gap'],
    ['#how', 'How it works'],
    ['#product', 'The app'],
    ['#principles', 'Principles'],
    ['#faq', 'FAQ'],
    ['#waitlist', 'Waitlist'],
  ];
  let current = -1;
  const show = (i: number) => {
    if (i === current) return;
    current = i;
    el.classList.toggle('is-on', i >= 0);
    if (i < 0) return;
    gsap.timeline()
      .to([n, t], { y: -6, autoAlpha: 0, duration: 0.18, ease: 'power2.in' })
      .call(() => {
        n.textContent = String(i + 1).padStart(2, '0');
        t.textContent = chapters[i][1];
      })
      .fromTo([n, t], { y: 6, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out' });
  };

  const active = new Set<number>();
  chapters.forEach(([sel, ], i) => {
    ScrollTrigger.create({
      trigger: sel,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => {
        if (self.isActive) active.add(i);
        else active.delete(i);
        show(active.size ? Math.max(...active) : -1);
      },
    });
  });
}

function initFootMark(): void {
  const wrap = qs('.foot__markwrap');
  const svg = qs('svg', qs('[data-foot-mark]'));
  gsap.fromTo(
    svg,
    { yPercent: 100 },
    { yPercent: 0, ease: 'none', scrollTrigger: { trigger: wrap, start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } },
  );
}

/** The pipeline: each stage rises in, and the arrows draw between them. */
function initFlow(): void {
  const nodes = qsa('[data-flow-n]');
  const lines = qsa<SVGGeometryElement>('.flow__line, .flow__head');
  const tl = gsap.timeline({ paused: true });
  tl.from(nodes, { y: 22, autoAlpha: 0, duration: 0.9, stagger: 0.14, ease: 'expo.out' }, 0).fromTo(
    lines,
    { drawSVG: '0%' },
    { drawSVG: '100%', duration: 0.6, stagger: 0.14, ease: 'power2.inOut' },
    0.35,
  );
  ScrollTrigger.create({ trigger: '[data-decision]', start: 'top 82%', once: true, onEnter: () => tl.play() });
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type TL = gsap.core.Timeline;

/** Slides a dot along an SVG route, then fades it. Returns the time it lands. */
function ride(tl: TL, dot: Element, route: SVGPathElement, at: number, dur: number, ease = 'power1.inOut', end = 1): number {
  const len = route.getTotalLength();
  const o = { p: 0 };
  const put = (): void => {
    const pt = route.getPointAtLength(o.p * len);
    dot.setAttribute('cx', String(pt.x));
    dot.setAttribute('cy', String(pt.y));
  };
  tl.set(dot, { autoAlpha: 1 }, at)
    .fromTo(o, { p: 0 }, { p: end, duration: dur, ease, onUpdate: put, onStart: put }, at)
    .to(dot, { autoAlpha: 0, duration: 0.25 }, at + dur);
  return at + dur;
}

/** Each illustration quietly runs its own little story while it is on screen. */
function initArtLoops(): void {
  if (reducedMotion()) return;
  const route = (el: Element, k: string) => qs<SVGPathElement>(`[data-r="${k}"]`, el);
  const pulseX = (tl: TL, el: Element, at: number) =>
    tl.to(qs('.il-x', el), { attr: { r: 9 }, duration: 0.18, yoyo: true, repeat: 3, ease: 'power2.out' }, at);

  const stories: Record<string, (el: Element, tl: TL) => void> = {
    structural(el, tl) {
      ride(tl, qs('.il-pk--ok', el), route(el, 'ok'), 0, 2.0);
      const end = ride(tl, qs('.il-pk--bad', el), route(el, 'bad'), 0.6, 1.5);
      pulseX(tl, el, end - 0.1);
    },
    developmental(el, tl) {
      ride(tl, qs('.il-pk--ok', el), route(el, 'ok'), 0, 2.4);
      const end = ride(tl, qs('.il-pk--bad', el), route(el, 'bad'), 1.4, 1.6);
      pulseX(tl, el, end - 0.1);
    },
    sources(el, tl) {
      const dots = qsa('.il-pk', el);
      ride(tl, dots[0], route(el, 'a'), 0, 1.1);
      ride(tl, dots[1], route(el, 'b'), 0.4, 1.1);
      tl.to(qs('.il-rule', el), { strokeWidth: 2, duration: 0.25, yoyo: true, repeat: 1 }, 1.2);
    },
    knowledge(el, tl) {
      const dots = qsa('.il-pk', el);
      tl.fromTo(qsa('.il-hot', el), { opacity: 0.3 }, { opacity: 1, duration: 0.4, stagger: 0.25 }, 0);
      ride(tl, dots[0], route(el, 'a'), 0.4, 1.0);
      ride(tl, dots[1], route(el, 'b'), 0.8, 1.0);
    },
    mcp(el, tl) {
      const dots = qsa('.il-pk', el);
      ['a', 'b', 'c'].forEach((k, i) => ride(tl, dots[i], route(el, k), i * 0.3, 1.0));
    },
    audit(el, tl) {
      const tick = qs('.il-tick', el);
      tl.set(tick, { autoAlpha: 1, y: 0 }, 0)
        .to(tick, { y: 18, duration: 0.5, ease: 'power2.inOut' }, 1.0)
        .to(tick, { y: 36, duration: 0.5, ease: 'power2.inOut' }, 2.0)
        .to(tick, { autoAlpha: 0, duration: 0.3 }, 3.0);
    },
  };

  qsa('.il[data-art]').forEach((el) => {
    const story = stories[el.getAttribute('data-art') ?? ''];
    if (!story) return;
    const tl = gsap.timeline({ paused: true, delay: 1.6, repeat: -1, repeatDelay: 1.3 });
    story(el, tl);
    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      end: 'bottom 10%',
      onToggle: (self) => (self.isActive ? tl.play() : tl.pause()),
    });
  });
}

/** The pipeline lights one stage at a time and sends a marker along each arrow. */
function initFlowLoop(): void {
  if (reducedMotion()) return;
  const root = qs('[data-decision]');
  const nodes = qsa('[data-flow-n]', root);
  const arrows = qsa('.flow__a', root);
  const vertical = (): boolean => window.matchMedia('(max-width: 820px)').matches;
  const tl = gsap.timeline({ paused: true, delay: 2, repeat: -1, repeatDelay: 1.4, repeatRefresh: true });
  nodes.forEach((_, i) => {
    const at = i * 1.15;
    tl.call(() => nodes.forEach((m, j) => m.classList.toggle('is-on', j === i)), undefined, at);
    const arrow = arrows[i];
    if (!arrow) return;
    const dot = qs('.flow__dot', arrow);
    tl.set(dot, { autoAlpha: 1, x: 0, y: 0 }, at + 0.3)
      .to(dot, { x: () => (vertical() ? 0 : arrow.clientWidth - 6), y: () => (vertical() ? arrow.clientHeight - 6 : 0), duration: 0.7, ease: 'power2.inOut' }, at + 0.3)
      .to(dot, { autoAlpha: 0, duration: 0.15 }, at + 1.0);
  });
  tl.call(() => nodes.forEach((m) => m.classList.remove('is-on')), undefined, nodes.length * 1.15 + 0.3);
  ScrollTrigger.create({ trigger: root, start: 'top 85%', end: 'bottom 10%', onToggle: (self) => (self.isActive ? tl.play() : tl.pause()) });
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>_-';

/** Types a label in from noise, one settled character at a time. */
function scramble(el: Element, final: string, duration: number): void {
  const o = { p: 0 };
  gsap.to(o, {
    p: 1,
    duration,
    ease: 'none',
    onUpdate: () => {
      const n = Math.floor(o.p * final.length);
      el.textContent = final.slice(0, n) + [...final.slice(n)].map((c) => (c === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join('');
    },
    onComplete: () => {
      el.textContent = final;
    },
  });
}

/** Mono labels decode into place as they arrive. */
function initDecode(): void {
  if (reducedMotion()) return;
  qsa('.eyebrow').forEach((el) => {
    if (el.closest('.hero, .tour, .nav')) return;
    if (el.childNodes.length !== 1 || el.firstChild?.nodeType !== Node.TEXT_NODE) return;
    const final = el.textContent ?? '';
    ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => scramble(el, final, 0.9) });
  });
}

/** The hero diagram: sources feed A.X.I.S., the hub answers agents, and one request gets stopped. */
function initHeroFeed(): void {
  if (reducedMotion()) return;
  qsa<SVGSVGElement>('[data-hfeed] svg.hf--d, [data-hfeed] svg.hf--m').forEach(buildHeroFeed);
}

function buildHeroFeed(root: SVGSVGElement): void {
  const lines = qsa<SVGPathElement>('.hf-l', root);
  const ins = qsa<SVGPathElement>('[data-in]', root);
  const outs = qsa<SVGPathElement>('[data-out]', root);
  const dots = qsa('.hf-pk', root);
  const hub = qs('.hf-hub', root);
  const xpos = qs('.hf-xpos', root);
  const x = qs('.hf-x', root);
  const labels = qsa('.hf-t, .hf-ic, .hf-sq, .hf-hub, .hf-mark', root);

  gsap.set(lines, { drawSVG: '0%' });
  gsap.set(labels, { autoAlpha: 0 });
  gsap
    .timeline({ delay: 2.4 })
    .to(labels, { autoAlpha: 1, duration: 0.8, stagger: 0.03, ease: 'power2.out' }, 0)
    .to(lines, { drawSVG: '100%', duration: 1.1, stagger: 0.09, ease: 'power2.inOut' }, 0.2);

  const stop = 0.58;
  const tl = gsap.timeline({ paused: true, delay: 4.2, repeat: -1, repeatDelay: 1.2 });
  ins.forEach((r, i) => ride(tl, dots[i], r, i * 0.25, 1.3));
  tl.to(hub, { strokeWidth: 2.4, duration: 0.2, yoyo: true, repeat: 1 }, 1.6);
  ride(tl, dots[3], outs[0], 1.8, 1.2, 'power1.inOut', stop);
  ride(tl, dots[4], outs[1], 1.9, 1.2);
  ride(tl, dots[5], outs[2], 2.0, 1.2);
  tl.call(() => {
    const pt = outs[0].getPointAtLength(stop * outs[0].getTotalLength());
    xpos.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
  }, undefined, 2.8)
    .to(x, { autoAlpha: 1, duration: 0.3 }, 3.0)
    .to(x, { autoAlpha: 0, duration: 0.4 }, 4.6);
  new IntersectionObserver((entries) => (entries[0]?.isIntersecting ? tl.play() : tl.pause()), { threshold: 0.2 }).observe(root);
}

export function initPolish(): void {
  initFlow();
  initFlowLoop();
  initArtLoops();
  initDecode();
  initHeroFeed();
  initFeatureArt();
  initChapter();
  initFootMark();
}
