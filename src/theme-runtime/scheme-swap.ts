import { flushSync } from 'react-dom';

type Start = (cb: () => void) => { finished: Promise<void> };

const DIP_IN_MS = 150;
const DIP_OUT_MS = 240;
const VEIL_OVERSCAN = 320;

export const prefersPlainTransitions = () => window.matchMedia('(hover: none)').matches;

const pageColour = () => {
  const root = getComputedStyle(document.documentElement);
  return (
    root.getPropertyValue('--timeline-bg').trim() ||
    getComputedStyle(document.body).backgroundColor ||
    root.backgroundColor
  );
};

export const dipSwap = (commit: () => void) =>
  new Promise<void>((resolve) => {
    const top = Math.max(0, window.scrollY - VEIL_OVERSCAN);
    const bottom = Math.min(
      document.documentElement.scrollHeight,
      window.scrollY + window.innerHeight + VEIL_OVERSCAN,
    );
    const veil = document.createElement('div');
    veil.style.cssText = `position:absolute;left:0;width:100%;top:${top}px;height:${bottom - top}px;z-index:2147483647;pointer-events:none;opacity:0;background-color:${pageColour()};transition:opacity ${DIP_IN_MS}ms ease-in`;
    document.body.appendChild(veil);
    veil.getBoundingClientRect();
    veil.style.opacity = '1';
    window.setTimeout(() => {
      commit();
      veil.style.transition = `opacity ${DIP_OUT_MS}ms ease-out, background-color ${DIP_OUT_MS}ms ease-out`;
      veil.style.backgroundColor = pageColour();
      veil.style.opacity = '0';
      window.setTimeout(() => {
        veil.remove();
        resolve();
      }, DIP_OUT_MS);
    }, DIP_IN_MS);
  });

export const plainSchemeSwap = (apply: () => void): boolean => {
  const start = (document as unknown as { startViewTransition?: Start }).startViewTransition;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    return true;
  }
  if (prefersPlainTransitions()) {
    dipSwap(() => flushSync(apply));
    return true;
  }
  if (typeof start !== 'function') {
    apply();
    return true;
  }
  return false;
};
