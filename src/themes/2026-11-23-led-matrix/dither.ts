import type { ColorScheme } from '@/theme-runtime/types';

export type Rgb = [number, number, number];

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;

export const BAYER: number[] = [];
{
  const m = [
    [0, 2],
    [3, 1],
  ];
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      let v = 0;
      for (let b = 0; b < 3; b++) v = v * 4 + m[(y >> b) & 1][(x >> b) & 1];
      BAYER[y * 8 + x] = (v + 0.5) / 64;
    }
}

export const INKS: Record<ColorScheme, { ink: Rgb; paper: Rgb; blue: Rgb; glow: boolean }> = {
  light: { ink: hex('#141414'), paper: hex('#F1F1EF'), blue: hex('#2B45D4'), glow: false },
  dark: { ink: hex('#E9E9E4'), paper: hex('#131312'), blue: hex('#6F86FF'), glow: true },
};

export const EXPERIMENT_HUE_HEX = ['#D9AE1A', '#E8752A', '#D8382C'];
const EXPERIMENT_HUES = EXPERIMENT_HUE_HEX.map(hex);

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const PW = 92;
const PH = 68;
const ASP = PW / PH;
const RAD = 0.23;
const PAD = RAD + 0.035;
const SOFT = 0.09;
const LIFE = 1.9;

type Card = { g: CanvasRenderingContext2D; img: ImageData; mode: number; hue: Rgb; h: number; over: boolean; ph: number };

export type Matrix = {
  attachPlate: (canvas: HTMLCanvasElement) => () => void;
  addCard: (canvas: HTMLCanvasElement, mode: number) => { setOver: (over: boolean) => void; remove: () => void };
  setScheme: (scheme: ColorScheme) => void;
};

