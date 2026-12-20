import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import 'lenis/dist/lenis.css';
import './styles/index.css';

import { ScrollTrigger, prefersReduced } from './lib/gsap';
import { initTheme } from './lib/theme';
import { initWaitlist } from './lib/waitlist';
import { bindAnchors, initScroll } from './lib/scroll';
import { initHero } from './anim/hero';
import { initTour } from './anim/tour';
import { initMarquee } from './anim/marquee';
import { initHow } from './anim/how';
import { initReveals } from './anim/reveal';
import { initPolish } from './anim/polish';
import { initNav } from './anim/nav';
import { initMagnetic } from './anim/magnetic';
import { playIntro, releaseIntro } from './anim/intro';

// These need no fonts or animation, so they run straight away.
initTheme();
initWaitlist();
bindAnchors();

async function start(): Promise<void> {
  // Line splitting measures text, so wait for the web fonts (but never hang on them).
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);

  initScroll();

  if (prefersReduced()) {
    releaseIntro();
    initReveals();
    initNav();
    return;
  }

  // Create triggers top-to-bottom so the pinned section is measured before what follows it.
  initHero();
  initTour();
  initMarquee();
  initHow();
  initReveals();
  initPolish();
  initNav();
  initMagnetic();
  ScrollTrigger.refresh();

  await playIntro();
}

// Failsafe: if anything in the intro stalls, never leave the page hidden.
const failsafe = window.setTimeout(releaseIntro, 12000);

start()
  .catch((err) => {
    console.error(err);
    releaseIntro();
  })
  .finally(() => window.clearTimeout(failsafe));
