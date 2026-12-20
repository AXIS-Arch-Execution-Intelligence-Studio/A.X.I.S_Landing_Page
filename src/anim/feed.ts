import { gsap } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';

/**
 * The live "Collect" panel: Slack, GitHub and SRS events arrive one by one, A.X.I.S. scans each,
 * keeps the decisions as rules and ignores the chatter. The source buttons are real toggles, so a
 * visitor can switch one off and watch the rules it would have produced disappear.
 * The markup already holds the finished state, so without this script (or with reduced motion) the
 * panel still reads correctly.
 */

type Kind = 'decision' | 'requirement' | 'none';

interface Row {
  el: HTMLElement;
  src: string;
  kind: Kind;
  text: HTMLElement;
  full: string;
  st: HTMLElement;
  badge: HTMLElement;
  scan: HTMLElement;
  slot: HTMLElement | null;
}

export interface Feed {
  play(): void;
  pause(): void;
}

export function initFeed(root: HTMLElement, animate: boolean): Feed {
  const live = qs('[data-live]', root);
  const dot = qs('.live__dot', live);
  const count = qs('[data-count]', live);
  const slots = qsa('[data-lr]', live);
  const buttons = qsa<HTMLButtonElement>('[data-src]', live).filter((b) => b.tagName === 'BUTTON');
  const enabled = new Set(buttons.map((b) => b.dataset.src ?? ''));

  const rows: Row[] = qsa('[data-ev]', live).map((el) => {
    const text = qs('[data-t]', el);
    const st = qs('[data-st]', el);
    const idx = el.dataset.rule;
    return {
      el,
      src: el.dataset.src ?? '',
      kind: (el.dataset.kind as Kind | undefined) ?? 'none',
      text,
      full: text.textContent ?? '',
      st,
      badge: qs('.badge', st),
      scan: qs('.ev__scan', el),
      slot: idx !== undefined ? (slots[Number(idx)] ?? null) : null,
    };
  });

  const isOn = (r: Row) => enabled.has(r.src);
  const derives = (r: Row) => r.slot !== null && r.kind !== 'none' && isOn(r);
  const total = () => rows.filter(derives).length;
  const found = () => slots.filter((s) => s.classList.contains('is-on')).length;
  const slotOn = (s: HTMLElement) => rows.some((r) => r.slot === s && derives(r));

  /** What a row's badge says and looks like for the current set of sources. */
  const paintBadge = (r: Row) => {
    const on = isOn(r);
    r.badge.textContent = !on ? 'source off' : r.kind === 'none' ? 'ignored' : r.kind;
    r.badge.className = 'badge' + (on && r.kind === 'decision' ? ' badge--info' : on && r.kind === 'requirement' ? ' badge--accent' : '');
  };

  /** Finished state, no motion. */
  const settle = () => {
    rows.forEach((r) => {
      paintBadge(r);
      r.text.textContent = r.full;
      r.el.classList.toggle('is-off', !isOn(r));
      r.el.classList.toggle('is-skip', isOn(r) && r.kind === 'none');
      r.el.classList.toggle('is-hit', derives(r));
      gsap.set(r.el, { autoAlpha: 1, y: 0 });
      gsap.set(r.st, { autoAlpha: 1, y: 0 });
      gsap.set(r.scan, { autoAlpha: 0, scaleX: 0 });
    });
    slots.forEach((s) => {
      const on = slotOn(s);
      s.classList.toggle('is-on', on);
      s.classList.toggle('is-off', !on);
      gsap.set(s, { autoAlpha: 1, y: 0 });
    });
    gsap.set(dot, { autoAlpha: 0 });
    count.textContent = `${total()} / ${total()}`;
  };

  /** Empty stage, ready for the first event. */
  const reset = () => {
    rows.forEach((r) => {
      paintBadge(r);
      r.text.textContent = '';
      r.el.classList.remove('is-hit', 'is-skip', 'is-off');
      gsap.set(r.el, { autoAlpha: 0, y: 14 });
      gsap.set(r.st, { autoAlpha: 0 });
      gsap.set(r.scan, { autoAlpha: 0, scaleX: 0 });
    });
    slots.forEach((s) => {
      s.classList.remove('is-on');
      s.classList.toggle('is-off', !slotOn(s));
      gsap.set(s, { autoAlpha: 1, y: 0 });
    });
    gsap.set(dot, { autoAlpha: 0 });
    count.textContent = `0 / ${total()}`;
  };

  /** A point inside .live, in its own unscaled coordinates (the stage scales a little while it scrubs in). */
  const at = (el: Element, where: 'center' | 'top') => {
    const box = live.getBoundingClientRect();
    const s = box.width / live.offsetWidth || 1;
    const r = el.getBoundingClientRect();
    return {
      x: (r.left + (where === 'center' ? r.width / 2 : 16) - box.left) / s - 3.5,
      y: ((where === 'center' ? r.top + r.height / 2 : r.top) - box.top) / s - 3.5,
    };
  };

  let tl: gsap.core.Timeline | null = null;
  let running = false;

  const build = (): gsap.core.Timeline => {
    reset();
    const t = gsap.timeline({ paused: true });
    let cursor = 0.3;

    rows.forEach((r) => {
      const on = isOn(r);
      const c = { n: 0 };
      const typing = Math.max(0.5, r.full.length * 0.016);
      const typed = cursor + 0.15 + typing;
      const verdict = typed + 0.7;

      t.to(r.el, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power3.out' }, cursor);
      t.to(
        c,
        {
          n: r.full.length,
          duration: typing,
          ease: 'none',
          onUpdate: () => {
            r.text.textContent = r.full.slice(0, Math.round(c.n));
          },
        },
        cursor + 0.15,
      );
      // A scan line sweeps the message before A.X.I.S. decides what it is.
      t.fromTo(r.scan, { scaleX: 0, autoAlpha: 1 }, { scaleX: 1, duration: 0.45, ease: 'power2.inOut', immediateRender: false }, typed + 0.1);
      t.to(r.scan, { autoAlpha: 0, duration: 0.15 }, typed + 0.58);
      t.fromTo(r.st, { autoAlpha: 0, y: 4 }, { autoAlpha: 1, y: 0, duration: 0.25, immediateRender: false }, verdict);

      if (!on) {
        t.call(() => r.el.classList.add('is-off'), undefined, verdict);
      } else if (r.kind === 'none') {
        t.call(() => r.el.classList.add('is-skip'), undefined, verdict);
      } else if (r.slot) {
        const slot = r.slot;
        t.call(() => r.el.classList.add('is-hit'), undefined, verdict);
        // The decision travels to the rules strip.
        t.fromTo(
          dot,
          { x: () => at(r.st, 'center').x, y: () => at(r.st, 'center').y, autoAlpha: 1 },
          { x: () => at(slot, 'top').x, y: () => at(slot, 'top').y, duration: 0.55, ease: 'power2.inOut', immediateRender: false },
          verdict + 0.1,
        );
        t.to(dot, { autoAlpha: 0, duration: 0.12 }, verdict + 0.65);
        t.fromTo(slot, { y: 6, autoAlpha: 0.4 }, { y: 0, autoAlpha: 1, duration: 0.3, immediateRender: false }, verdict + 0.62);
        t.call(
          () => {
            slot.classList.add('is-on');
            count.textContent = `${found()} / ${total()}`;
          },
          undefined,
          verdict + 0.65,
        );
      }
      cursor = verdict + (on && r.kind !== 'none' ? 1.0 : 0.55);
    });

    // Hold the finished state, clear the stage, go again.
    const end = cursor + 2.6;
    t.to([...rows.map((r) => r.el), ...slots], { autoAlpha: 0, duration: 0.4 }, end);
    t.call(() => gsap.delayedCall(0.05, restart), undefined, end + 0.45);
    return t;
  };

  function restart() {
    tl?.kill();
    tl = build();
    if (running) tl.play();
  }

  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      const s = b.dataset.src ?? '';
      if (enabled.has(s)) {
        if (enabled.size > 1) enabled.delete(s); // keep at least one source connected
      } else {
        enabled.add(s);
      }
      buttons.forEach((x) => {
        const on = enabled.has(x.dataset.src ?? '');
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', String(on));
      });
      if (animate) {
        running = true;
        restart();
      } else {
        settle();
      }
    }),
  );

  if (animate) reset();
  else settle();

  return {
    play() {
      if (!animate) return;
      running = true;
      if (tl) tl.play();
      else restart();
    },
    pause() {
      running = false;
      tl?.pause();
    },
  };
}
