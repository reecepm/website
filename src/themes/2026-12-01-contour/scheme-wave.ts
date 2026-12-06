import { flushSync } from 'react-dom';
import { plainSchemeSwap } from '@/theme-runtime/scheme-swap';

const CELL = 6;
const DURATION = 900;

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const noise = (x: number, y: number) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let fx = x - i;
  let fy = y - j;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * fx;
  const bottom = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * fx;
  return top + (bottom - top) * fy;
};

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

  const arrival = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const d = Math.hypot(i - ox, j - oy) / reach;
      const terrain = noise(i * 0.045 + 3.1, j * 0.045 + 7.7) * 0.7 + noise(i * 0.11, j * 0.11) * 0.3;
      arrival[j * cols + i] = d * 0.78 + terrain * 0.22 + hash(i, j) * 0.06;
    }

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(cols, rows);
  const root = document.documentElement;

  const paint = (progress: number) => {
    const level = progress * 1.08;
    for (let k = 0; k < arrival.length; k++) image.data[k * 4 + 3] = arrival[k] < level ? 255 : 0;
    ctx.putImageData(image, 0, 0);
    root.style.setProperty('--ct-wave', `url("${canvas.toDataURL()}")`);
  };

  root.style.setProperty('--ct-wave-size', `${cols * CELL}px ${rows * CELL}px`);
  root.style.setProperty('--ct-wave-duration', `${DURATION}ms`);
  paint(0);
  root.dataset.schemeSwap = 'contour';

  const transition = start.call(document, () => flushSync(apply));
  let raf = 0;
  transition.ready
    .then(() => {
      const begin = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - begin) / DURATION);
        paint(1 - (1 - t) * (1 - t));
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
      root.style.removeProperty('--ct-wave');
      root.style.removeProperty('--ct-wave-size');
      root.style.removeProperty('--ct-wave-duration');
    });
};
