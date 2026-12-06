import { useEffect, useRef } from 'react';
import { followViewport } from '@/theme-runtime/follow-viewport';
import type { ColorScheme } from '@/theme-runtime/types';

const CW = 9;
const CH = 18;
const FONT = '15px "JetBrains Mono", ui-monospace, Menlo, monospace';
const COLORS: Record<ColorScheme, { dot: string; stroke: string; line: string }> = {
  light: { dot: '#C9CDD3', stroke: '#A3A9B2', line: '#2F5BEA' },
  dark: { dot: '#343841', stroke: '#565d68', line: '#6f8fff' },
};
const GLYPHS = ['─', '╱', '│', '╲'];
const TAU = Math.PI * 2;
const SPEED = 46;

const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rand = mulberry(7);
const perm = new Uint8Array(512);
{
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const cellHash = (i: number, j: number, s: number) => {
  const r = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return r - Math.floor(r);
};

const noise3 = (x: number, y: number, z: number) => {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  x -= X;
  y -= Y;
  z -= Z;
  const xi = X & 255;
  const yi = Y & 255;
  const zi = Z & 255;
  const u = fade(x);
  const v = fade(y);
  const w = fade(z);
  const h = (i: number, j: number, k: number) => perm[perm[perm[xi + i] + yi + j] + zi + k] / 255;
  return lerp(
    lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v),
    w,
  );
};

const fbm = (x: number, y: number, z: number, octaves: number) => {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x, y, z);
    norm += amp;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 3.7;
    z *= 1.5;
    amp *= 0.5;
  }
  return sum / norm;
};

const baseDensity = (x: number, y: number, t: number) => fbm(x / 240 + 4.2, y / 240 - 1.3, t * 0.03 + 9, 3);
const angleAt = (x: number, y: number, t: number) => TAU * 1.15 * fbm(x / 760 + 1.7, y / 760 + 8.1, t * 0.018, 2) + 0.9;

const glyphIndex = (a: number) => {
  const o = Math.round(a / (Math.PI / 4)) % 4;
  return (o + 4) % 4;
};

type Particle = { x: number; y: number; life: number; max: number; ck: number };

type WindField = { setScheme: (scheme: ColorScheme) => void; destroy: () => void };

