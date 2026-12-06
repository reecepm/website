import type { ColorScheme } from '@/theme-runtime/types';

export const INK_NAMES = ['Amber', 'Phosphor', 'Signal', 'Vermilion', 'Bone'];
export const INKS: Record<ColorScheme, string[]> = {
  dark: ['#FFB000', '#4BE37A', '#6EA8FF', '#FF5A36', '#EDE6D6'],
  light: ['#C98200', '#1F9A4C', '#2F63D8', '#D9431E', '#2A2621'],
};

export const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3,
  35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);
const bayer = (x: number, y: number) => BAYER[(y & 7) * 8 + (x & 7)];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const ease = (x: number) => {
  x = clamp(x, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const approach = (v: number, target: number, dt: number, tau: number) => v + (target - v) * (1 - Math.exp(-dt / tau));
const TAU = Math.PI * 2;
export const SPREAD = 1.3;

type Source = [number, number, number];
type Spec = { src: Source[]; wl: number; nofade?: boolean };
type Blend = Spec | { mix: [Blend, Blend, number] };

export const VARIANTS: Record<string, Spec> = {
  index: { src: [[0.16, 0.78, 1], [0.5, 0.22, 1], [0.84, 0.7, 1]], wl: 36 },
  writing: { src: [[0.5, 0.05, 1], [0.5, 0.05, 0], [0.5, 0.05, 0]], wl: 28 },
  experiments: { src: [[0.42, 0.5, 1], [0.5, 0.3, 1], [0.58, 0.55, 1]], wl: 20 },
};
const STRIPS: Record<string, Spec> = {
  work: { src: [[-0.3, 0.5, 1], [1.3, 0.5, 1], [0, 0, 0]], wl: 11, nofade: true },
  writing: { src: [[0.5, 5, 1], [0, 0, 0], [0, 0, 0]], wl: 9, nofade: true },
  experiments: { src: [[0.1, -2, 1], [0.9, -2, 1], [0.5, 4, 1]], wl: 10, nofade: true },
};

const waveVal = (s: Spec, px: number, py: number, W: number, H: number, ph: number) => {
  const k = TAU / s.wl;
  let w = 0;
  let n = 0;
  for (const [sx, sy, sw] of s.src) {
    if (!sw) continue;
    const d = Math.hypot(px - sx * W, py - sy * H);
    w += (sw * Math.sin(d * k - ph)) / (1 + d * 0.0025);
    n += sw;
  }
  let t = 0.42 + 0.42 * w * (2 / n);
  if (!s.nofade) t *= 1 - ss(0.3, 1, py / H);
  return t;
};
const specVal = (s: Blend, px: number, py: number, W: number, H: number, ph: number): number => {
  if ('mix' in s) {
    const [a, b, e] = s.mix;
    return (1 - e) * specVal(a, px, py, W, H, ph) + e * specVal(b, px, py, W, H, ph);
  }
  return waveVal(s, px, py, W, H, ph);
};

const MAG = { R: 64, PULL: 0.35, K: 140, ZETA: 0.6, MG: 12 };
const CELL = 3;

type Ink = { i: number; prev: number; ox: number; oy: number; t0: number };

export type Interference = {
  attachField: (canvas: HTMLCanvasElement) => () => void;
  addStrip: (canvas: HTMLCanvasElement, key: string) => () => void;
  setVariant: (key: string) => void;
  setInk: (i: number, ox: number, oy: number, instant?: boolean) => void;
  setScheme: (scheme: ColorScheme) => void;
};

export const createInterference = (scheme: ColorScheme, inkIndex: number): Interference => {
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let palette = INKS[scheme].map(hex);
  const ink: Ink = { i: inkIndex, prev: inkIndex, ox: 0, oy: 0, t0: -1e9 };
  const state = { cur: VARIANTS.index as Blend, prev: VARIANTS.index as Blend, t0: -1e9, ph: 0, mx: -999, my: -999, S: 0, St: 0 };
  const strips = new Map<HTMLCanvasElement, { ctx: CanvasRenderingContext2D; img: ImageData | null; spec: Spec }>();
  let field: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    W: number;
    H: number;
    cw: number;
    ch: number;
    img: ImageData | null;
    buf: Uint32Array | null;
    dx: Float32Array;
    dy: Float32Array;
    vx: Float32Array;
    vy: Float32Array;
    energy: number;
  } | null = null;
  let raf = 0;
  let last = 0;

  const blendNow = (now: number): Blend => {
    const e = ease((now - state.t0) / 1100);
    return e >= 1 ? state.cur : { mix: [state.prev, state.cur, e] };
  };

  const inkColor = (px: number, py: number, b: number, now: number) => {
    const rad = (now - ink.t0) * SPREAD;
    if (rad < 4000 && Math.hypot(px - ink.ox, py - ink.oy) + b * 28 > rad) return palette[ink.prev];
    return palette[ink.i];
  };

  const prepField = () => {
    if (!field) return null;
    const r = field.canvas.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < -20 || r.top > window.innerHeight + 20) return null;
    const W = Math.round(r.width);
    const H = Math.round(r.height);
    if (W !== field.W || H !== field.H) {
      field.W = W;
      field.H = H;
      field.canvas.width = W;
      field.canvas.height = H;
      field.img = field.ctx.createImageData(W, H);
      field.buf = new Uint32Array(field.img.data.buffer);
      field.cw = Math.ceil(W / CELL) + 2 * MAG.MG;
      field.ch = Math.ceil(H / CELL) + 2 * MAG.MG;
      const n = field.cw * field.ch;
      field.dx = new Float32Array(n);
      field.dy = new Float32Array(n);
      field.vx = new Float32Array(n);
      field.vy = new Float32Array(n);
      field.energy = 0;
    }
    return { ox: r.left + window.scrollX, oy: r.top + window.scrollY };
  };

  const stepField = (dt: number) => {
    if (!field || (state.S < 0.001 && field.energy < 0.01)) return;
    const { cw, ch, dx, dy, vx, vy } = field;
    const o = MAG.MG * CELL;
    const R2 = MAG.R * MAG.R;
    const far = R2 * 9;
    const K = MAG.K;
    const C = 2 * MAG.ZETA * Math.sqrt(K);
    const sub = dt > 0.017 ? 2 : 1;
    const h = dt / sub;
    let en = 0;
    for (let y = 0; y < ch; y++) {
      const ey = state.my - ((y + 0.5) * CELL - o);
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x;
        const ex = state.mx - ((x + 0.5) * CELL - o);
        const d2 = ex * ex + ey * ey;
        let tx = 0;
        let ty = 0;
        if (state.S > 0.001 && d2 < far) {
          const pl = MAG.PULL * state.S * Math.exp(-d2 / R2);
          tx = ex * pl;
          ty = ey * pl;
        }
        if (tx === 0 && ty === 0 && dx[i] === 0 && dy[i] === 0 && vx[i] === 0 && vy[i] === 0) continue;
        for (let k = 0; k < sub; k++) {
          vx[i] += (K * (tx - dx[i]) - C * vx[i]) * h;
          vy[i] += (K * (ty - dy[i]) - C * vy[i]) * h;
          dx[i] += vx[i] * h;
          dy[i] += vy[i] * h;
        }
        const e = Math.abs(dx[i]) + Math.abs(dy[i]) + Math.abs(vx[i]) * 0.05 + Math.abs(vy[i]) * 0.05;
        if (e < 0.002 && tx === 0 && ty === 0) dx[i] = dy[i] = vx[i] = vy[i] = 0;
        else en += e;
      }
    }
    field.energy = en;
  };

  const paintField = (origin: { ox: number; oy: number }, now: number) => {
    if (!field?.buf || !field.img) return;
    const { W, H, cw, ch, dx, dy, buf } = field;
    const b = blendNow(now);
    const ph = state.ph;
    const pack = (c: number[]) => ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
    const mg = MAG.MG;
    const o = mg * CELL;
    buf.fill(0);
    for (let y = 0; y < ch; y++) {
      const hy = (y + 0.5) * CELL - o;
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x;
        const hx = (x + 0.5) * CELL - o;
        const bv = bayer(x - mg, y - mg);
        if (!(bv + 0.0078 < clamp(specVal(b, hx, hy, W, H, ph), 0, 1))) continue;
        const px = hx + dx[i];
        const py = hy + dy[i];
        if (px < -CELL || py < -CELL || px > W + CELL || py > H + CELL) continue;
        const col = pack(inkColor(origin.ox + px, origin.oy + py, bv, now));
        let x0 = Math.round(px - CELL / 2);
        let y0 = Math.round(py - CELL / 2);
        let x1 = x0 + CELL;
        let y1 = y0 + CELL;
        if (x0 < 0) x0 = 0;
        if (y0 < 0) y0 = 0;
        if (x1 > W) x1 = W;
        if (y1 > H) y1 = H;
        for (let yy = y0; yy < y1; yy++) {
          const row = yy * W;
          for (let xx = x0; xx < x1; xx++) buf[row + xx] = col;
        }
      }
    }
    field.ctx.putImageData(field.img, 0, 0);
  };

  const paintStrip = (canvas: HTMLCanvasElement, s: { ctx: CanvasRenderingContext2D; img: ImageData | null; spec: Spec }, now: number) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < -20 || r.top > window.innerHeight + 20) return;
    const cw = Math.ceil(r.width / CELL);
    const ch = Math.ceil(r.height / CELL);
    if (canvas.width !== cw || canvas.height !== ch || !s.img) {
      canvas.width = cw;
      canvas.height = ch;
      s.img = s.ctx.createImageData(cw, ch);
    }
    const d = s.img.data;
    const ox = r.left + window.scrollX;
    const oy = r.top + window.scrollY;
    for (let y = 0; y < ch; y++) {
      const py = (y + 0.5) * CELL;
      for (let x = 0; x < cw; x++) {
        const px = (x + 0.5) * CELL;
        const bv = bayer(x, y);
        const on = bv + 0.0078 < clamp(waveVal(s.spec, px, py, r.width, r.height, state.ph), 0, 1);
        const col = inkColor(ox + px, oy + py, bv, now);
        const i = (y * cw + x) * 4;
        d[i] = col[0];
        d[i + 1] = col[1];
        d[i + 2] = col[2];
        d[i + 3] = on ? 255 : 0;
      }
    }
    s.ctx.putImageData(s.img, 0, 0);
  };

  const frame = (now: number) => {
    const dt = last ? Math.min(64, Math.max(0, now - last)) : 0;
    last = now;
    state.ph += reduced ? 0 : (dt / 1000) * 1.4;
    state.S = approach(state.S, state.St, dt, state.St ? 90 : 40);
    const origin = prepField();
    if (origin) {
      stepField(Math.min(dt, 40) / 1000);
      paintField(origin, now);
    }
    for (const [canvas, s] of strips) paintStrip(canvas, s, now);
    raf = requestAnimationFrame(frame);
  };
  const ensure = () => {
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  const idle = () => {
    if (!field && strips.size === 0 && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  return {
    attachField: (canvas) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return () => {};
      field = { canvas, ctx, W: 0, H: 0, cw: 0, ch: 0, img: null, buf: null, dx: new Float32Array(0), dy: new Float32Array(0), vx: new Float32Array(0), vy: new Float32Array(0), energy: 0 };
      const onMove = (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        state.mx = e.clientX - r.left;
        state.my = e.clientY - r.top;
        state.St = 1;
      };
      const onLeave = () => {
        state.St = 0;
      };
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerleave', onLeave);
      ensure();
      return () => {
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerleave', onLeave);
        if (field?.canvas === canvas) field = null;
        idle();
      };
    },
    addStrip: (canvas, key) => {
      const ctx = canvas.getContext('2d');
      const spec = STRIPS[key];
      if (!ctx || !spec) return () => {};
      strips.set(canvas, { ctx, img: null, spec });
      ensure();
      return () => {
        strips.delete(canvas);
        idle();
      };
    },
    setVariant: (key) => {
      const next = VARIANTS[key] ?? VARIANTS.index;
      if (next === state.cur) return;
      const now = performance.now();
      state.prev = blendNow(now);
      state.cur = next;
      state.t0 = now;
    },
    setInk: (i, ox, oy, instant = false) => {
      if (i === ink.i) return;
      ink.prev = ink.i;
      ink.i = i;
      ink.ox = ox;
      ink.oy = oy;
      ink.t0 = instant ? -1e9 : performance.now();
    },
    setScheme: (next) => {
      palette = INKS[next].map(hex);
    },
  };
};
