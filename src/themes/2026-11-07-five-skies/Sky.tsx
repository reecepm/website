import { useEffect, useRef } from 'react';

export type SkyConfig = {
  accent: string;
  shift: [number, number];
  night?: boolean;
  sunx: number;
  suny: number;
  skyhz: number;
  cloudhi: number;
  seed: number;
  colors: [string, string, string, string, string];
};

export const SKIES: Record<'home' | 'work' | 'writing' | 'experiments' | 'contact', SkyConfig> = {
  home: { accent: '#B4567A', shift: [0.03, 0.1], sunx: 0.3, suny: 0.45, skyhz: 0.82, cloudhi: 0.92, seed: 3, colors: ['#2A2550', '#6A4C8C', '#D9799A', '#F7B79A', '#FFF0D6'] },
  work: { accent: '#3D74C9', shift: [0.08, 0], sunx: 0.62, suny: 0.86, skyhz: 0.62, cloudhi: 0.99, seed: 8, colors: ['#1D3F8F', '#3D74C9', '#8FBBEA', '#DDEBF8', '#FFFFFF'] },
  writing: { accent: '#C2562F', shift: [-0.06, -0.12], sunx: 0.72, suny: 0.62, skyhz: 0.7, cloudhi: 0.97, seed: 14, colors: ['#2B4A86', '#5F86B8', '#E9B872', '#F8DDA0', '#FFF7DC'] },
  experiments: { accent: '#E4572E', shift: [0.02, -0.09], sunx: 0.55, suny: 0.5, skyhz: 0.86, cloudhi: 0.9, seed: 21, colors: ['#1B1F4B', '#4B3F84', '#C75B7A', '#F59E5B', '#FCE2A8'] },
  contact: { accent: '#4A5C98', shift: [0.08, 0.04], night: true, sunx: 0.3, suny: 0.8, skyhz: 0.3, cloudhi: 0.72, seed: 30, colors: ['#05060F', '#0E1230', '#1E2A5C', '#4A5C98', '#C9D4F0'] },
};

const FRAGMENT = `precision highp float;
uniform vec2 u_resolution; uniform vec3 u_c0,u_c1,u_c2,u_c3,u_c4;
uniform float u_sunx,u_suny,u_skyhz,u_cloudhi,u_stars,u_px,u_seed,u_drift,u_time;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+u_seed)*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float b4(vec2 a){return b2(.5*a)*.25+b2(a);}
float b8(vec2 a){return b4(.5*a)*.25+b2(a);}
float starfield(vec2 pc){vec2 o=vec2(-2.4,.9)*u_drift;vec2 q=pc+.5-o;vec2 g=floor(q/6.);float s=0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=g+vec2(x,y);if(h(c+41.)>.45)continue;vec2 sp=(c+.15+.7*vec2(h(c+7.),h(c+13.)))*6.;vec2 e=max(1.-abs(q-sp),0.);
float r=h(c+23.);float tw=.7+.3*sin(u_time*(.8+1.6*r)+r*40.);s=max(s,e.x*e.y*(.55+.45*h(c+29.))*tw);}return s;}
vec3 ramp(float i){if(i<.5)return u_c0;if(i<1.5)return u_c1;if(i<2.5)return u_c2;if(i<3.5)return u_c3;return u_c4;}
void main(){vec2 pc=floor(gl_FragCoord.xy/u_px);vec2 uv=(pc+.5)*u_px/u_resolution;float asp=u_resolution.x/u_resolution.y;float hz=.42;float t;float st=0.;
vec2 sp=vec2(u_sunx,u_suny);float d=length((uv-sp)*vec2(asp,1.));
if(uv.y>hz){float k=(uv.y-hz)/(1.-hz);t=mix(u_skyhz,.04,pow(k,.75));t+=exp(-d*5.)*.45;float ci=fbm(vec2(uv.x*asp*2.5+u_seed+u_drift*.4,uv.y*22.));t+=smoothstep(.55,.75,ci)*.14*(1.-k);
if(u_stars>0.)st=starfield(pc)*smoothstep(.1,.3,k)*smoothstep(.085,.11,d);if(d<.085)t=1.;}
else{float p=(hz-uv.y)/hz;float z=1./(p+.14);vec2 q=vec2((uv.x-.5)*asp*z*3.2+u_seed*7.+u_drift*z,z*1.7);float w=fbm(q*.5);float c=fbm(q+w);float cf=fbm(q+w+vec2((u_sunx-uv.x)*.6,.3));
float lit=clamp((c-cf)*4.5+.5,0.,1.);float sunw=exp(-abs(uv.x-u_sunx)*2.2);t=mix(.14,u_cloudhi,lit*(.6+.4*sunw))+smoothstep(.5,.75,c)*.12;t=mix(t,min(1.,u_skyhz+.08+.1*sunw),exp(-p*9.));}
t=clamp(t,0.,.999)*4.;float i=floor(t);float f=fract(t);float th=b8(pc)+1./128.;vec3 col=f>th?ramp(i+1.):ramp(i);gl_FragColor=vec4(mix(col,u_c4,min(1.,st*1.5)),1.);}`;

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';


