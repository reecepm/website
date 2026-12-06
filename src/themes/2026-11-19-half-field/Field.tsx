import { useEffect, useRef } from 'react';
import { followViewport } from '@/theme-runtime/follow-viewport';
import type { ColorScheme } from '@/theme-runtime/types';

const FRAGMENT = `precision highp float;
uniform vec2 u_res;
uniform float u_dpr, u_t, u_k, u_x0, u_cell, u_op;
uniform vec2 u_m;
uniform vec3 u_bg, u_fg, u_hi;
const float SCALE = 7.0, THR = 0.66, STR = 1.9, SEED = 4.12;

float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + SEED * 13.17) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; }
  return s / 0.9375;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_dpr;
  if (p.x < u_x0 - 24.0) { gl_FragColor = vec4(u_bg, 1.0); return; }
  vec2 res = u_res / u_dpr;
  vec2 c0 = floor(p / u_cell);
  vec2 drift = vec2(u_t * 0.021, u_t * 0.013);
  float cov = 0.0;
  float lit = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = c0 + vec2(float(i), float(j));
    vec2 cc = (c + 0.5) * u_cell;
    vec2 q = c / SCALE + SEED * 3.1;
    float n = (0.5 * (fbm(q + drift) + fbm(q - drift + vec2(17.3, 9.1))) - 0.5) * 1.55 + 0.5;
    vec2 dm = cc - u_m;
    float g = exp(-dot(dm, dm) / 13000.0) * u_k;
    float u = cc.x / res.x;
    if (res.x < 1500.0) u = 0.4 + (cc.x - u_x0) / (res.x - u_x0) * 0.6;
    float keep = smoothstep(u_x0 - 4.0, u_x0 + 68.0, cc.x);
    float v = n + (u - 0.5) * STR + g * 0.1 * smoothstep(0.3, 0.45, u);
    float t = clamp((v - THR) / 0.3, 0.0, 1.0) * keep;
    float rr = u_cell * 0.46 * sqrt(t);
    vec2 ctr = cc - dm * g * 0.085 * u_cell / 12.0;
    float cv = step(0.02, t) * (1.0 - smoothstep(rr - 0.75, rr + 0.75, length(p - ctr)));
    if (cv > cov) { cov = cv; lit = g; }
  }
  vec3 col = mix(u_fg, u_hi, clamp(lit * 1.25, 0.0, 1.0));
  gl_FragColor = vec4(mix(u_bg, col, cov * u_op), 1.0);
}`;

type Rgb = [number, number, number];

const PALETTES: Record<ColorScheme, { bg: Rgb; fg: Rgb; hi: Rgb }> = {
  dark: { bg: [0.0784, 0.0784, 0.0784], fg: [0.791, 0.78, 0.755], hi: [1, 0.995, 0.97] },
  light: { bg: [0.945, 0.941, 0.922], fg: [0.2, 0.2, 0.19], hi: [0.02, 0.02, 0.02] },
};

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}';

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const layoutFor = (width: number) => ({
  x0: width >= 680 ? 600 : width * 0.45 + (600 - width * 0.45) * Math.max(0, (width - 390) / 290),
  cell: 6 + 6 * smoothstep(390, 1100, width),
  opacity: 0.16 + 0.84 * smoothstep(520, 820, width),
});

export default function Field({ scheme }: { scheme: ColorScheme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const palette = useRef(PALETTES[scheme]);
  palette.current = PALETTES[scheme];

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext('webgl', { antialias: false, alpha: false });
    if (!canvas || !gl) return;

    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(program, 0, 'a');
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = {
      res: uniform('u_res'),
      dpr: uniform('u_dpr'),
      t: uniform('u_t'),
      k: uniform('u_k'),
      m: uniform('u_m'),
      x0: uniform('u_x0'),
      cell: uniform('u_cell'),
      op: uniform('u_op'),
      bg: uniform('u_bg'),
      fg: uniform('u_fg'),
      hi: uniform('u_hi'),
    };

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dpr = 1;
    let layout = layoutFor(window.innerWidth);
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      layout = layoutFor(window.innerWidth);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    let pointer: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
    };
    const onLeave = () => {
      pointer = null;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') pointer = null;
    };

    let time = 0;
    let last = 0;
    let mx = 0;
    let my = 0;
    let pull = 0;
    let pullVelocity = 0;
    let seen = false;
    let raf = 0;
    const frame = (now: number) => {
      const dt = last ? Math.min(0.034, (now - last) / 1000) : 0;
      last = now;
      if (!still) time += dt;
      if (pointer) {
        if (!seen || (pull < 0.02 && pullVelocity <= 0)) {
          mx = pointer.x;
          my = pointer.y;
          seen = true;
        }
        const ease = 1 - Math.exp(-dt * 11);
        mx += (pointer.x - mx) * ease;
        my += (pointer.y - my) * ease;
      }
      pullVelocity += (((pointer ? 1 : 0) - pull) * 46 - pullVelocity * 8.5) * dt;
      pull += pullVelocity * dt;

      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.t, time);
      gl.uniform1f(u.k, pull);
      gl.uniform2f(u.m, mx, my);
      gl.uniform1f(u.x0, layout.x0);
      gl.uniform1f(u.cell, layout.cell);
      gl.uniform1f(u.op, layout.opacity);
      gl.uniform3fv(u.bg, palette.current.bg);
      gl.uniform3fv(u.fg, palette.current.fg);
      gl.uniform3fv(u.hi, palette.current.hi);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  useEffect(() => followViewport(ref.current!), []);

  return (
    <div className="hf-fieldwrap">
      <canvas ref={ref} className="hf-field" aria-hidden="true" />
    </div>
  );
}
