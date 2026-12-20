import { gsap, prefersReduced } from './gsap';
import { qs, qsa } from './dom';
import { isConfigured, joinWaitlist, WaitlistError } from './supabase';

// v2: earlier builds also remembered simulated (dev, unconfigured) signups; those entries are ignored.
const STORAGE_KEY = 'axis-waitlist-v2';
const MAX_REMEMBERED = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const loadedAt = performance.now();

type State = 'idle' | 'loading' | 'error' | 'success';
type Kind = 'new' | 'already';

/**
 * A reload always shows the form again. To tell "same email again" from a new one, this browser keeps a short list
 * of one-way hashes of the addresses it signed up, plus a masked version for display. The addresses themselves are
 * never stored. (The server answers identically for new and existing emails, so nobody can probe who is on the list.)
 */
interface Remembered {
  h: string;
  m: string;
}

function readRemembered(): Remembered[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((r): r is Remembered => !!r && typeof r.h === 'string' && typeof r.m === 'string');
  } catch {
    return [];
  }
}

function remember(entry: Remembered): void {
  try {
    const list = [entry, ...readRemembered().filter((r) => r.h !== entry.h)].slice(0, MAX_REMEMBERED);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

async function hashEmail(email: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`axis:${email}`));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // Non-secure contexts have no SubtleCrypto; a small non-cryptographic hash still tells repeats apart.
    let h = 5381;
    for (const c of `axis:${email}`) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
    return `f${(h >>> 0).toString(16)}`;
  }
}

function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '';
  return `${email[0]}***${email.slice(at)}`;
}

function setState(form: HTMLFormElement, state: State, message = ''): void {
  form.dataset.state = state;
  qs('.wl__msg', form).textContent = message;
}

const CHECK = `<span class="wl__check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;

function buildDone(kind: Kind, masked: string): string {
  const title = kind === 'already' ? "You're already on the list." : "You're on the list.";
  const sub =
    kind === 'already' && masked
      ? `We have <b data-masked></b>. We'll email you once, when your invite is ready.`
      : `We'll email you once, when your invite is ready.`;
  return `
  <div class="wl__done" tabindex="-1">
    ${CHECK}
    <div><strong>${title}</strong><span>${sub}</span><button class="wl__again" type="button">Use a different email</button></div>
  </div>`;
}

function playDone(done: HTMLElement): void {
  const check = qs('.wl__check', done);
  gsap.from(check, { scale: 0, rotate: -90, duration: 0.8, ease: 'back.out(2)' });
  gsap.from(check.querySelector('path'), { drawSVG: '0%', duration: 0.5, delay: 0.25, ease: 'power2.out' });
  gsap.from(done.querySelectorAll('strong, div > span, .wl__again'), {
    y: 14,
    autoAlpha: 0,
    duration: 0.8,
    stagger: 0.1,
    delay: 0.2,
    ease: 'expo.out',
  });
}

function showDone(form: HTMLFormElement, kind: Kind, masked: string): void {
  if (form.dataset.state === 'success') return;
  const field = qs('.wl__field', form);
  const msg = qs('.wl__msg', form);
  form.dataset.state = 'success';
  const animated = !prefersReduced();

  const mount = () => {
    field.hidden = true;
    msg.hidden = true;
    form.insertAdjacentHTML('afterbegin', buildDone(kind, masked));
    const done = qs('.wl__done', form);
    const maskedEl = done.querySelector('[data-masked]');
    if (maskedEl) maskedEl.textContent = masked;
    // The hero note sits just under the form; the confirmation replaces it.
    form.parentElement?.querySelector<HTMLElement>('.hero__note')?.setAttribute('hidden', '');
    if (animated) playDone(done);
    done.focus({ preventScroll: true });
  };

  if (animated) gsap.to(field, { autoAlpha: 0, y: -10, duration: 0.35, ease: 'power2.in', onComplete: mount });
  else mount();
}

/** Brings the email field back on this form (for a typo, or another address). */
function reopen(form: HTMLFormElement): void {
  qsa('.wl__done', form).forEach((d) => d.remove());
  const field = qs('.wl__field', form);
  const input = qs<HTMLInputElement>('input[type="email"]', form);
  field.hidden = false;
  qs('.wl__msg', form).hidden = false;
  setState(form, 'idle');
  form.parentElement?.querySelector<HTMLElement>('.hero__note')?.removeAttribute('hidden');
  input.value = '';
  gsap.killTweensOf(field);
  gsap.set(field, { clearProps: 'opacity,visibility,transform' });
  const focus = () => input.focus({ preventScroll: true });
  if (prefersReduced()) focus();
  else gsap.from(field, { autoAlpha: 0, y: 10, duration: 0.7, ease: 'expo.out', onStart: focus });
}

function setup(form: HTMLFormElement): void {
  const input = qs<HTMLInputElement>('input[type="email"]', form);
  const trap = qs<HTMLInputElement>('.wl__hp', form);
  const field = qs('.wl__field', form);
  const source = form.dataset.source ?? 'web';

  input.addEventListener('input', () => {
    if (form.dataset.state === 'error') setState(form, 'idle');
  });

  form.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('.wl__again')) reopen(form);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.state === 'loading' || form.dataset.state === 'success') return;

    const email = input.value.trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) {
      setState(form, 'error', 'Enter a valid email address.');
      if (!prefersReduced()) gsap.fromTo(field, { x: -10 }, { x: 0, duration: 0.7, ease: 'elastic.out(1, 0.35)' });
      input.focus();
      return;
    }

    // Bots fill the hidden field or submit instantly. Pretend it worked; store nothing.
    if (trap.value || performance.now() - loadedAt < 1500) {
      showDone(form, 'new', '');
      return;
    }

    const hash = await hashEmail(email);
    const masked = maskEmail(email);

    // The same address this browser already signed up: no second request, just the alternate state.
    if (readRemembered().some((r) => r.h === hash)) {
      showDone(form, 'already', masked);
      return;
    }

    setState(form, 'loading');
    try {
      await joinWaitlist(email, source);
      // Only a real insert counts as signed up; a dev simulation must not block a later real signup.
      if (isConfigured) remember({ h: hash, m: masked });
      showDone(form, 'new', masked);
    } catch (err) {
      const message = err instanceof WaitlistError ? err.message : 'Something went wrong. Please try again.';
      setState(form, 'error', message);
      if (!prefersReduced()) gsap.fromTo(field, { x: -10 }, { x: 0, duration: 0.7, ease: 'elastic.out(1, 0.35)' });
    }
  });
}

export function initWaitlist(): void {
  qsa<HTMLFormElement>('form[data-waitlist]').forEach(setup);
}
