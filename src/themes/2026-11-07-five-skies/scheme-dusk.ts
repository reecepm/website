import { flushSync } from 'react-dom';
import { plainSchemeSwap } from '@/theme-runtime/scheme-swap';

const CELL = 3;
const DURATION = 950;

const b2 = (x: number, y: number) => {
  const v = Math.floor(x) / 2 + Math.floor(y) * Math.floor(y) * 0.75;
  return v - Math.floor(v);
};
const b8 = (x: number, y: number) => (b2(x / 4, y / 4) * 0.25 + b2(x / 2, y / 2)) * 0.25 + b2(x, y);

type ViewTransition = { ready: Promise<void>; finished: Promise<void> };

export const swapScheme = (toDark: boolean, apply: () => void) => {
  const start = (document as unknown as { startViewTransition?: (cb: () => void) => ViewTransition }).startViewTransition;
  if (plainSchemeSwap(apply) || typeof start !== 'function') return;

  const cols = Math.ceil(window.innerWidth / CELL);
  const rows = Math.ceil(window.innerHeight / CELL);
  const order = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    const fall = toDark ? j / rows : 1 - j / rows;
    for (let i = 0; i < cols; i++) order[j * cols + i] = fall * 0.72 + b8(i, j) * 0.28;
  }

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(cols, rows);
  const root = document.documentElement;

  const paint = (progress: number) => {
    for (let k = 0; k < order.length; k++) image.data[k * 4 + 3] = order[k] < progress ? 255 : 0;
    ctx.putImageData(image, 0, 0);
    root.style.setProperty('--fs-mask', `url("${canvas.toDataURL()}")`);
  };

  root.style.setProperty('--fs-mask-size', `${cols * CELL}px ${rows * CELL}px`);
  root.style.setProperty('--fs-mask-duration', `${DURATION}ms`);
  paint(0);
  root.dataset.schemeSwap = 'five-skies';

  const transition = start.call(document, () => flushSync(apply));
  let raf = 0;
  transition.ready
    .then(() => {
      const begin = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - begin) / DURATION);
        paint((t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) * 1.02);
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
      root.style.removeProperty('--fs-mask');
      root.style.removeProperty('--fs-mask-size');
      root.style.removeProperty('--fs-mask-duration');
    });
};
