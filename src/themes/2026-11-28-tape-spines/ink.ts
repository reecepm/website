export const PALETTE = ['#6B4BD8', '#E8457F', '#F2762B', '#F2B632', '#1FA39A'];
const RGB = PALETTE.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));

const fr = (x: number) => x - Math.floor(x);
const hs = (x: number, y: number) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const vn = (x: number, y: number) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let fx = x - i;
  let fy = y - j;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  return (hs(i, j) * (1 - fx) + hs(i + 1, j) * fx) * (1 - fy) + (hs(i, j + 1) * (1 - fx) + hs(i + 1, j + 1) * fx) * fy;
};
const sm = (a: number, b: number, x: number) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const cl = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export const seedOf = (str: string) => {
  let h = 2166136261;
  for (const ch of str) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
};

const W = 300;
const H = 228;
const CELL = 12;
const CX = 25;
const CY = 19;
const GX = 50;
const GY = 38;
const GW = GX + 2;
const GS = GW * (GY + 2);
const IX = (i: number, j: number) => i + GW * j;

const CLOCK_WRAP = 3600;
const REVEAL_SECONDS = 1.6;

const CHIP_W = 54;
const CHIP_H = 24;

type Chip = { g: CanvasRenderingContext2D; seed: number; colour: number; hover: number; over: boolean };

export type Ink = {
  attachHero: (canvas: HTMLCanvasElement) => () => void;
  addChip: (canvas: HTMLCanvasElement, key: string, colour: number) => { setOver: (over: boolean) => void; remove: () => void };
  poke: (fraction: number, colour: number) => void;
};

