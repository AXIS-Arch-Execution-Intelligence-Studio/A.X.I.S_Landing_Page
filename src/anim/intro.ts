import { gsap, ScrollTrigger } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';
import { lenis } from '../lib/scroll';
import { getHeroLines, markHeroTitleShown, prepareHeroTitle } from './hero';

const html = document.documentElement;

function splitLoaderWord(): HTMLElement[] {
  const word = qs('[data-loader-word]');
  const letters = [...(word.textContent ?? '')].filter((c) => c !== '.');
  word.textContent = '';
  word.setAttribute('aria-hidden', 'true');
  // One dot, the same size, centred on the letters' height, between each pair of letters.
  return letters.flatMap((c, i) => {
    const parts: HTMLElement[] = [];
    if (i > 0) {
      const sep = document.createElement('span');
      sep.className = 'sep';
      parts.push(sep);
    }
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = c;
    parts.push(span);
    parts.forEach((p) => word.appendChild(p));
    return parts;
  });
}

/** Releases anything the intro was holding back, whatever state it is in. */
export function releaseIntro(): void {
  html.classList.remove('intro-pending', 'loader-on');
  gsap.set(qsa('[data-intro], [data-hero-title]'), { clearProps: 'visibility,opacity,transform' });
  lenis?.start();
}

/** One small dot per edge that travels along it, so the graph reads as data flowing in and out of the mark. */
function makePackets(paths: SVGGeometryElement[]): Array<{ dot: SVGCircleElement; move: (t: number) => void }> {
  const layer = qs('.lg-pk');
  return paths.map((path) => {
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '2.2');
    layer.appendChild(dot);
    const len = path.getTotalLength();
    const move = (t: number) => {
      const p = path.getPointAtLength(len * t);
      dot.setAttribute('cx', String(p.x));
      dot.setAttribute('cy', String(p.y));
    };
    move(0);
    return { dot, move };
  });
}

