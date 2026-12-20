import { gsap, ScrollTrigger, SplitText, prefersReduced } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';

/** Headings: masked line-by-line rise. */
function initHeadings(): void {
  qsa('[data-split]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 112,
          duration: 1.3,
          stagger: 0.1,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        });
      },
    });
  });
}

/** The statement: every word lights up as it scrolls through the reading line. */
function initStatement(): void {
  const el = qs('[data-statement]');
  SplitText.create(el, {
    type: 'words',
    wordsClass: 'word',
    autoSplit: true,
    onSplit(self) {
      return gsap.fromTo(
        self.words,
        { opacity: 0.16 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 55%', scrub: 0.4 },
        },
      );
    },
  });

  gsap.fromTo(
    '[data-gap-rows]',
    { '--gap-p': 0 },
    { '--gap-p': 1, ease: 'none', scrollTrigger: { trigger: '[data-compare]', start: 'top 80%', end: 'bottom 60%', scrub: 0.5 } },
  );
  gsap.from(qsa('[data-gap-row] > *'), {
    y: 18,
    autoAlpha: 0,
    duration: 1,
    stagger: 0.07,
    ease: 'expo.out',
    scrollTrigger: { trigger: '[data-compare]', start: 'top 80%', once: true },
  });
}

/** Section hairlines draw across as each section arrives. */
function initLines(): void {
  qsa('.how, .principles, .faq, .product, .cta').forEach((sec) => {
    gsap.fromTo(
      sec,
      { '--line-p': 0 },
      { '--line-p': 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top 92%', end: 'top 60%', scrub: true } },
    );
  });
}

function initPrinciples(): void {
  const items = qsa('[data-pr-i]');
  gsap.from(items, {
    y: 30,
    autoAlpha: 0,
    duration: 1.1,
    stagger: 0.1,
    ease: 'expo.out',
    scrollTrigger: { trigger: '[data-pr]', start: 'top 84%', once: true },
  });
  gsap.from(qsa('.pr__n'), {
    x: -10,
    autoAlpha: 0,
    duration: 0.9,
    stagger: 0.1,
    delay: 0.2,
    ease: 'expo.out',
    scrollTrigger: { trigger: '[data-pr]', start: 'top 84%', once: true },
  });
}

function initFeatures(): void {
  gsap.from(qsa('[data-feat]'), {
    y: 32,
    autoAlpha: 0,
    duration: 1.1,
    stagger: 0.08,
    ease: 'expo.out',
    scrollTrigger: { trigger: '[data-feats]', start: 'top 84%', once: true },
  });
}

function initFaq(): void {
  const items = qsa('.faq__item');
  const open = (item: HTMLElement, animate = true) => {
    item.classList.add('is-open');
    qs('button', item).setAttribute('aria-expanded', 'true');
    gsap.to(qs('.faq__panel', item), {
      height: 'auto',
      duration: animate ? 0.8 : 0,
      ease: 'expo.out',
      onComplete: () => ScrollTrigger.refresh(),
    });
  };
  const close = (item: HTMLElement) => {
    item.classList.remove('is-open');
    qs('button', item).setAttribute('aria-expanded', 'false');
    gsap.to(qs('.faq__panel', item), { height: 0, duration: 0.55, ease: 'expo.inOut' });
  };

  items.forEach((item) => {
    qs('button', item).addEventListener('click', () => {
      const wasOpen = item.classList.contains('is-open');
      items.forEach((o) => o !== item && o.classList.contains('is-open') && close(o));
      if (wasOpen) close(item);
      else open(item);
    });
  });
  open(items[0], false);

  gsap.from(items, {
    y: 30,
    autoAlpha: 0,
    duration: 1,
    stagger: 0.08,
    ease: 'expo.out',
    scrollTrigger: { trigger: '[data-faq]', start: 'top 85%', once: true },
  });
}

function initCta(): void {
  const card = qs('[data-cta-card]');
  gsap.from(Array.from(card.children), {
    y: 24,
    autoAlpha: 0,
    duration: 1.1,
    stagger: 0.1,
    ease: 'expo.out',
    scrollTrigger: { trigger: card, start: 'top 82%', once: true },
  });
}

export function initReveals(): void {
  if (prefersReduced()) {
    // Static page: only the FAQ needs wiring so it still opens and closes.
    const items = qsa('.faq__item');
    items.forEach((item) => {
      const btn = qs('button', item);
      const panel = qs('.faq__panel', item);
      btn.addEventListener('click', () => {
        const isOpen = item.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(isOpen));
        panel.style.height = isOpen ? 'auto' : '0';
      });
    });
    if (items[0]) {
      items[0].classList.add('is-open');
      qs('button', items[0]).setAttribute('aria-expanded', 'true');
      qs('.faq__panel', items[0]).style.height = 'auto';
    }
    return;
  }
  initHeadings();
  initStatement();
  initLines();
  initFeatures();
  initPrinciples();
  initFaq();
  initCta();
}
