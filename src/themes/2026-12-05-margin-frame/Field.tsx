import { useEffect, useRef } from 'react';
import type { ColorScheme } from '@/theme-runtime/types';

const OVERSCAN = 160;
const FRAME_BELOW_CONTENT = 150;
const OFFSCREEN_BUFFER = 80;

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';

const FRAGMENT = `precision highp float;
uniform vec2 u_view;
uniform float u_dpr, u_top, u_time, u_depth;
uniform vec4 u_hole;
uniform vec3 u_mouse;
uniform vec3 u_bg, u_sq0, u_sq1, u_plus, u_dot0, u_dot1;

float h(vec2 p, float s) { return fract(sin(dot(p, vec2(127.1, 311.7)) + s * 13.17) * 43758.5453); }
float vn(vec2 p, float s) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i, s), h(i + vec2(1.0, 0.0), s), f.x), mix(h(i + vec2(0.0, 1.0), s), h(i + vec2(1.0, 1.0), s), f.x), f.y);
}
float fbm(vec2 p, float s) {
  float a = 0.5;
  float t = 0.0;
  for (int i = 0; i < 4; i++) { t += a * vn(p, s); p *= 2.03; a *= 0.5; }
  return t / 0.9375;
}

float region(vec2 px, vec4 hole, float depth) {
  vec2 q = max(hole.xy - px, px - (hole.xy + hole.zw));
  return clamp(length(max(q, 0.0)) / (depth * u_depth), 0.0, 1.0);
}

vec4 layer(vec2 px, float shape, float size, float scale, float thr, float strength, float seed, float accent,
           vec3 fg, vec3 fg2, vec4 hole, float depth, vec2 drift) {
  float cell = 16.0;
  vec2 c = floor(px / cell);
  vec2 f = px - c * cell - 0.5 * cell;
  vec2 cp = (c + 0.5) * cell;
  float n = fbm(c / scale + seed * 3.1 + drift, seed);
  float rg = (region(cp, hole, depth) - 0.5) * strength;
  float md = length(cp - u_mouse.xy);
  rg += u_mouse.z * 0.32 * exp(-md * md / (150.0 * 150.0));
  float on = smoothstep(thr, thr + 0.07, n + rg);
  float r = cell * 0.5 * size * mix(0.35, 1.0, on);
  float cov = 0.0;
  if (shape < 0.5) {
    cov = on * (1.0 - smoothstep(r - 0.75, r + 0.75, length(f)));
  } else if (shape < 1.5) {
    float e = max(abs(f.x), abs(f.y));
    cov = on * (1.0 - smoothstep(r - 0.5, r + 0.5, e));
  } else {
    float e = min(abs(f.x), abs(f.y));
    float m = max(abs(f.x), abs(f.y));
    cov = on * (1.0 - smoothstep(0.5, 1.3, e)) * (1.0 - smoothstep(r - 0.5, r + 0.5, m));
  }
  float a = smoothstep(1.0 - accent - 0.04, 1.0 - accent + 0.04, vn(c / (scale * 0.6) + seed * 5.7 + 7.3 + drift * 0.7, seed));
  return vec4(mix(fg, fg2, a), cov);
}

vec3 over(vec3 base, vec4 l) { return mix(base, l.rgb, l.a); }

void main() {
  vec2 sp = vec2(gl_FragCoord.x, u_view.y * u_dpr - gl_FragCoord.y) / u_dpr;
  vec2 px = vec2(sp.x, sp.y + u_top);
  float t = u_time;
  vec4 hole = u_hole;
  vec2 inset = vec2(68.0, 50.0) * u_depth;
  vec4 inner = vec4(hole.xy + inset, hole.zw - 2.0 * inset);
  vec3 col = u_bg;
  col = over(col, layer(px, 1.0, 0.86, 9.0, 0.66, 1.6, 7.0, 0.18, u_sq0, u_sq1, hole, 200.0, vec2(t * 0.021, t * 0.013)));
  col = over(col, layer(px, 3.0, 0.6, 14.0, 0.5, 1.2, 21.0, 0.0, u_plus, u_plus, inner, 240.0, vec2(-t * 0.015, t * 0.01)));
  col = over(col, layer(px, 0.0, 0.62, 4.0, 0.8, 0.5, 3.0, 0.4, u_dot0, u_dot1, hole, 180.0, vec2(t * 0.03, -t * 0.02)));
  gl_FragColor = vec4(col, 1.0);
}`;

type Rgb = [number, number, number];
type Palette = { bg: Rgb; sq0: Rgb; sq1: Rgb; plus: Rgb; dot0: Rgb; dot1: Rgb };