export function playIntro(): Promise<void> {
  return new Promise((resolve) => {
    const loaderOn = html.classList.contains('loader-on');
    prepareHeroTitle();

    const introEls = qsa('[data-intro]');
    const navIn = qs('.nav__in');
    const reveal = qsa('.hero__in [data-intro], .hero__shot[data-intro]');
    const backdrop = qsa('.hero__grid, .hero__axes');

    // Hold everything with GSAP first, then let go of the CSS guard.
    gsap.set(introEls, { autoAlpha: 0 });
    html.classList.remove('intro-pending');

    const done = () => {
      markHeroTitleShown();
      html.classList.remove('loader-on');
      try {
        sessionStorage.setItem('axis-intro', '1');
      } catch {
        /* ignore */
      }
      lenis?.start();
      ScrollTrigger.refresh();
      resolve();
    };

    const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: done });
    let at: number | string = 0.05;

    if (loaderOn) {
      const chars = splitLoaderWord();
      const count = qs('[data-loader-count]');
      const status = qs('[data-loader-status]');
      const bar = qs('[data-loader-bar]');
      const marks = qsa<SVGGeometryElement>('[data-lm]');
      const edges = qsa<SVGGeometryElement>('[data-le]');
      const edgesIn = qsa<SVGGeometryElement>('[data-le="l"]');
      const edgesOut = qsa<SVGGeometryElement>('[data-le="r"]');
      const nodes = qsa('[data-ln]');
      const nodesIn = qsa('[data-ln="l"]');
      const nodesOut = qsa('[data-ln="r"]');
      const textIn = qsa('[data-lt="l"]');
      const textOut = qsa('[data-lt="r"]');
      const packets = makePackets([...edgesIn, ...edgesOut]);
      const steps: Array<[number, string]> = [
        [0, 'Connecting sources'],
        [16, 'Reading #arch-decisions'],
        [36, 'Extracting decisions'],
        [58, 'Linking D-014 to Ledger Service'],
        [80, 'Marking D-009 superseded'],
        [100, 'Graph ready'],
      ];
      let step = 0;
      const meter = { v: 0 };

      gsap.set('.loader__h', { scaleX: 0 });
      gsap.set('.loader__v', { scaleY: 0 });
      gsap.set('[data-loader-core]', { visibility: 'visible', autoAlpha: 0 });
      gsap.set([...marks, ...edges], { drawSVG: '0%' });
      gsap.set(nodes, { scale: 0, autoAlpha: 0 });
      gsap.set(qsa('[data-lt]'), { autoAlpha: 0 });
      gsap.set(packets.map((p) => p.dot), { autoAlpha: 0 });
      gsap.set('[data-ldot]', { scale: 0, autoAlpha: 0 });
      gsap.set(chars, { yPercent: 125 });

      tl.to('.loader__h', { scaleX: 1, duration: 1.1, ease: 'expo.inOut' }, 0)
        .to('.loader__v', { scaleY: 1, duration: 1.1, ease: 'expo.inOut' }, 0.12)
        .to('[data-loader-core]', { autoAlpha: 1, duration: 0.5, ease: 'power2.out' }, 0.45)
        .to(marks, { drawSVG: '100%', duration: 1.3, stagger: 0.25, ease: 'power2.inOut' }, 0.6)
        .to('[data-ldot]', { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'back.out(3)' }, 1.55)
        // Sources arrive, feed into the mark, then the agents it serves arrive on the other side.
        .to(nodesIn, { scale: 1, autoAlpha: 1, duration: 0.5, stagger: 0.12, ease: 'back.out(2.4)' }, 0.95)
        .to(textIn, { autoAlpha: 1, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 1.05)
        .to(edgesIn, { drawSVG: '100%', duration: 0.8, stagger: 0.12, ease: 'power2.inOut' }, 1.2)
        .to(edgesOut, { drawSVG: '100%', duration: 0.8, stagger: 0.12, ease: 'power2.inOut' }, 1.95)
        .to(nodesOut, { scale: 1, autoAlpha: 1, duration: 0.5, stagger: 0.12, ease: 'back.out(2.4)' }, 2.5)
        .to(textOut, { autoAlpha: 1, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 2.6)
        .to(chars, { yPercent: 0, duration: 0.9, stagger: 0.07 }, 1.5)
        .to(
          meter,
          {
            v: 100,
            duration: 3.3,
            ease: 'power1.inOut',
            onUpdate: () => {
              const v = Math.round(meter.v);
              count.textContent = String(v).padStart(3, '0');
              gsap.set(bar, { scaleX: v / 100 });
              if (step < steps.length - 1 && v >= steps[step + 1][0]) {
                step += 1;
                status.textContent = steps[step][1];
                gsap.fromTo(status, { autoAlpha: 0, x: -6 }, { autoAlpha: 1, x: 0, duration: 0.35, overwrite: true });
              }
            },
          },
          0.4,
        )
        .to('[data-ldot]', { scale: 1.5, duration: 0.35, yoyo: true, repeat: 1, ease: 'power2.inOut', transformOrigin: '50% 50%' }, 3.45)
        .to(chars, { yPercent: -125, duration: 0.7, stagger: 0.04, ease: 'expo.in' }, 4.0)
        .to('.loader__meta', { autoAlpha: 0, duration: 0.35 }, 4.0)
        .to('[data-loader-core]', { scale: 0.92, autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 4.15)
        .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.05, ease: 'expo.inOut' }, 4.45);
      packets.forEach((p, i) => {
        const inbound = i < edgesIn.length;
        const lap = { t: 0 };
        tl.to(
          lap,
          {
            t: 1,
            duration: 0.8,
            ease: 'power1.inOut',
            repeat: inbound ? 1 : 0,
            repeatDelay: 0.1,
            onStart: () => gsap.set(p.dot, { autoAlpha: 1 }),
            onUpdate: () => p.move(lap.t),
            onRepeat: () => p.move(0),
            onComplete: () => gsap.set(p.dot, { autoAlpha: 0 }),
          },
          (inbound ? 2.0 : 2.85) + (i % edgesIn.length) * 0.15,
        );
      });
      at = 4.85;
    }

    const lines = getHeroLines();
    tl.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.6, ease: 'power2.out' }, at)
      .to(lines, { yPercent: 0, duration: 1.5, stagger: 0.11 }, at)
      .fromTo(reveal, { y: 28, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.1, stagger: 0.09 }, typeof at === 'number' ? at + 0.35 : at)
      .fromTo(qs('[data-nav]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, typeof at === 'number' ? at + 0.5 : at)
      .fromTo(navIn, { y: -22 }, { y: 0, duration: 1.1 }, typeof at === 'number' ? at + 0.5 : at);
  });
}
