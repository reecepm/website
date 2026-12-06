import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry, ColorScheme, ExperimentEntry, SocialEntry, ThemeContent } from '@/theme-runtime/types';
import { BAYER, createMatrix, EXPERIMENT_HUE_HEX, INKS, type Matrix } from './dither';
import { swapScheme } from './scheme-dissolve';
import { meta } from './meta';
import './theme.css';

const OUT_MS = 180;

const MatrixContext = createContext<Matrix | null>(null);
const SchemeContext = createContext<ColorScheme>('light');

const monthYear = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase();

const yearRange = (range: string) => {
  const [from, to] = range.split('–').map((s) => s.trim());
  const start = from?.match(/\d{4}/)?.[0];
  if (!start || !to) return range;
  if (to === 'now') return `${start}—NOW`;
  const end = to.match(/\d{4}/)?.[0];
  return end ? `${start}—${end}` : range;
};

const experimentName = (title: string) => title.split(': ')[0];

const SOCIAL_LABELS: Record<string, string> = { twitter: 'X', github: 'GitHub', linkedin: 'LinkedIn' };
const socialLabel = (s: SocialEntry) =>
  s.url.startsWith('mailto:') ? s.url.slice('mailto:'.length) : (SOCIAL_LABELS[s.name] ?? s.name);

const external = (url: string) =>
  url.startsWith('/') || url.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' };

const DitherMark = ({ cols, rows, tone }: { cols: number; rows: number; tone: 'ink' | 'blue' }) => {
  const scheme = useContext(SchemeContext);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const { ink, blue } = INKS[scheme];
    const color = tone === 'blue' ? blue : ink;
    const img = g.createImageData(cols, rows);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const on = (x + 0.5) / cols > BAYER[(y & 7) * 8 + (x & 7)];
        const i = (y * cols + x) * 4;
        img.data[i] = color[0];
        img.data[i + 1] = color[1];
        img.data[i + 2] = color[2];
        img.data[i + 3] = on ? 255 : 0;
      }
    g.putImageData(img, 0, 0);
  }, [scheme, cols, rows, tone]);
  return <canvas ref={ref} width={cols} height={rows} className="lm-mark" style={{ width: cols * 2, height: rows * 2 }} aria-hidden="true" />;
};

const Plate = () => {
  const matrix = useContext(MatrixContext);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (matrix && ref.current ? matrix.attachPlate(ref.current) : undefined), [matrix]);
  return <canvas ref={ref} className="lm-plate" aria-hidden="true" />;
};

const Section = ({ id, label, count, children }: { id?: string; label: string; count?: number; children: ReactNode }) => (
  <section id={id} className="lm-section">
    <h2 className="lm-head">
      <span className="lm-head-label">
        <DitherMark cols={13} rows={6} tone="ink" />
        {label}
      </span>
      {count !== undefined && <span className="lm-mono lm-count">{String(count).padStart(2, '0')}</span>}
    </h2>
    {children}
  </section>
);

const Row = ({ href, title, note, date, detail }: { href?: string; title: string; note?: string; date: string; detail?: string }) => {
  const head = (
    <>
      <span className="lm-row-title">{title}</span>
      {note && <span className="lm-row-note">{note}</span>}
      <span className="lm-mono lm-row-date">{date}</span>
    </>
  );
  return (
    <div className="lm-row" tabIndex={href ? undefined : 0}>
      {href ? (
        <a className="lm-row-head" href={href} {...external(href)}>
          {head}
        </a>
      ) : (
        <div className="lm-row-head">{head}</div>
      )}
      {detail && (
        <div className="lm-detail">
          <div>
            <p>{detail}</p>
          </div>
        </div>
      )}
    </div>
  );
};

