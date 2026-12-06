import { flushSync } from 'react-dom';

type Start = (cb: () => void) => { finished: Promise<void> };

export const prefersPlainTransitions = () => window.matchMedia('(hover: none)').matches;

export const plainSchemeSwap = (apply: () => void): boolean => {
  const start = (document as unknown as { startViewTransition?: Start }).startViewTransition;
  if (typeof start !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    return true;
  }
  if (!prefersPlainTransitions()) return false;
  const root = document.documentElement;
  root.dataset.schemeSwap = 'fade';
  start
    .call(document, () => flushSync(apply))
    .finished.catch(() => {})
    .finally(() => delete root.dataset.schemeSwap);
  return true;
};
