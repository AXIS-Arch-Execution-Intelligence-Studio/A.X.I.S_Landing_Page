import { qsa } from './dom';

type Theme = 'dark' | 'light';
const KEY = 'axis-theme';
const META_COLOR: Record<Theme, string> = { dark: '#0a0f0d', light: '#f5f7f4' };

const root = document.documentElement;
const getTheme = (): Theme => (root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

function paint(theme: Theme): void {
  root.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* storage unavailable: theme still applies for this visit */
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme]);
  syncControls();
}

function syncControls(): void {
  const theme = getTheme();
  qsa<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(theme === 'light'));
    btn.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  });
  qsa('[data-theme-label]').forEach((el) => (el.textContent = theme === 'dark' ? 'Dark' : 'Light'));
}

let busy = false;

/**
 * Theme switch: the new theme is revealed as a circle growing out of the button
 * that was clicked, while the old page zooms out and fades behind it and the
 * new page settles in from slightly zoomed-in. Falls back to an instant swap
 * where the View Transitions API is missing or motion is reduced.
 */
async function switchTheme(origin: HTMLElement): Promise<void> {
  if (busy) return;
  const next: Theme = getTheme() === 'dark' ? 'light' : 'dark';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (typeof document.startViewTransition !== 'function' || reduced) {
    paint(next);
    return;
  }

  busy = true;
  const rect = origin.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  const transition = document.startViewTransition(() => paint(next));
  try {
    await transition.ready;
    const timing = { duration: 1150, easing: 'cubic-bezier(0.65, 0, 0.2, 1)', fill: 'both' as const };
    const origin2 = `${x}px ${y}px`;

    root.animate(
      {
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
        transform: ['scale(1.12)', 'scale(1)'],
        transformOrigin: [origin2, origin2],
      },
      { ...timing, pseudoElement: '::view-transition-new(root)' },
    );
    root.animate(
      {
        transform: ['scale(1)', 'scale(0.8)'],
        opacity: [1, 0.15],
        filter: ['blur(0px)', 'blur(6px)'],
        transformOrigin: [origin2, origin2],
      },
      { ...timing, pseudoElement: '::view-transition-old(root)' },
    );
    await transition.finished;
  } catch {
    /* transition skipped (tab hidden, etc.): theme was still applied */
  } finally {
    busy = false;
  }
}

export function initTheme(): void {
  syncControls();
  qsa<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => void switchTheme(btn));
  });
}