const startWindField = (canvas: HTMLCanvasElement, initialScheme: ColorScheme): WindField => {
  const ctx = canvas.getContext('2d');
  const column = canvas.parentElement;
  if (!ctx || !column) return { setScheme: () => {}, destroy: () => {} };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scheme = initialScheme;
  let W = 0;
  let H = 0;
  let cols = 0;
  let rows = 0;
  let stride = 0;
  let capacity = 0;
  let dpr = 1;
  let edge = 672;
  let D = new Float32Array(0);
  let Dn = new Float32Array(0);
  let mask = new Float32Array(0);
  let blue = new Float32Array(0);
  let blueO = new Uint8Array(0);
  let h1 = new Float32Array(0);
  let h2 = new Float32Array(0);
  let vgx = new Float32Array(0);
  let vgy = new Float32Array(0);
  let atlas: HTMLCanvasElement = document.createElement('canvas');
  let tileW = 0;
  let tileH = 0;
  let time = 0;
  let thr = -1;
  let probe: number[] = [];
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, on: 0, active: false, fresh: true };
  const particles: Particle[] = [];

  const buildAtlas = () => {
    const colors = COLORS[scheme];
    tileW = Math.ceil((CW + 8) * dpr);
    tileH = Math.ceil(28 * dpr);
    atlas = document.createElement('canvas');
    atlas.width = tileW * 9;
    atlas.height = tileH;
    const a = atlas.getContext('2d')!;
    a.scale(dpr, dpr);
    a.font = FONT;
    a.textBaseline = 'alphabetic';
    const m = a.measureText('│');
    const asc = m.fontBoundingBoxAscent || 15.3;
    const desc = m.fontBoundingBoxDescent || 4.5;
    const base = 5 + (CH - (asc + desc)) / 2 + asc;
    const put = (k: number, g: string, c: string) => {
      a.fillStyle = c;
      a.fillText(g, (k * tileW) / dpr + 4, base);
    };
    GLYPHS.forEach((g, k) => put(k, g, colors.stroke));
    GLYPHS.forEach((g, k) => put(k + 4, g, colors.line));
    put(8, '·', colors.dot);
  };

  const allocate = (nextStride: number, nextRows: number) => {
    const n = nextStride * nextRows;
    const old = { D, mask, blue, blueO, stride, capacity };
    D = new Float32Array(n);
    Dn = new Float32Array(n);
    mask = new Float32Array(n);
    blue = new Float32Array(n);
    blueO = new Uint8Array(n);
    h1 = new Float32Array(n);
    h2 = new Float32Array(n);
    vgx = new Float32Array(n);
    vgy = new Float32Array(n);
    const oldRows = old.stride ? old.capacity / old.stride : 0;
    for (let j = 0; j < nextRows; j++)
      for (let i = 0; i < nextStride; i++) {
        const k = j * nextStride + i;
        h1[k] = cellHash(i, j, 1);
        h2[k] = cellHash(i, j, 2);
        if (i < old.stride && j < oldRows) {
          const o = j * old.stride + i;
          D[k] = old.D[o];
          mask[k] = old.mask[o];
          blue[k] = old.blue[o];
          blueO[k] = old.blueO[o];
        } else {
          D[k] = baseDensity((i + 0.5) * CW, (j + 0.5) * CH, time);
        }
      }
    stride = nextStride;
    capacity = n;
  };

  const resize = () => {
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * nextDpr);
    canvas.height = Math.round(H * nextDpr);
    cols = Math.ceil(W / CW);
    rows = Math.ceil(H / CH);
    const wantStride = Math.max(cols, Math.ceil(window.screen.width / CW)) + 2;
    const wantRows = Math.max(rows, Math.ceil(window.screen.height / CH)) + 2;
    if (wantStride > stride || wantStride * wantRows > capacity) allocate(Math.max(stride, wantStride), Math.max(capacity / (stride || 1), wantRows));

    const w = window.innerWidth;
    const columnRight = column.getBoundingClientRect().right;
    edge = lerp(w * 0.45, columnRight, smooth(390, 900, w));
    canvas.style.opacity = String(0.16 + 0.84 * smooth(560, 900, w));

    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * stride + i;
        const x = (i + 0.5) * CW;
        const y = (j + 0.5) * CH;
        const m = smooth(edge - 10, edge + 90, x + 50 * (noise3(y / 90, 3.3, 0) - 0.5));
        if (mask[k] <= 0 && m > 0) D[k] = lerp(D[k], baseDensity(x, y, time), 0.85);
        mask[k] = m;
      }
    probe = [];
    let counter = 0;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * stride + i;
        if (counter++ % 7 === 0 && mask[k] > 0.95) probe.push(k);
      }
    if (nextDpr !== dpr || tileW === 0) {
      dpr = nextDpr;
      buildAtlas();
    }
  };

  const quantile = (q: number) => {
    const a = probe.map((k) => D[k] + 0.1 * (h1[k] - 0.5)).sort((x, y) => x - y);
    return a.length ? a[Math.floor(q * a.length)] : 0.58;
  };

  const sampleGrid = (g: Float32Array, gx: number, gy: number) => {
    gx = Math.min(cols - 1.001, Math.max(0, gx));
    gy = Math.min(rows - 1.001, Math.max(0, gy));
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const fx = gx - i;
    const fy = gy - j;
    const k = j * stride + i;
    return lerp(lerp(g[k], g[k + 1], fx), lerp(g[k + stride], g[k + stride + 1], fx), fy);
  };

  const cellAt = (x: number, y: number) =>
    Math.min(rows - 1, Math.max(0, Math.floor(y / CH))) * stride + Math.min(cols - 1, Math.max(0, Math.floor(x / CW)));

  const spawn = (p: Particle, initial = false) => {
    for (let tries = 0; tries < 40; tries++) {
      const x = edge + 40 + rand() * Math.max(10, W - edge - 40);
      const y = rand() * H;
      const k = cellAt(x, y);
      if (mask[k] > 0.6 && D[k] > thr - 0.03 && particles.every((o) => o === p || Math.hypot(o.x - x, o.y - y) > 160)) {
        p.x = x;
        p.y = y;
        break;
      }
    }
    p.max = 5 + rand() * 6;
    p.life = initial ? rand() * p.max * 0.6 : 0;
    p.ck = -1;
  };

  const step = (dt: number) => {
    time += dt;
    const e = 1 - Math.exp(-dt * 10);
    if (ptr.fresh && ptr.active) {
      ptr.sx = ptr.x;
      ptr.sy = ptr.y;
      ptr.fresh = false;
    }
    const nsx = lerp(ptr.sx, ptr.x, e);
    const nsy = lerp(ptr.sy, ptr.y, e);
    const cap = (v: number) => Math.max(-900, Math.min(900, v));
    ptr.vx = lerp(ptr.vx, ptr.active ? cap((nsx - ptr.sx) / dt) : 0, 0.2);
    ptr.vy = lerp(ptr.vy, ptr.active ? cap((nsy - ptr.sy) / dt) : 0, 0.2);
    ptr.sx = nsx;
    ptr.sy = nsy;
    ptr.on = lerp(ptr.on, ptr.active ? 1 : 0, 1 - Math.exp(-dt * 3));

    const R = 150;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * stride + i;
        if (mask[k] <= 0) continue;
        const x = (i + 0.5) * CW;
        const y = (j + 0.5) * CH;
        const a = angleAt(x, y, time);
        let vx = Math.cos(a);
        let vy = -Math.sin(a);
        const dx = x - ptr.sx;
        const dy = y - ptr.sy;
        const d2 = dx * dx + dy * dy;
        if (ptr.on > 0 && d2 < 9 * R * R) {
          const w = Math.exp(-d2 / (R * R)) * ptr.on;
          const d = Math.sqrt(d2) + 1;
          vx += w * ((-dy / d) * 0.9 + ptr.vx * 0.004);
          vy += w * ((dx / d) * 0.9 + ptr.vy * 0.004);
        }
        vgx[k] = vx;
        vgy[k] = vy;
      }

    const relax = 1 - Math.exp(-dt * 0.3);
    const stirAmt = Math.min(1, Math.hypot(ptr.vx, ptr.vy) / 500) * ptr.on;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * stride + i;
        if (mask[k] <= 0) {
          Dn[k] = D[k];
          continue;
        }
        const x = (i + 0.5) * CW;
        const y = (j + 0.5) * CH;
        let d = sampleGrid(D, i - (vgx[k] * SPEED * dt) / CW, j - (vgy[k] * SPEED * dt) / CH);
        d = lerp(d, baseDensity(x, y, time), relax);
        if (stirAmt > 0) {
          const dx = x - ptr.sx;
          const dy = y - ptr.sy;
          d += Math.exp(-(dx * dx + dy * dy) / 9000) * stirAmt * dt * 2.2;
        }
        Dn[k] = Math.min(1, d);
      }
    [D, Dn] = [Dn, D];
    const q = quantile(0.65);
    thr = thr < 0 ? q : lerp(thr, q, 1 - Math.exp(-dt * 0.4));

    const fadeBlue = Math.exp(-dt / 2.2);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) blue[j * stride + i] *= fadeBlue;
    for (const p of particles) {
      p.life += dt;
      const gx = p.x / CW - 0.5;
      const gy = p.y / CH - 0.5;
      const vx = sampleGrid(vgx, gx, gy);
      const vy = sampleGrid(vgy, gx, gy);
      const m = Math.hypot(vx, vy) || 1;
      p.x += (vx / m) * SPEED * 1.9 * dt;
      p.y += (vy / m) * SPEED * 1.9 * dt;
      const i = Math.floor(p.x / CW);
      const j = Math.floor(p.y / CH);
      if (i < 0 || j < 0 || i >= cols || j >= rows || p.life > p.max || mask[j * stride + i] < 0.35) {
        spawn(p);
        continue;
      }
      const k = j * stride + i;
      const dens = smooth(thr - 0.14, thr - 0.05, D[k]);
      if (dens < 0.02 && p.life > 1.5) {
        spawn(p);
        continue;
      }
      if (k !== p.ck) {
        if (blue[k] < 0.25) blueO[k] = glyphIndex(Math.atan2(-vy, vx));
        p.ck = k;
      }
      const fin = smooth(0, 0.4, p.life) * smooth(0, 0.8, p.max - p.life) * dens;
      blue[k] = Math.min(1, blue[k] + dt * 9 * fin);
    }
  };

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const blit = (g: number, x: number, y: number, a: number) => {
      if (a < 0.02) return;
      ctx.globalAlpha = a;
      ctx.drawImage(atlas, g * tileW, 0, tileW, tileH, x - 4, y - 5, tileW / dpr, tileH / dpr);
    };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * stride + i;
        const m = mask[k];
        if (m <= 0) continue;
        const x = i * CW;
        const y = j * CH;
        const d = D[k] - (1 - m) * 0.3 + 0.1 * (h1[k] - 0.5);
        const b = smooth(0.12, 0.4, blue[k]);
        const s = smooth(thr - 0.008, thr + 0.008, d) * (1 - b);
        if (s > 0.02) {
          let a = Math.atan2(-vgy[k], vgx[k]) / (Math.PI / 4);
          a = ((a % 4) + 4) % 4;
          const g0 = Math.floor(a);
          const f = smooth(0.44, 0.56, a - g0);
          blit(g0, x, y, s * (1 - f));
          blit((g0 + 1) % 4, x, y, s * f);
        }
        const dotAlpha =
          smooth(thr - 0.05, thr - 0.038, d) *
          (1 - smooth(thr - 0.008, thr + 0.008, d)) *
          (h2[k] > 0.45 ? 1 : 0) *
          (1 - b);
        blit(8, x, y, dotAlpha);
        if (b > 0.02) blit(4 + blueO[k], x, y, b);
      }
    ctx.globalAlpha = 1;
  };

  let needsResize = false;
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.active = true;
  };
  const onLeave = () => {
    ptr.active = false;
    ptr.fresh = true;
  };
  const onResize = () => {
    needsResize = true;
    if (reduced) {
      resize();
      draw();
    }
  };

  let raf = 0;
  let stopped = false;
  const init = () => {
    if (stopped) return;
    resize();
    for (let i = 0; i < 10; i++) {
      const p = { x: -1e4, y: -1e4, life: 0, max: 1, ck: -1 };
      particles.push(p);
      spawn(p, true);
    }
    for (let t = 0; t < 4; t += 1 / 30) step(1 / 30);
    draw();
    if (reduced) return;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (needsResize) {
        needsResize = false;
        resize();
      }
      step(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('blur', onLeave);
  window.addEventListener('resize', onResize);
  document.documentElement.addEventListener('pointerleave', onLeave);
  Promise.race([document.fonts.load(FONT, '│╱╲─·'), new Promise((r) => setTimeout(r, 800))]).then(init);

  return {
    setScheme: (next) => {
      scheme = next;
      if (tileW === 0) return;
      buildAtlas();
      if (reduced) draw();
    },
    destroy: () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', onResize);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    },
  };
};

export default function Field({ scheme }: { scheme: ColorScheme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<WindField | null>(null);
  const initialScheme = useRef(scheme);

  useEffect(() => {
    if (!ref.current) return;
    const field = startWindField(ref.current, initialScheme.current);
    engine.current = field;
    return () => {
      field.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    engine.current?.setScheme(scheme);
  }, [scheme]);

  useEffect(() => followViewport(ref.current!), []);

  return (
    <div className="wf-fieldwrap">
      <canvas ref={ref} className="wf-field" aria-hidden="true" />
    </div>
  );
}