const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const MORPH_MS = 900;

type Look = { colors: number[]; sunx: number; suny: number; skyhz: number; cloudhi: number };
const lookOf = (sky: SkyConfig): Look => ({
  colors: sky.colors.flatMap(hex),
  sunx: sky.sunx,
  suny: sky.suny,
  skyhz: sky.skyhz,
  cloudhi: sky.cloudhi,
});
const mixLook = (a: Look, b: Look, e: number): Look => ({
  colors: a.colors.map((v, i) => v + (b.colors[i] - v) * e),
  sunx: a.sunx + (b.sunx - a.sunx) * e,
  suny: a.suny + (b.suny - a.suny) * e,
  skyhz: a.skyhz + (b.skyhz - a.skyhz) * e,
  cloudhi: a.cloudhi + (b.cloudhi - a.cloudhi) * e,
});

type Controls = { setSky: (sky: SkyConfig) => void; setProgress: (p: number) => void };

export default function Sky({ sky, progress, className }: { sky: SkyConfig; progress?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const controls = useRef<Controls | null>(null);
  const initial = useRef({ sky, controlled: progress !== undefined });
  const shownSky = useRef(sky);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const gl = canvas?.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
    if (!canvas || !host || !gl) return;
    const first = initial.current.sky;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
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
    const u = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform1f(u('u_stars'), first.night ? 1 : 0);
    gl.uniform1f(u('u_seed'), first.seed);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let shift = first.shift;
    let look = lookOf(first);
    let morph: { from: Look; to: Look; t0: number } | null = null;
    let p = 0;
    let pTarget = 0;
    let visible = false;
    let raf = 0;
    let last = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      for (let i = 0; i < 5; i++) gl.uniform3f(u(`u_c${i}`), look.colors[i * 3], look.colors[i * 3 + 1], look.colors[i * 3 + 2]);
      gl.uniform2f(u('u_resolution'), w, h);
      gl.uniform1f(u('u_px'), 3 * dpr);
      gl.uniform1f(u('u_cloudhi'), look.cloudhi);
      gl.uniform1f(u('u_sunx'), look.sunx + shift[0] * p);
      gl.uniform1f(u('u_suny'), look.suny + shift[1] * p);
      gl.uniform1f(u('u_skyhz'), look.skyhz + (shift[1] < 0 ? 0.06 : -0.03) * p);
      gl.uniform1f(u('u_drift'), 0.9 * p);
      gl.uniform1f(u('u_time'), performance.now() / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      host.style.setProperty('--sky-p', p.toFixed(3));
    };

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      let busy = false;
      if (Math.abs(pTarget - p) > 0.002) {
        p += (pTarget - p) * (1 - Math.exp(-dt * (pTarget > p ? 4.5 : 3.2)));
        busy = true;
      } else p = pTarget;
      if (morph) {
        const e = easeInOut(Math.min(1, (now - morph.t0) / MORPH_MS));
        look = mixLook(morph.from, morph.to, e);
        if (e >= 1) morph = null;
        else busy = true;
      }
      draw();
      const twinkle = first.night && visible && !reduced;
      raf = busy || twinkle ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => {
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    controls.current = {
      setSky: (next) => {
        shift = next.shift;
        morph = { from: look, to: lookOf(next), t0: performance.now() };
        if (reduced) {
          look = morph.to;
          morph = null;
        }
        wake();
      },
      setProgress: (next) => {
        pTarget = next;
        if (reduced) p = next;
        wake();
      },
    };

    const touch = window.matchMedia('(hover: none)').matches;
    const controlled = initial.current.controlled;
    const enter = () => controls.current?.setProgress(1);
    const leave = () => controls.current?.setProgress(0);
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!controlled && touch && entry.intersectionRatio >= 0.6) controls.current?.setProgress(1);
        if (visible) wake();
      },
      { threshold: [0, 0.6] },
    );
    io.observe(canvas);
    if (!controlled && !touch) {
      host.addEventListener('pointerenter', enter);
      host.addEventListener('pointerleave', leave);
    }
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    draw();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener('pointerenter', enter);
      host.removeEventListener('pointerleave', leave);
      controls.current = null;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  useEffect(() => {
    if (sky === shownSky.current) return;
    shownSky.current = sky;
    controls.current?.setSky(sky);
  }, [sky]);

  useEffect(() => {
    if (progress !== undefined) controls.current?.setProgress(progress);
  }, [progress]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