const PALETTES: Record<ColorScheme, Palette> = {
  dark: {
    bg: [0.0784, 0.0745, 0.1098],
    sq0: [0.122, 0.373, 0.4],
    sq1: [0.18, 0.769, 0.714],
    plus: [0.227, 0.216, 0.314],
    dot0: [1, 0.31, 0.545],
    dot1: [1, 0.714, 0.153],
  },
  light: {
    bg: [0.949, 0.941, 0.914],
    sq0: [0.7, 0.835, 0.82],
    sq1: [0.06, 0.58, 0.53],
    plus: [0.79, 0.775, 0.82],
    dot0: [0.89, 0.2, 0.43],
    dot1: [0.88, 0.58, 0.04],
  },
};

const depthScale = (width: number) => {
  const t = Math.min(1, Math.max(0, (width - 400) / 700));
  return 0.12 + 0.88 * t * t * (3 - 2 * t);
};

export default function Field({ scheme }: { scheme: ColorScheme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const palette = useRef(PALETTES[scheme]);
  palette.current = PALETTES[scheme];

  useEffect(() => {
    const canvas = ref.current;
    const root = canvas?.closest<HTMLElement>('.mf-root');
    const page = root?.querySelector<HTMLElement>('.mf-page');
    const nav = root?.querySelector<HTMLElement>('.mf-nav');
    const gl = canvas?.getContext('webgl', { antialias: false });
    if (!canvas || !root || !page || !nav || !gl) return;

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
      depth: uniform('u_depth'),
      hole: uniform('u_hole'),
      mouse: uniform('u_mouse'),
      bg: uniform('u_bg'),
      sq0: uniform('u_sq0'),
      sq1: uniform('u_sq1'),
      plus: uniform('u_plus'),
      dot0: uniform('u_dot0'),
      dot1: uniform('u_dot1'),
    };

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const target = [0, 0, 0, 0];
    const hole = [0, 0, 0, 0];
    let settled = false;

    const measure = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = document.documentElement.clientWidth;
      height = window.innerHeight + OVERSCAN * 2;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.height = `${height}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const rootTop = root.getBoundingClientRect().top;
      const pageRect = page.getBoundingClientRect();
      const margin = Math.max(6, (width - pageRect.width) / 2 - 16);
      const navTop = nav.getBoundingClientRect().top - rootTop;
      const bottom = pageRect.bottom - rootTop;
      target[0] = margin;
      target[1] = navTop;
      target[2] = width - margin * 2;
      target[3] = bottom - navTop - FRAME_BELOW_CONTENT;
      if (!settled) {
        hole.splice(0, 4, ...target);
        settled = true;
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    window.addEventListener('resize', measure);

    const mouse = { x: -9999, y: -9999, cx: -9999, cy: -9999, a: 0, ta: 0 };
    const onMove = (e: PointerEvent) => {
      mouse.cx = e.clientX;
      mouse.cy = e.clientY;
      if (mouse.x < -999) {
        mouse.x = mouse.cx;
        mouse.y = mouse.cy;
      }
      mouse.ta = 1;
    };
    const onLeave = () => {
      mouse.ta = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    const start = performance.now();
    let last = start;
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const rootTop = root.getBoundingClientRect().top;
      const top = -rootTop - OVERSCAN;
      const ease = still ? 1 : 1 - Math.exp(-dt * 6);
      for (let i = 0; i < 3; i++) hole[i] += (target[i] - hole[i]) * ease;
      const offscreen = -rootTop + window.innerHeight + OFFSCREEN_BUFFER;
      const targetBottom = target[1] + target[3];
      let bottom = hole[1] + hole[3];
      if (bottom > offscreen) bottom = Math.max(offscreen, targetBottom);
      if (bottom <= offscreen) {
        bottom += (Math.min(targetBottom, offscreen) - bottom) * ease;
        if (targetBottom > offscreen && bottom >= offscreen - 1) bottom = targetBottom;
      }
      hole[3] = bottom - hole[1];
      mouse.x += (mouse.cx - mouse.x) * ease;
      mouse.y += (mouse.cy - rootTop - mouse.y) * ease;
      mouse.a += (mouse.ta - mouse.a) * (1 - Math.exp(-dt * 3));
      canvas.style.transform = `translateY(${top}px)`;
      const p = palette.current;
      gl.uniform2f(u.view, width, height);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.top, top);
      gl.uniform1f(u.time, still ? 0 : (now - start) / 1000);
      gl.uniform1f(u.depth, depthScale(width));
      gl.uniform4f(u.hole, hole[0], hole[1], hole[2], hole[3]);
      gl.uniform3f(u.mouse, mouse.x, mouse.y, mouse.a);
      gl.uniform3fv(u.bg, p.bg);
      gl.uniform3fv(u.sq0, p.sq0);
      gl.uniform3fv(u.sq1, p.sq1);
      gl.uniform3fv(u.plus, p.plus);
      gl.uniform3fv(u.dot0, p.dot0);
      gl.uniform3fv(u.dot1, p.dot1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="mf-fieldwrap" aria-hidden="true">
      <canvas ref={ref} className="mf-field" />
    </div>
  );
}