export const createMatrix = (initial: ColorScheme): Matrix => {
  let colors = INKS[initial];
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cards = new Set<Card>();
  let plate: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; img: ImageData } | null = null;
  const s = { x: 0.62 * ASP, y: 0.46, vx: 0, vy: 0, px: 0.5, py: 0.5, has: false, emit: 0 };
  const trail: { x: number; y: number; a: number; st: number }[] = [];
  let raf = 0;
  let last = 0;
  let t = 0;

  const soft = (u: number, lo: number, hi: number) => {
    if (u < lo + SOFT) return lo + SOFT * Math.exp((u - lo - SOFT) / SOFT);
    if (u > hi - SOFT) return hi - SOFT * Math.exp((hi - SOFT - u) / SOFT);
    return u;
  };

  const drawPlate = (dt: number) => {
    if (!plate) return;
    let tx = ASP * (0.5 + 0.3 * Math.sin(t * 0.42) + 0.08 * Math.sin(t * 0.9 + 1));
    let ty = 0.5 + 0.24 * Math.sin(t * 0.57 + 0.8);
    if (s.has) {
      tx = s.px;
      ty = s.py;
    }
    tx = soft(tx, PAD, ASP - PAD);
    ty = soft(ty, PAD, 1 - PAD);
    s.vx += ((tx - s.x) * 34 - s.vx * 7.5) * dt;
    s.vy += ((ty - s.y) * 34 - s.vy * 7.5) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const sp = Math.hypot(s.vx, s.vy);
    s.emit -= dt;
    if (s.emit <= 0 && sp > 0.04) {
      s.emit = 0.035;
      trail.push({ x: s.x, y: s.y, a: 0, st: clamp(sp / 0.9, 0.15, 1) });
    }
    for (const q of trail) q.a += dt;
    while (trail.length && trail[0].a > LIFE) trail.shift();
    const lean = clamp(sp * 0.25, 0, 0.3);
    const vn = sp || 1;
    const lx = -0.5 - (s.vx / vn) * lean;
    const ly = -0.6 - (s.vy / vn) * lean;
    const ll = Math.hypot(lx, ly, 0.62);
    const Lx = lx / ll;
    const Ly = ly / ll;
    const Lz = 0.62 / ll;
    const d = plate.img.data;
    for (let y = 0; y < PH; y++)
      for (let x = 0; x < PW; x++) {
        const ux = ((x + 0.5) / PW) * ASP;
        const uy = (y + 0.5) / PH;
        let dark = colors.ink;
        let sphere = false;
        let lum = 0.86 - 0.1 * uy + 0.1 * Math.sin(ux * 7 + uy * 5 + t * 0.7) * Math.sin(uy * 9 - t * 0.5);
        let churn = 0;
        for (const q of trail) {
          const dx = ux - q.x;
          const dy = uy - q.y;
          const dd = dx * dx + dy * dy;
          if (dd > 0.36) continue;
          const dist = Math.sqrt(dd);
          const f = 1 - q.a / LIFE;
          const r = 0.03 + q.a * 0.17;
          const e = (dist - r) / 0.04;
          lum += q.st * f * f * 0.24 * Math.cos((dist - r) * 38) * Math.exp(-e * e);
          const c = dist / (0.07 + 0.035 * q.a);
          churn += q.st * f * f * Math.exp(-c * c) * 0.5;
        }
        if (churn > 0.22) dark = colors.blue;
        lum -= Math.min(0.62, churn * 0.5);
        const dx = ux - s.x;
        const dy = uy - s.y;
        const rr = Math.sqrt(dx * dx + dy * dy);
        if (rr < RAD) {
          const nz = Math.sqrt(1 - (rr * rr) / (RAD * RAD));
          lum = 0.08 + 0.95 * Math.max(0, (dx / RAD) * Lx + (dy / RAD) * Ly + nz * Lz);
          dark = colors.blue;
          sphere = true;
        } else {
          const w = (rr - RAD) / 0.03;
          lum -= 0.3 * Math.exp(-w * w);
        }
        const lit = lum > BAYER[(y & 7) * 8 + (x & 7)];
        const c = sphere && colors.glow ? (lit ? colors.blue : colors.paper) : lit ? colors.paper : dark;
        const i = (y * PW + x) * 4;
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
        d[i + 3] = 255;
      }
    plate.g.putImageData(plate.img, 0, 0);
  };

  const drawCard = (o: Card, dt: number) => {
    o.h = lerp(o.h, o.over ? 1 : 0, 1 - Math.exp(-dt * 9));
    o.ph += dt * (0.5 + o.h * 2.2);
    const col = colors.ink.map((v, i) => Math.round(lerp(v, o.hue[i], o.h)));
    const d = o.img.data;
    const p = o.ph;
    for (let y = 0; y < 28; y++)
      for (let x = 0; x < 28; x++) {
        const ux = (x + 0.5) / 28;
        const uy = (y + 0.5) / 28;
        let lum;
        if (o.mode === 0) lum = 1 - Math.hypot(ux - 0.5, uy - 0.5) * (1.75 + 0.45 * Math.sin(p * 1.3));
        else if (o.mode === 1) lum = 0.5 + 0.5 * Math.sin((ux + uy) * 9 - p * 1.6);
        else lum = (1 - uy) * 0.9 + 0.15 * Math.sin(ux * 14 + p * 1.8) + 0.08 * Math.sin(p * 0.9);
        const c = lum > BAYER[(y & 7) * 8 + (x & 7)] ? colors.paper : col;
        const i = (y * 28 + x) * 4;
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
        d[i + 3] = 255;
      }
    o.g.putImageData(o.img, 0, 0);
  };

  const frame = (now: number) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (!still) t += dt;
    drawPlate(dt);
    for (const c of cards) drawCard(c, dt);
    raf = requestAnimationFrame(frame);
  };
  const ensure = () => {
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  const idle = () => {
    if (!plate && cards.size === 0 && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const onMove = (e: PointerEvent) => {
    if (!plate) return;
    const r = plate.canvas.getBoundingClientRect();
    s.px = ((e.clientX - r.left) / r.width) * ASP;
    s.py = (e.clientY - r.top) / r.height;
    s.has = true;
  };
  const onLeave = () => {
    s.has = false;
  };

  return {
    attachPlate: (canvas) => {
      const g = canvas.getContext('2d');
      if (!g) return () => {};
      canvas.width = PW;
      canvas.height = PH;
      plate = { canvas, g, img: g.createImageData(PW, PH) };
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
      ensure();
      return () => {
        window.removeEventListener('pointermove', onMove);
        document.documentElement.removeEventListener('pointerleave', onLeave);
        if (plate?.canvas === canvas) plate = null;
        idle();
      };
    },
    addCard: (canvas, mode) => {
      const g = canvas.getContext('2d')!;
      canvas.width = 28;
      canvas.height = 28;
      const card: Card = { g, img: g.createImageData(28, 28), mode, hue: EXPERIMENT_HUES[mode % 3], h: 0, over: false, ph: 0 };
      cards.add(card);
      ensure();
      return {
        setOver: (over) => {
          card.over = over;
        },
        remove: () => {
          cards.delete(card);
          idle();
        },
      };
    },
    setScheme: (scheme) => {
      colors = INKS[scheme];
    },
  };
};
