import { useEffect, useRef } from 'react';
import type { ColorScheme } from '@/theme-runtime/types';

const OVERSCAN = 160;

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';

const FRAGMENT = `precision highp float;
uniform vec2 u_view;
uniform float u_dpr, u_top, u_time, u_feather, u_alpha;
uniform vec2 u_hole;
uniform vec3 u_mouse;
uniform vec4 u_ripple;
uniform vec3 u_bg, u_minor, u_major;

const float SCALE = 520.0;
const float LINES = 10.0;
const float SEED = 4.0;

vec2 g2(vec2 i) {
  float a = 6.2831853 * fract(sin(dot(i, vec2(127.1, 311.7)) + SEED * 17.31) * 43758.5453);
  return vec2(cos(a), sin(a));
}
float pn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(g2(i), f);
  float b = dot(g2(i + vec2(1, 0)), f - vec2(1, 0));
  float c = dot(g2(i + vec2(0, 1)), f - vec2(0, 1));
  float d = dot(g2(i + vec2(1, 1)), f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float hsh(vec2 c) {
  c = mod(c, 512.0);
  return fract(sin(dot(c, vec2(41.3, 289.1)) * 0.013 + SEED) * 15731.743);
}

float height(vec2 px) {
  float t = u_time;
  vec2 p = px / SCALE;
  vec2 w = vec2(pn(p * 0.5 + vec2(3.7 + t * 0.07, 0.0)), pn(p * 0.5 + vec2(11.3, t * 0.06)));
  p += w * 0.6;
  float h = pn(p) * 0.75 + pn(p * 2.1 + 5.0 + vec2(t * 0.09, -t * 0.06)) * 0.22 + pn(p * 4.3 + 9.0) * 0.06;
  vec2 dm = px - u_mouse.xy;
  h += u_mouse.z * 0.3 * exp(-dot(dm, dm) / (160.0 * 160.0));
  float ring = length(px - u_ripple.xy) - u_ripple.z * 380.0;
  h += u_ripple.w * 0.09 * exp(-ring * ring / (70.0 * 70.0));
  return h * LINES + t * 0.32;
}

void main() {
  vec2 sp = vec2(gl_FragCoord.x, u_view.y * u_dpr - gl_FragCoord.y) / u_dpr;
  vec2 px = vec2(sp.x, sp.y + u_top);
  float cs = 6.0;
  vec2 c = floor(px / cs);
  vec2 cp = (c + 0.5) * cs;
  float outside = max(u_hole.x - cp.x, cp.x - u_hole.y);
  float m = clamp(outside / u_feather, 0.0, 1.0);
  if (m <= 0.001) { gl_FragColor = vec4(u_bg, 1.0); return; }
  float v = height(cp);
  float k = floor(v + 0.5);
  bool major = mod(k + 400.0, 4.0) < 0.5;
  float on = step(abs(v - k), major ? 0.095 : 0.11);
  vec2 f = px - cp;
  on *= step(max(abs(f.x), abs(f.y)), 0.5 * cs * 0.74 + 0.001);
  on *= step(hsh(c), m * m);
  gl_FragColor = vec4(mix(u_bg, major ? u_major : u_minor, on * u_alpha), 1.0);
}`;

type Rgb = [number, number, number];

const PALETTES: Record<ColorScheme, { bg: Rgb; minor: Rgb; major: Rgb }> = {
  light: { bg: [0.941, 0.945, 0.933], minor: [0.706, 0.745, 0.91], major: [0.184, 0.294, 0.847] },
  dark: { bg: [0.063, 0.075, 0.106], minor: [0.2, 0.235, 0.38], major: [0.49, 0.58, 1] },
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default function Field({ scheme }: { scheme: ColorScheme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const palette = useRef(PALETTES[scheme]);
  palette.current = PALETTES[scheme];

  useEffect(() => {
    const canvas = ref.current;
    const root = canvas?.closest<HTMLElement>('.ct-root');
    const column = root?.querySelector<HTMLElement>('.ct-column');
    const gl = canvas?.getContext('webgl', { antialias: false });
    if (!canvas || !root || !column || !gl) return;

    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = {
      view: uniform('u_view'),
      dpr: uniform('u_dpr'),
      top: uniform('u_top'),
      time: uniform('u_time'),
      feather: uniform('u_feather'),
      alpha: uniform('u_alpha'),
      hole: uniform('u_hole'),
      mouse: uniform('u_mouse'),
      ripple: uniform('u_ripple'),
      bg: uniform('u_bg'),
      minor: uniform('u_minor'),
      major: uniform('u_major'),
    };

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const hole = [0, 0];
    let feather = 240;
    let alpha = 1;

    const measure = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = document.documentElement.clientWidth;
      height = window.innerHeight + OVERSCAN * 2;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.height = `${height}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const r = column.getBoundingClientRect();
      const open = smooth(420, 760, width);
      const centre = (r.left + r.right) / 2;
      const half = (r.width / 2 + 20) * open;
      hole[0] = centre - half;
      hole[1] = centre + half;
      feather = 60 + 180 * smooth(420, 1100, width);
      alpha = 0.16 + 0.84 * smooth(560, 760, width);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    window.addEventListener('resize', measure);

    const mouse = { x: 0, y: 0, cx: 0, cy: 0, a: 0, ta: 0, seen: false };
    const ripple = { x: 0, y: 0, t: 99 };
    const onMove = (e: PointerEvent) => {
      mouse.cx = e.clientX;
      mouse.cy = e.clientY;
      mouse.ta = 1;
      if (!mouse.seen) {
        mouse.seen = true;
        mouse.x = e.clientX;
        mouse.y = e.clientY - root.getBoundingClientRect().top;
      }
    };
    const onLeave = () => {
      mouse.ta = 0;
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest('a, button')) return;
      ripple.x = e.clientX;
      ripple.y = e.clientY - root.getBoundingClientRect().top;
      ripple.t = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    const start = performance.now();
    let last = start;
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const rootTop = root.getBoundingClientRect().top;
      const k = 1 - Math.exp(-dt * 5);
      mouse.x += (mouse.cx - mouse.x) * k;
      mouse.y += (mouse.cy - rootTop - mouse.y) * k;
      mouse.a += (mouse.ta - mouse.a) * (1 - Math.exp(-dt * 2.5));
      ripple.t += dt;
      const rw = ripple.t < 3 ? Math.sin((Math.min(1, ripple.t * 4) * Math.PI) / 2) * Math.max(0, 1 - ripple.t / 3) : 0;
      const top = -rootTop - OVERSCAN;
      canvas.style.transform = `translateY(${top}px)`;
      const p = palette.current;
      gl.uniform2f(u.view, width, height);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.top, top);
      gl.uniform1f(u.time, still ? 0 : (now - start) / 1000);
      gl.uniform1f(u.feather, feather);
      gl.uniform1f(u.alpha, alpha);
      gl.uniform2f(u.hole, hole[0], hole[1]);
      gl.uniform3f(u.mouse, mouse.x, mouse.y, mouse.a);
      gl.uniform4f(u.ripple, ripple.x, ripple.y, ripple.t, rw);
      gl.uniform3fv(u.bg, p.bg);
      gl.uniform3fv(u.minor, p.minor);
      gl.uniform3fv(u.major, p.major);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="ct-fieldwrap" aria-hidden="true">
      <canvas ref={ref} className="ct-field" />
    </div>
  );
}