const Card = ({ experiment, index }: { experiment: ExperimentEntry; index: number }) => {
  const matrix = useContext(MatrixContext);
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<ReturnType<Matrix['addCard']> | null>(null);
  useEffect(() => {
    if (!matrix || !ref.current) return;
    const h = matrix.addCard(ref.current, index);
    handle.current = h;
    return () => {
      h.remove();
      handle.current = null;
    };
  }, [matrix, index]);
  const over = (on: boolean) => () => handle.current?.setOver(on);
  return (
    <a
      className="lm-card"
      href={`/experiments/${experiment.id}`}
      style={{ ['--lm-hue' as string]: EXPERIMENT_HUE_HEX[index % EXPERIMENT_HUE_HEX.length] }}
      onPointerEnter={over(true)}
      onPointerLeave={over(false)}
      onFocus={over(true)}
      onBlur={over(false)}
    >
      <canvas ref={ref} className="lm-glyph" aria-hidden="true" />
      <span>
        <strong>{experimentName(experiment.title)}</strong>
        <em className="lm-mono">{monthYear(experiment.date)}</em>
      </span>
    </a>
  );
};

const PostRows = ({ items }: { items: BlogEntry[] }) =>
  items.map((p) => <Row key={p.id} href={`/blog/${p.id}`} title={p.title} date={monthYear(p.date)} />);

const Landing = ({ content }: { content: ThemeContent }) => {
  const current = content.experience.find((e) => /now$/i.test(e.dateRange.trim()));
  return (
    <>
      {current && (
        <div className="lm-mono lm-now">
          <DitherMark cols={30} rows={7} tone="blue" />
          NOW ▸ {current.role.toUpperCase()} @ {current.company.toUpperCase()}
        </div>
      )}
      <Section id="work" label="Work" count={content.experience.length}>
        {content.experience.map((job) => (
          <Row key={job.company} href={job.url} title={job.company} note={job.role} date={yearRange(job.dateRange)} detail={job.description} />
        ))}
      </Section>
      <Section label="Writing" count={content.blog.length}>
        <PostRows items={content.blog} />
      </Section>
      <Section label="Experiments" count={content.experiments.length}>
        <div className="lm-cards">
          {content.experiments.map((e, i) => (
            <Card key={e.id} experiment={e} index={i} />
          ))}
        </div>
      </Section>
    </>
  );
};

const Back = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="lm-mono lm-back">
    ← {label}
  </a>
);

const Article = ({ kicker, title, description, children, back }: { kicker: ReactNode; title: string; description?: string; children?: ReactNode; back: ReactNode }) => (
  <article className="lm-article">
    <header>
      <div className="lm-mono lm-kicker">{kicker}</div>
      <h1 className="lm-head">{title}</h1>
      {description && <p className="lm-lede">{description}</p>}
    </header>
    {children}
    {back}
  </article>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    if (!post) return <Article kicker="WRITING" title="Post not found" back={<Back href="/blog" label="ALL WRITING" />} />;
    return (
      <Article kicker={`WRITING · ${monthYear(post.date)}`} title={post.title} description={post.description} back={<Back href="/blog" label="ALL WRITING" />}>
        <ProseHtml className="lm-prose" html={post.body} />
      </Article>
    );
  }
  if (path === '/blog') {
    return (
      <Section label="Writing" count={content.blog.length}>
        <PostRows items={content.blog} />
      </Section>
    );
  }
  const experimentId = path.match(/^\/experiments\/(.+)$/)?.[1];
  if (experimentId) {
    const exp = content.experiments.find((e) => e.id === experimentId);
    if (!exp) return <Article kicker="EXPERIMENTS" title="Experiment not found" back={<Back href="/experiments" label="ALL EXPERIMENTS" />} />;
    return (
      <Article
        kicker={
          <>
            EXPERIMENT · {(exp.period ?? monthYear(exp.date)).toUpperCase()}
            {exp.github && (
              <>
                {' · '}
                <a href={exp.github} {...external(exp.github)}>
                  GITHUB ↗
                </a>
              </>
            )}
          </>
        }
        title={exp.title}
        description={exp.description}
        back={<Back href="/experiments" label="ALL EXPERIMENTS" />}
      >
        {exp.body && <ProseHtml className="lm-prose" html={exp.body} />}
      </Article>
    );
  }
  if (path === '/experiments') {
    return (
      <Section label="Experiments" count={content.experiments.length}>
        <div className="lm-cards">
          {content.experiments.map((e, i) => (
            <Card key={e.id} experiment={e} index={i} />
          ))}
        </div>
      </Section>
    );
  }
  return <Landing content={content} />;
};

