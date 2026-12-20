import { gsap } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';

/**
 * The "Govern" moment: the developer answers yes or no, and sees what each answer does.
 * No: the request is blocked and rerouted. Yes: the override goes through, and is flagged in the audit log.
 */
export function initGovern(panel: HTMLElement): { reset(): void } {
  const term = qs('.term', panel);
  const ask = qs('[data-ask]', panel);
  const buttons = qsa<HTMLButtonElement>('[data-choice]', panel);
  const results = qsa('[data-res]', panel);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = (s: number) => (reduce ? 0 : s);
  let picked: string | null = null;

  const choose = (choice: string) => {
    if (picked) return;
    picked = choice;
    buttons.forEach((b) => {
      b.disabled = true;
      b.classList.toggle('is-picked', b.dataset.choice === choice);
    });
    const out = results.find((r) => r.dataset.res === choice);
    if (!out) return;
    const lines = qsa('[data-rl]', out);
    const icon = qs('.res__h svg', out);

    gsap.to(ask, {
      autoAlpha: 0,
      y: -6,
      duration: t(0.2),
      onComplete: () => {
        if (picked !== choice) return;
        ask.hidden = true;
        term.classList.add('has-res');
        out.hidden = false;
        gsap.fromTo(lines, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: t(0.32), stagger: t(0.16), ease: 'power3.out', overwrite: true });
        gsap.fromTo(icon, { scale: 0 }, { scale: 1, duration: t(0.4), ease: 'back.out(3)', delay: t(0.05) });
      },
    });
  };

  const reset = (animate = false) => {
    if (!picked) return;
    picked = null;
    term.classList.remove('has-res');
    results.forEach((r) => {
      r.hidden = true;
    });
    buttons.forEach((b) => {
      b.disabled = false;
      b.classList.remove('is-picked');
    });
    ask.hidden = false;
    if (animate) gsap.fromTo(ask, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: t(0.3) });
    else gsap.set(ask, { clearProps: 'opacity,visibility,transform' });
  };

  buttons.forEach((b) => b.addEventListener('click', () => choose(b.dataset.choice ?? '')));
  // "Try yes" / "Try no": go back to the question with the other answer in mind.
  qsa('[data-again]', panel).forEach((a) =>
    a.addEventListener('click', () => {
      reset(true);
    }),
  );

  return { reset: () => reset(false) };
}
