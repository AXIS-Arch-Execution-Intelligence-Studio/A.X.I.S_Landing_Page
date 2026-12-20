import { gsap, ScrollTrigger } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';

type TL = gsap.core.Timeline;

/** Same query the CSS uses to switch the hero into its pinned, big-display layout. */
const TOUR_MQ = '(min-width: 600px) and (min-height: 520px) and (prefers-reduced-motion: no-preference)';
const FLAT_MQ = '(max-width: 599px), (max-height: 519px)';

/* One short timeline per screen; each plays inside its slot of the scroll. All stay under ~0.85 units. */

interface Demo {
  play(): void;
  reset(): void;
  settle(): void;
}

/**
 * The first screen's message, delivered in about three seconds without scrolling:
 * a Slack decision is typed, Save version is pressed, a verification line sweeps the diagram and builds it node by node,
 * a direct request to Postgres is stopped, the only allowed path passes, and the rules are derived.
 */
function buildStructural(el: HTMLElement): Demo {
  const save = qs('[data-save]', el);
  const saveT = qs('[data-save-t]', el);
  const ring = qs('[data-ring]', el);
  const msg = qs('[data-msg]', el);
  const text = qs('[data-msg-t]', el);
  const status = qs('[data-msg-st]', el);
  const scan = qs('.cv__msg-scan', el);
  const full = text.dataset.text ?? text.textContent ?? '';
  const rules = qsa('[data-drule]', el);
  const deny = qs('[data-deny]', el);
  const denyPath = qs<SVGPathElement>('.dg__e--deny', deny);
  const mark = qs('[data-mark]', el);
  const tagOk = qs('[data-tag]', el);
  const flows = qsa('[data-flow]', el);
  const sweep = qs<SVGLineElement>('[data-sweep]', el);
  const pkOk = qs<SVGCircleElement>('[data-pk-ok]', el);
  const pkBad = qs<SVGCircleElement>('[data-pk-bad]', el);
  const nodes = qsa<SVGGElement>('[data-dn]', el);
  const labels = qsa('[data-dl]', el);
  const edges = qsa<SVGPathElement>('[data-de]', el);
  const arrows = qsa('[data-da]', el);
  const okEdge = edges[3];
  const postgres = nodes[4];
  const c = { n: 0 };
  let tl: TL | null = null;

  const SW0 = 1.1; // the sweep starts here
  const SWD = 0.8; // and takes this long to cross
  const X0 = 20;
  const X1 = 720;
  const at = (x: number) => SW0 + (SWD * (x - X0)) / (X1 - X0);
  const nodeX = (n: SVGGElement) => {
    const r = qs('rect', n);
    return +(r.getAttribute('x') ?? 0) + +(r.getAttribute('width') ?? 0) / 2;
  };
  const edgeStart = (p: SVGPathElement) => p.getPointAtLength(0).x;

  /** Carries a dot along a path; it comes to rest at the end. */
  const travel = (path: SVGGeometryElement, dot: SVGCircleElement, duration: number, ease: string, to = 1) => {
    const len = path.getTotalLength();
    const o = { p: 0 };
    return gsap.to(o, {
      p: to,
      duration,
      ease,
      onUpdate: () => {
        const pt = path.getPointAtLength(o.p * len);
        dot.setAttribute('cx', String(pt.x));
        dot.setAttribute('cy', String(pt.y));
      },
    });
  };

  const clearEdges = () => {
    edges.forEach((p) => {
      p.style.strokeDasharray = '';
      p.style.strokeDashoffset = '';
    });
  };

  const reset = () => {
    tl?.kill();
    tl = null;
    text.textContent = '';
    status.textContent = 'incoming';
    saveT.textContent = 'Save version';
    msg.classList.remove('is-typing');
    rules.forEach((r) => r.classList.remove('is-on'));
    [...nodes, ...labels].forEach((n) => n.classList.remove('is-lit', 'is-hit'));
    gsap.set(msg, { autoAlpha: 0, y: -8 });
    gsap.set(scan, { scaleX: 0, autoAlpha: 0 });
    gsap.set(rules, { autoAlpha: 0.3, y: 0 });
    gsap.set(nodes, { autoAlpha: 0.25, x: 0 });
    gsap.set([...arrows, tagOk], { autoAlpha: 0 });
    edges.forEach((p) => {
      const len = p.getTotalLength();
      gsap.set(p, { strokeDasharray: len, strokeDashoffset: len, autoAlpha: 1 });
    });
    gsap.set(deny, { autoAlpha: 0 });
    gsap.set(mark, { scale: 0, svgOrigin: '660 126' });
    gsap.set(flows, { opacity: 0 });
    gsap.set([sweep, pkOk, pkBad, ring], { clearProps: 'all' });
  };

  const settle = () => {
    tl?.kill();
    tl = null;
    text.textContent = full;
    status.textContent = 'CV-001 derived';
    saveT.textContent = 'Saved · v14';
    msg.classList.remove('is-typing');
    rules.forEach((r) => r.classList.add('is-on'));
    [...nodes, ...labels].forEach((n) => n.classList.remove('is-lit', 'is-hit'));
    clearEdges();
    gsap.set([msg, scan, deny, mark, save, ring, sweep, pkOk, pkBad, tagOk, ...nodes, ...edges, ...arrows, ...rules, ...flows], { clearProps: 'all' });
  };

  const play = () => {
    reset();
    c.n = 0;
    const t = gsap.timeline();
    tl = t;

    // 1 · a Slack decision arrives and is read
    t.to(msg, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power3.out' }, 0)
      .call(() => msg.classList.add('is-typing'), undefined, 0.1)
      .to(c, { n: full.length, duration: 0.6, ease: 'none', onUpdate: () => { text.textContent = full.slice(0, Math.round(c.n)); } }, 0.12)
      .call(() => { status.textContent = 'reading'; msg.classList.remove('is-typing'); }, undefined, 0.74)
      .fromTo(scan, { scaleX: 0, autoAlpha: 1 }, { scaleX: 1, duration: 0.3, ease: 'power2.inOut', immediateRender: false }, 0.76)
      .to(scan, { autoAlpha: 0, duration: 0.1 }, 1.06)
      .call(() => { status.textContent = 'decision'; }, undefined, 1.0);

    // 2 · Save version is pressed
    t.to(save, { scale: 0.93, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 1.02)
      .call(() => { saveT.textContent = 'Saving…'; }, undefined, 1.04)
      .fromTo(ring, { opacity: 0.9, scale: 1 }, { opacity: 0, scale: 1.45, duration: 0.5, ease: 'power2.out', immediateRender: false }, 1.04);

    // 3 · a verification line sweeps the diagram; each layer lights up and the diagram builds itself as it passes
    t.fromTo(sweep, { attr: { x1: X0, x2: X0 }, opacity: 0 }, { opacity: 1, duration: 0.08, immediateRender: false }, SW0 - 0.05)
      .to(sweep, { attr: { x1: X1, x2: X1 }, duration: SWD, ease: 'none' }, SW0)
      .to(sweep, { opacity: 0, duration: 0.15 }, SW0 + SWD);
    nodes.forEach((n) => {
      const when = at(nodeX(n) - 60);
      t.to(n, { autoAlpha: 1, duration: 0.18 }, when)
        .call(() => n.classList.add('is-lit'), undefined, when)
        .call(() => n.classList.remove('is-lit'), undefined, when + 0.5);
    });
    labels.forEach((l) => {
      const x = +(l.getAttribute('x') ?? 0);
      t.call(() => l.classList.add('is-lit'), undefined, at(x)).call(() => l.classList.remove('is-lit'), undefined, at(x) + 0.5);
    });
    edges.forEach((p) => {
      t.to(p, { strokeDashoffset: 0, duration: 0.22, ease: 'power2.out' }, at(edgeStart(p)))
        .call(() => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }, undefined, at(edgeStart(p)) + 0.24);
    });
    t.to(arrows, { autoAlpha: 1, duration: 0.2, stagger: 0.12 }, SW0 + 0.15);

    // 4 · a direct request to Postgres is stopped, and the one allowed path lets its request through
    const HIT = SW0 + SWD + 0.12;
    t.set(pkBad, { opacity: 1 }, HIT)
      .to(deny, { autoAlpha: 1, duration: 0.18 }, HIT)
      .add(travel(denyPath, pkBad, 0.42, 'power2.in', 0.92), HIT)
      .set(pkOk, { opacity: 1 }, HIT + 0.05)
      .add(travel(okEdge, pkOk, 0.4, 'power1.inOut'), HIT + 0.05)
      .to(tagOk, { autoAlpha: 1, duration: 0.2 }, HIT + 0.3)
      .call(() => postgres.classList.add('is-hit'), undefined, HIT + 0.42)
      .to(mark, { scale: 1, duration: 0.22, ease: 'back.out(3)' }, HIT + 0.42)
      .to(pkBad, { opacity: 0, duration: 0.12 }, HIT + 0.46)
      .to(postgres, { x: 3, duration: 0.05, yoyo: true, repeat: 5, ease: 'none' }, HIT + 0.42)
      .to(pkOk, { opacity: 0, duration: 0.15 }, HIT + 0.46)
      .call(() => postgres.classList.remove('is-hit'), undefined, HIT + 0.95);

    // 5 · the rules are derived, and the version is saved
    const END = HIT + 0.5;
    t.to(rules, { autoAlpha: 1, duration: 0.25, stagger: 0.1 }, END)
      .to(flows, { opacity: 0.9, duration: 0.3 }, END + 0.2)
      .call(() => { status.textContent = 'CV-001 derived'; }, undefined, END)
      .call(() => { saveT.textContent = 'Saved · v14'; }, undefined, END + 0.25);
    rules.forEach((r, i) => t.call(() => r.classList.add('is-on'), undefined, END + i * 0.1));
  };

  return { play, reset, settle };
}

function buildKnowledge(el: HTMLElement): TL {
  return gsap
    .timeline({ paused: true })
    .from(qs('.appwin__tabs', el), { y: 10, autoAlpha: 0, duration: 0.22, ease: 'power3.out' }, 0)
    .from(qsa('.rule', el), { y: 18, autoAlpha: 0, duration: 0.3, stagger: 0.09, ease: 'power3.out' }, 0.1);
}

function buildStages(el: HTMLElement): TL {
  return gsap
    .timeline({ paused: true })
    .from(qsa('[data-st]', el), { y: 24, autoAlpha: 0, duration: 0.3, stagger: 0.08, ease: 'power3.out' }, 0)
    .fromTo(qsa<SVGPathElement>('[data-cycle]', el), { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.3, stagger: 0.2, ease: 'power2.inOut' }, 0.45)
    .from(qs('[data-err]', el), { y: 8, autoAlpha: 0, duration: 0.18 }, 0.74);
}

function buildIntegrations(el: HTMLElement): TL {
  const tl = gsap.timeline({ paused: true });
  tl.from(qsa('[data-int]', el), { y: 24, autoAlpha: 0, duration: 0.35, stagger: 0.12, ease: 'power3.out' }, 0);
  qsa('[data-tg="1"]', el).forEach((t, i) => {
    tl.fromTo(t, { '--on': 0 }, { '--on': 1, duration: 0.2, ease: 'power2.out' }, 0.3 + i * 0.07);
  });
  tl.from(qsa('[data-res]', el), { y: 6, autoAlpha: 0, duration: 0.2, stagger: 0.08 }, 0.62);
  return tl;
}

function buildAccess(el: HTMLElement): { tl: TL; restore: () => void } {
  const snip = qs('[data-snip]', el);
  const full = snip.dataset.text ?? snip.textContent ?? '';
  const c = { n: 0 };
  snip.textContent = '';
  const tl = gsap
    .timeline({ paused: true })
    .from(qsa('[data-key]', el), { x: -14, autoAlpha: 0, duration: 0.28, stagger: 0.09, ease: 'power3.out' }, 0)
    .from(qs('[data-mcp]', el), { y: 16, autoAlpha: 0, duration: 0.3, ease: 'power3.out' }, 0.32)
    .to(
      c,
      {
        n: full.length,
        duration: 0.4,
        ease: 'none',
        onUpdate: () => {
          snip.textContent = full.slice(0, Math.round(c.n));
        },
      },
      0.45,
    );
  return {
    tl,
    restore: () => {
      snip.textContent = full;
    },
  };
}

function buildAudit(el: HTMLElement): TL {
  const rows = qsa('[data-arow]', el);
  return gsap
    .timeline({ paused: true })
    .from(rows, { y: 14, autoAlpha: 0, duration: 0.3, stagger: 0.1, ease: 'power3.out' }, 0)
    .from(qsa('.badge', qs('.aud', el)), { scale: 0.6, autoAlpha: 0, duration: 0.25, stagger: 0.1, ease: 'back.out(2)' }, 0.15);
}

export function initTour(): void {
  const section = qs('[data-tour]');
  const heroIn = qs('.hero__in', section);
  const shot = qs('.hero__shot', section);
  const win = qs('[data-appwin]', section);
  const capWrap = qs('[data-capwrap]', section);
  const caps = qsa('[data-cap]', section);
  const dots = qsa('[data-dots] i', section);
  const screens = qsa('[data-scr]', win);
  const navItems = qsa('[data-nav]', win);

  const mm = gsap.matchMedia();

  // Desktop: the hero pins, the window rises and grows into a big display, then tours the app.
  mm.add(TOUR_MQ, () => {
    const INTRO = 1.4;
    const STEP = 1;
    const TOTAL = INTRO + 4 * STEP + 1.3; // five slots after the intro, plus a short hold

    gsap.set(screens.slice(1), { autoAlpha: 0 });
    gsap.set(caps, { autoAlpha: 0 });

    const access = buildAccess(screens[4]);
    const demo = buildStructural(screens[0]);
    demo.reset();
    let shown = false;
    const builders: Array<TL | undefined> = [
      undefined,
      buildStages(screens[1]),
      buildKnowledge(screens[2]),
      buildIntegrations(screens[3]),
      access.tl,
      buildAudit(screens[5]),
    ];

    let current = -1;
    const setActive = (i: number) => {
      if (i === current) return;
      current = i;
      navItems.forEach((n) => n.classList.toggle('is-on', Number(n.dataset.nav) === i));
      dots.forEach((d, k) => d.classList.toggle('is-on', k <= i));
    };
    setActive(0);

    const master = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: `+=${Math.round(TOTAL * 72)}%`,
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate(self) {
          const t = self.progress * TOTAL;
          setActive(t < INTRO ? 0 : Math.min(5, Math.floor(t - INTRO) + 1));
          // The first screen plays its short message once the window has risen, and rearms when you scroll back up.
          if (!shown && t > 0.85) {
            shown = true;
            demo.play();
          } else if (shown && t < 0.35) {
            shown = false;
            demo.reset();
          }
        },
      },
    });

    // Intro: headline lifts away while the window rises, levels out and grows.
    master
      .to(heroIn, { y: -80, autoAlpha: 0, duration: 0.7, ease: 'power2.in' }, 0)
      // The flow diagram sits right above the window, so it has to be gone before the window rises into it.
      .fromTo(qs('.hero__feed svg', section), { autoAlpha: 1 }, { autoAlpha: 0, y: -14, duration: 0.22, ease: 'power1.in' }, 0)
      .fromTo(
        win,
        { y: () => { const b = heroIn.offsetTop + heroIn.offsetHeight; return Math.max(b + 16, Math.min(window.innerHeight * 0.8, b + 60)) - shot.offsetTop; }, scale: 0.82, rotateX: 10 },
        { y: 0, scale: 1, rotateX: 0, duration: 1.1, ease: 'power2.inOut' },
        0,
      )
      .to(capWrap, { autoAlpha: 1, duration: 0.3 }, 0.85)
      .fromTo(caps[0], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.9);

    // Tour: one screen per slot.
    for (let k = 1; k <= 5; k++) {
      const at = INTRO + (k - 1) * STEP;
      master
        .to(screens[k - 1], { autoAlpha: 0, y: -10, duration: 0.2 }, at - 0.08)
        .to(caps[k - 1], { autoAlpha: 0, y: -8, duration: 0.2 }, at - 0.08)
        .fromTo(screens[k], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.25 }, at)
        .fromTo(caps[k], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.25 }, at)
        .add(builders[k]!.paused(false), at + 0.1);
    }
    master.to({}, { duration: 0.01 }, TOTAL - 0.01);

    return () => {
      demo.settle();
      access.restore();
      setActive(0);
    };
  });

  // Tablet / phone / short windows: a calm, flat preview with a light scroll settle.
  mm.add(FLAT_MQ, () => {
    const grid = qs('.hero__grid', section);
    const axes = qs('[data-axes]', section);
    const demo = buildStructural(screens[0]);
    demo.reset();
    ScrollTrigger.create({ trigger: win, start: 'top 85%', once: true, onEnter: () => demo.play() });
    gsap.to(heroIn, {
      yPercent: -6,
      autoAlpha: 0.2,
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: true },
    });
    gsap.to([grid, axes], {
      yPercent: 14,
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: true },
    });
    gsap.fromTo(
      win,
      { rotateX: 9, y: 36 },
      { rotateX: 0, y: 0, ease: 'none', scrollTrigger: { trigger: shot, start: 'top 92%', end: 'top 48%', scrub: 0.6 } },
    );
    return () => demo.settle();
  });
}
