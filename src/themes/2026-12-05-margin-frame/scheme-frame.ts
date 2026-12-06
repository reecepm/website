import { flushSync } from 'react-dom';
import { plainSchemeSwap } from '@/theme-runtime/scheme-swap';

const CELL = 16;
const DURATION = 950;
const SPREAD = 0.28;

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

type ViewTransition = { ready: Promise<void>; finished: Promise<void> };

export const swapScheme = (apply: () => void) => {
  const start = (document as unknown as { startViewTransition?: (cb: () => void) => ViewTransition }).startViewTransition;
  if (plainSchemeSwap(apply) || typeof start !== 'function') return;

  const W = window.innerWidth;
  const H = window.innerHeight;
  const cols = Math.ceil(W / CELL);
  const rows = Math.ceil(H / CELL);
  const half = Math.min(W, H) / 2;
  const order = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const cx = (i + 0.5) * CELL;
      const cy = (j + 0.5) * CELL;
      const edge = Math.min(cx, cy, W - cx, H - cy) / half;
      order[j * cols + i] = Math.min(1, edge) * (1 - SPREAD) + hash(i, j) * SPREAD;
    }

  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d')!;
    return { canvas, ctx, image: ctx.createImageData(cols, rows) };
  };
  const seeded = layer();
  const filled = layer();
  const root = document.documentElement;

  const paint = (progress: number) => {
    const reach = progress * (1 + SPREAD);
    for (let k = 0; k < order.length; k++) {
      const local = (reach - order[k]) / SPREAD;
      seeded.image.data[k * 4 + 3] = local > 0 ? 255 : 0;
      filled.image.data[k * 4 + 3] = local > 0.5 ? 255 : 0;
    }
    seeded.ctx.putImageData(seeded.image, 0, 0);
    filled.ctx.putImageData(filled.image, 0, 0);
    root.style.setProperty('--mf-mask-seeded', `url("${seeded.canvas.toDataURL()}")`);
    root.style.setProperty('--mf-mask-filled', `url("${filled.canvas.toDataURL()}")`);
  };

  root.style.setProperty('--mf-mask-size', `${cols * CELL}px ${rows * CELL}px`);
  root.style.setProperty('--mf-mask-duration', `${DURATION}ms`);
  paint(0);
  root.dataset.schemeSwap = 'margin-frame';

  const transition = start.call(document, () => flushSync(apply));
  let raf = 0;
  transition.ready
    .then(() => {
      const begin = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - begin) / DURATION);
        paint(t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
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
      root.style.removeProperty('--mf-mask-seeded');
      root.style.removeProperty('--mf-mask-filled');
      root.style.removeProperty('--mf-mask-size');
      root.style.removeProperty('--mf-mask-duration');
    });
};
