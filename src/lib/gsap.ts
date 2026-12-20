import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);

export { gsap, ScrollTrigger, SplitText };

export const prefersReduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const canHover = (): boolean => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