const SchemeToggle = ({ scheme, onToggle }: { scheme: ColorScheme; onToggle: (el: HTMLElement) => void }) => (
  <button
    type="button"
    onClick={(e) => onToggle(e.currentTarget)}
    className="lm-scheme"
    aria-label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
  >
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {scheme === 'dark' ? (
        <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" />
      ) : (
        <>
          <circle cx="8" cy="8" r="2.8" />
          <path d="M8 1.6v1.2M8 13.2v1.2M1.6 8h1.2M13.2 8h1.2M3.5 3.5l.85.85M11.65 11.65l.85.85M3.5 12.5l.85-.85M11.65 4.35l.85-.85" />
        </>
      )}
    </svg>
  </button>
);

const section = (path: string) =>
  path.startsWith('/blog') ? 'writing' : path.startsWith('/experiments') ? 'experiments' : 'index';

export default function LedMatrix({ content, pathname }: ThemeComponentProps) {
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'light');
  const [matrix] = useState(() => createMatrix(scheme));
  useHoverAccordion('.lm-row', '.lm-detail');
  const [shown, setShown] = useState(pathname);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => matrix.setScheme(scheme), [matrix, scheme]);

  useEffect(() => {
    if (pathname === shown) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(pathname);
      return;
    }
    setLeaving(true);
    const timer = window.setTimeout(() => {
      setShown(pathname);
      setLeaving(false);
    }, OUT_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, shown]);

  const navRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    if (target) {
      target.scrollIntoView();
      return;
    }
    const nav = navRef.current;
    if (!nav || getComputedStyle(nav.parentElement!).position === 'sticky') {
      window.scrollTo(0, 0);
      return;
    }
    const top = Math.max(0, nav.getBoundingClientRect().top + window.scrollY - 24);
    if (window.scrollY > top) window.scrollTo(0, top);
  }, [shown]);

  const { profile } = content;
  const current = section(shown);
  const link = (href: string, key: string, label: string) => (
    <a href={href} aria-current={current === key ? 'page' : undefined}>
      {label}
    </a>
  );

  const socials = content.socials.map((s) => (
    <a key={s.name} href={s.url} {...external(s.url)}>
      {socialLabel(s)}
    </a>
  ));
  const toggle = (
    <SchemeToggle
      scheme={scheme}
      onToggle={(el) => swapScheme(el, () => setScheme(scheme === 'dark' ? 'light' : 'dark'))}
    />
  );

  return (
    <ContentProvider content={content}>
      <MatrixContext.Provider value={matrix}>
        <SchemeContext.Provider value={scheme}>
          <div className="lm-page">
            <aside className="lm-side">
              <Plate />
              <div>
                <h1 className="lm-head lm-name">{profile.name}</h1>
                <div className="lm-role">
                  {profile.role} · {profile.focus} · {profile.location}
                </div>
              </div>
              <p className="lm-bio">{profile.bio}</p>
              <nav ref={navRef} className="lm-head lm-nav">
                {link('/', 'index', 'Index')}
                {link('/blog', 'writing', 'Writing')}
                {link('/experiments', 'experiments', 'Experiments')}
                <span className="lm-nav-scheme">{toggle}</span>
              </nav>
              <div className="lm-mono lm-links lm-links-side">
                {socials}
                {toggle}
              </div>
            </aside>
            <main key={shown} className="lm-main" data-leaving={leaving || undefined}>
              <View path={shown} content={content} />
              <div className="lm-mono lm-links lm-links-foot">{socials}</div>
            </main>
          </div>
        </SchemeContext.Provider>
      </MatrixContext.Provider>
    </ContentProvider>
  );
}
