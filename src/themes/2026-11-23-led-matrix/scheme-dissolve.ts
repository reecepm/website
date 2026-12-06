import { flushSync } from 'react-dom';
import { BAYER } from './dither';
import { plainSchemeSwap } from '@/theme-runtime/scheme-swap';

const CELL = 4;
const DURATION = 750;

type ViewTransition = { ready: Promise<void>; finished: Promise<void> };

export const swapScheme = (origin: HTMLElement, apply: () => void) => {
  const start = (document as unknown as { startViewTransition?: (cb: () => void) => ViewTransition }).startViewTransition;
  if (plainSchemeSwap(apply) || typeof start !== 'function') return;

  const cols = Math.ceil(window.innerWidth / CELL);
  const rows = Math.ceil(window.innerHeight / CELL);
  const r = origin.getBoundingClientRect();
  const ox = (r.left + r.width / 2) / CELL;
  const oy = (r.top + r.height / 2) / CELL;
  const reach = Math.max(Math.hypot(ox, oy), Math.hypot(cols - ox, oy), Math.hypot(ox, rows - oy), Math.hypot(cols - ox, rows - oy));

  const order = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      order[j * cols + i] = BAYER[(j & 7) * 8 + (i & 7)] * 0.6 + (Math.hypot(i - ox, j - oy) / reach) * 0.4;

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(cols, rows);
  const root = document.documentElement;

  const paint = (progress: number) => {
    for (let k = 0; k < order.length; k++) image.data[k * 4 + 3] = order[k] < progress ? 255 : 0;
    ctx.putImageData(image, 0, 0);
    root.style.setProperty('--lm-mask', `url("${canvas.toDataURL()}")`);
  };

  root.style.setProperty('--lm-mask-size', `${cols * CELL}px ${rows * CELL}px`);
  root.style.setProperty('--lm-mask-duration', `${DURATION}ms`);
  paint(0);
  root.dataset.schemeSwap = 'led-matrix';

  const transition = start.call(document, () => flushSync(apply));
  let raf = 0;
  transition.ready
    .then(() => {
      const begin = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - begin) / DURATION);
        paint(t * 1.02);
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })
    .catch(() => {});
  transition.finished
    .catch(() => {})
    .finally(() => {
      cancelAnimationFrame(raf);
      delete root.dataset.schemeSwap;
      root.style.removeProperty('--lm-mask');
      root.style.removeProperty('--lm-mask-size');
      root.style.removeProperty('--lm-mask-duration');
    });
};