export const createInk = (): Ink => {
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = typeof window !== 'undefined' ? Math.min(3, window.devicePixelRatio || 1) : 1;
  const chips = new Set<Chip>();
  let hero: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } | null = null;
  let t = typeof window !== 'undefined' ? (Date.now() / 1000) % CLOCK_WRAP : 0;
  let reveal = still ? 1 : 0;
  let last = 0;
  let raf = 0;
  let shot = 4;
  let ptr: { x: number; y: number } | null = null;
  const P = { x: -999, y: -999, vx: 0, vy: 0, on: false };

  const fu = new Float32Array(GS);
  const fv = new Float32Array(GS);
  const fu0 = new Float32Array(GS);
  const fv0 = new Float32Array(GS);
  const fd = new Float32Array(GS);
  const fd0 = new Float32Array(GS);
  const fc = new Float32Array(GS);
  const fc0 = new Float32Array(GS);
  const B = [0, 1, 2, 3].map(() => new Float32Array(GS));
  const col = [0, 0, 0];

  const base = (qx: number, qy: number) => {
    const w = vn(qx * 0.09 + t * 0.07 + 40.2, qy * 0.09 - t * 0.05 + 40.2);
    const sx = qx * 0.085 + t * 0.13 + 12.4 + (w - 0.5) * 1.8;
    const sy = qy * 0.125 + 12.4 + (w - 0.5) * 1.8;
    return sm(0.27, 0.68, vn(sx, sy) * 0.65 + vn(sx * 2.1 + 5.2, sy * 2.1 + 5.2) * 0.35);
  };

  const bnd = (b: number, x: Float32Array) => {
    for (let i = 1; i <= GX; i++) {
      x[IX(i, 0)] = b === 2 ? -x[IX(i, 1)] : x[IX(i, 1)];
      x[IX(i, GY + 1)] = b === 2 ? -x[IX(i, GY)] : x[IX(i, GY)];
    }
    for (let j = 1; j <= GY; j++) {
      x[IX(0, j)] = b === 1 ? -x[IX(1, j)] : x[IX(1, j)];
      x[IX(GX + 1, j)] = b === 1 ? -x[IX(GX, j)] : x[IX(GX, j)];
    }
    x[IX(0, 0)] = 0.5 * (x[IX(1, 0)] + x[IX(0, 1)]);
    x[IX(GX + 1, 0)] = 0.5 * (x[IX(GX, 0)] + x[IX(GX + 1, 1)]);
    x[IX(0, GY + 1)] = 0.5 * (x[IX(1, GY + 1)] + x[IX(0, GY)]);
    x[IX(GX + 1, GY + 1)] = 0.5 * (x[IX(GX, GY + 1)] + x[IX(GX + 1, GY)]);
  };

  const project = (u: Float32Array, v: Float32Array, p: Float32Array, div: Float32Array) => {
    for (let j = 1; j <= GY; j++)
      for (let i = 1; i <= GX; i++) {
        const k = IX(i, j);
        div[k] = -0.5 * (u[k + 1] - u[k - 1] + v[k + GW] - v[k - GW]);
        p[k] = 0;
      }
    bnd(0, div);
    bnd(0, p);
    for (let n = 0; n < 14; n++) {
      for (let j = 1; j <= GY; j++)
        for (let i = 1; i <= GX; i++) {
          const k = IX(i, j);
          p[k] = (div[k] + p[k - 1] + p[k + 1] + p[k - GW] + p[k + GW]) * 0.25;
        }
      bnd(0, p);
    }
    for (let j = 1; j <= GY; j++)
      for (let i = 1; i <= GX; i++) {
        const k = IX(i, j);
        u[k] -= 0.5 * (p[k + 1] - p[k - 1]);
        v[k] -= 0.5 * (p[k + GW] - p[k - GW]);
      }
    bnd(1, u);
    bnd(2, v);
  };

  const advect = (b: number, d: Float32Array, d0: Float32Array, u: Float32Array, v: Float32Array, dt: number) => {
    for (let j = 1; j <= GY; j++)
      for (let i = 1; i <= GX; i++) {
        const k = IX(i, j);
        const x = cl(i - dt * u[k], 0.5, GX + 0.5);
        const y = cl(j - dt * v[k], 0.5, GY + 0.5);
        const i0 = Math.floor(x);
        const j0 = Math.floor(y);
        const s1 = x - i0;
        const t1 = y - j0;
        const a = IX(i0, j0);
        d[k] = (1 - s1) * ((1 - t1) * d0[a] + t1 * d0[a + GW]) + s1 * ((1 - t1) * d0[a + 1] + t1 * d0[a + 1 + GW]);
      }
    bnd(b, d);
  };

  for (let j = 0; j < GY + 2; j++)
    for (let i = 0; i < GW; i++) {
      fd[IX(i, j)] = base(i * 0.5, j * 0.5);
      fc[IX(i, j)] = (j - 0.5) / GY;
    }

  const colour = (y: number, o: number[]) => {
    const kk = cl(y * 5, 0, 4.999);
    const bi = Math.floor(kk);
    const bf = sm(0.78, 1, kk - bi);
    const a = RGB[bi];
    const b = RGB[Math.min(4, bi + 1)];
    for (let n = 0; n < 3; n++) o[n] = a[n] + (b[n] - a[n]) * bf;
  };

  const square = (g: CanvasRenderingContext2D, x: number, y: number, v: number, c: string) => {
    const r = CELL * 0.5 * (0.1 + 0.9 * cl(v, 0, 1)) - 1;
    if (r <= 0.05) return;
    g.globalAlpha = sm(0, 0.7, r);
    g.fillStyle = c;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  const updatePointer = (dt: number) => {
    if (!ptr || !hero) {
      P.on = false;
      P.vx = P.vy = 0;
      return;
    }
    const r = hero.canvas.getBoundingClientRect();
    const tx = ((ptr.x - r.left) * W) / r.width;
    const ty = ((ptr.y - r.top) * H) / r.height;
    const on = tx > -50 && tx < W + 50 && ty > -50 && ty < H + 50;
    if (on && P.on && dt > 0) {
      P.vx += ((tx - P.x) / dt - P.vx) * 0.5;
      P.vy += ((ty - P.y) / dt - P.vy) * 0.5;
    } else {
      P.vx = P.vy = 0;
    }
    P.x = tx;
    P.y = ty;
    P.on = on;
  };

  const simulate = (dt: number) => {
    const damp = Math.exp(-dt * 0.7);
    const pvx = P.vx / 6;
    const pvy = P.vy / 6;
    const px = P.x / 6 + 0.5;
    const py = P.y / 6 + 0.5;
    const sp = Math.min(1, Math.hypot(P.vx, P.vy) / 200);
    for (let j = 1; j <= GY; j++)
      for (let i = 1; i <= GX; i++) {
        const k = IX(i, j);
        const x = i * 0.11;
        const y = j * 0.11;
        const e = 0.02;
        const a = vn(x + t * 0.21, y + e - t * 0.13 + 7) - vn(x + t * 0.21, y - e - t * 0.13 + 7);
        const b = vn(x + e + t * 0.21, y - t * 0.13 + 7) - vn(x - e + t * 0.21, y - t * 0.13 + 7);
        fu[k] = fu[k] * damp + (a / e) * 30 * dt;
        fv[k] = fv[k] * damp - (b / e) * 30 * dt;
        if (P.on) {
          const dx = i - px;
          const dy = j - py;
          const gg = Math.exp(-(dx * dx + dy * dy) / 30);
          const m = Math.min(1, gg * dt * 26);
          fu[k] += (pvx * 1.3 - fu[k]) * m * sp;
          fv[k] += (pvy * 1.3 - fv[k]) * m * sp;
          fd[k] = Math.min(1.15, fd[k] + gg * dt * (1.2 + 3 * sp));
        }
        fd[k] += (base(i * 0.5, j * 0.5) - fd[k]) * dt * 0.9;
        fc[k] += ((j - 0.5) / GY - fc[k]) * dt * 0.6;
      }
    bnd(1, fu);
    bnd(2, fv);
    project(fu, fv, fu0, fv0);
    fu0.set(fu);
    fv0.set(fv);
    advect(1, fu, fu0, fu0, fv0, dt);
    advect(2, fv, fv0, fu0, fv0, dt);
    project(fu, fv, fu0, fv0);
    fd0.set(fd);
    advect(0, fd, fd0, fu, fv, dt);
    fc0.set(fc);
    advect(0, fc, fc0, fu, fv, dt);
    const bd = Math.exp(-dt / 3.2);
    for (const b of B) {
      for (let k = 0; k < GS; k++) fd0[k] = b[k] * bd;
      advect(0, b, fd0, fu, fv, dt);
    }
  };

  const grown = (pos: number, jitter: number) => sm(0, 1, (reveal * 1.4 - pos * 0.75 - jitter * 0.25) / 0.4);

  const drawHero = (g: CanvasRenderingContext2D) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (let cy = 0; cy < CY; cy++)
      for (let cx = 0; cx < CX; cx++) {
        const k = IX(cx * 2 + 1, cy * 2 + 1);
        const d = (fd[k] + fd[k + 1] + fd[k + GW] + fd[k + GW + 1]) * 0.25;
        const c = (fc[k] + fc[k + 1] + fc[k + GW] + fc[k + GW + 1]) * 0.25;
        const ux = cl((fu[k] + fu[k + 1]) * 0.22, -4, 4);
        const uy = cl((fv[k] + fv[k + GW]) * 0.22, -4, 4);
        colour(c, col);
        const ba = (B[3][k] + B[3][k + 1] + B[3][k + GW] + B[3][k + GW + 1]) * 0.25;
        if (ba > 0.01) {
          const m = Math.min(1, ba * 1.4);
          for (let n = 0; n < 3; n++) col[n] += ((B[n][k] + B[n][k + 1] + B[n][k + GW] + B[n][k + GW + 1]) * 0.25 / ba - col[n]) * m;
        }
        const size = sm(0.22, 0.72, d) * grown(cx / CX, hs(cx, cy));
        square(g, (cx + 0.5) * CELL + ux, (cy + 0.5) * CELL + uy, size, `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`);
      }
    g.globalAlpha = 1;
  };

  const drawChips = (dt: number) => {
    for (const c of chips) {
      c.hover += ((c.over ? 1 : 0) - c.hover) * (dt ? 1 - Math.exp(-dt * 9) : 1);
      c.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.g.clearRect(0, 0, CHIP_W, CHIP_H);
      c.g.fillStyle = PALETTE[c.colour];
      for (let r = 0; r < 4; r++)
        for (let x = 0; x < 9; x++) {
          let v = sm(0.25, 0.8, vn(x * 0.42 + c.seed + t * 0.22, r * 0.62 + c.seed * 1.7 - t * 0.09));
          v += (1 - v) * c.hover;
          const s = (0.8 + 4.4 * v) * grown(x / 9, fr(c.seed));
          c.g.globalAlpha = sm(0.9, 1.6, s);
          c.g.fillRect(x * 6 + (6 - s) / 2, r * 6 + (6 - s) / 2, s, s);
        }
      c.g.globalAlpha = 1;
    }
  };

  const squirt = (x: number, y: number, dx: number, dy: number, rad: number, ci: number, force: number) => {
    const c = RGB[ci];
    for (let j = 1; j <= GY; j++)
      for (let i = 1; i <= GX; i++) {
        const ex = i - x;
        const ey = j - y;
        const w = Math.exp(-(ex * ex + ey * ey) / rad);
        if (w < 0.01) continue;
        const k = IX(i, j);
        fu[k] += dx * force * w;
        fv[k] += dy * force * w;
        fd[k] = Math.min(1.15, fd[k] + w * 1.1);
        const a = Math.min(1, w * 1.6);
        const keep = 1 - a;
        B[0][k] = B[0][k] * keep + c[0] * a;
        B[1][k] = B[1][k] * keep + c[1] * a;
        B[2][k] = B[2][k] * keep + c[2] * a;
        B[3][k] = B[3][k] * keep + a;
      }
  };

  const burst = () => {
    if (!P.on) return;
    const sp = Math.hypot(P.vx, P.vy);
    const a = sp > 40 ? Math.atan2(P.vy, P.vx) : shot * 2.4;
    for (let i = 0; i < 4; i++)
      squirt(P.x / 6 + 0.5 + Math.cos(a) * i * 2.2, P.y / 6 + 0.5 + Math.sin(a) * i * 2.2, Math.cos(a), Math.sin(a), 11, shot % 5, 95 - i * 14);
    shot++;
  };

  const frame = (now: number) => {
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 0;
    last = now;
    if (!still || P.on) t += dt;
    reveal = Math.min(1, reveal + dt / REVEAL_SECONDS);
    updatePointer(dt);
    if (hero) {
      simulate(dt);
      drawHero(hero.g);
    }
    drawChips(dt);
    raf = requestAnimationFrame(frame);
  };

  const ensureRunning = () => {
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  const stopIfIdle = () => {
    if (!hero && chips.size === 0 && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const onMove = (e: PointerEvent) => {
    ptr = { x: e.clientX, y: e.clientY };
  };
  const onLeave = () => {
    ptr = null;
  };
  const onDown = (e: PointerEvent) => {
    ptr = { x: e.clientX, y: e.clientY };
    updatePointer(0);
    burst();
  };

  return {
    attachHero: (canvas) => {
      const g = canvas.getContext('2d');
      if (!g) return () => {};
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      hero = { canvas, g };
      window.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('pointerleave', onLeave);
      canvas.addEventListener('pointerdown', onDown);
      ensureRunning();
      return () => {
        window.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('pointerdown', onDown);
        if (hero?.canvas === canvas) hero = null;
        stopIfIdle();
      };
    },
    addChip: (canvas, key, colour) => {
      const g = canvas.getContext('2d')!;
      canvas.width = CHIP_W * dpr;
      canvas.height = CHIP_H * dpr;
      const chip: Chip = { g, seed: seedOf(key) * 60, colour, hover: 0, over: false };
      chips.add(chip);
      ensureRunning();
      return {
        setOver: (over) => {
          chip.over = over;
        },
        remove: () => {
          chips.delete(chip);
          stopIfIdle();
        },
      };
    },
    poke: (fraction, ci) => {
      if (!hero) return;
      for (let i = 0; i < 4; i++) squirt(2 + i * 2.5, 1 + fraction * GY, 1, 0, 9, ci, 70 - i * 12);
    },
  };
};
