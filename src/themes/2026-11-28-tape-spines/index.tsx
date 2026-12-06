import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry, ColorScheme, ExperimentEntry, ThemeContent } from '@/theme-runtime/types';
import { createInk, PALETTE, type Ink } from './ink';
import { meta } from './meta';
import './theme.css';
import { plainSchemeSwap } from '@/theme-runtime/scheme-swap';

const OUT_MS = 180;

const swapScheme = (origin: HTMLElement, apply: () => void) => {
  const start = (document as unknown as { startViewTransition?: (cb: () => void) => { finished: Promise<void> } })
    .startViewTransition;
  if (plainSchemeSwap(apply) || typeof start !== 'function') return;
  const root = document.documentElement;
  const r = origin.getBoundingClientRect();
  root.style.setProperty('--ts-origin-x', `${r.left + r.width / 2}px`);
  root.style.setProperty('--ts-origin-y', `${r.top + r.height / 2}px`);
  root.dataset.schemeSwap = 'tape-spines';
  start
    .call(document, () => flushSync(apply))
    .finished.catch(() => {})
    .finally(() => delete root.dataset.schemeSwap);
};

const InkContext = createContext<Ink | null>(null);

const monthYear = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

const yearRange = (range: string) => {
  const [from, to] = range.split('–').map((s) => s.trim());
  const start = from?.match(/\d{4}/)?.[0];
  if (!start || !to) return range;
  if (to === 'now') return `${start}–now`;
  const end = to.match(/\d{4}/)?.[0];
  return end ? `${start}–${end}` : range;
};

const experimentName = (title: string) => title.split(': ')[0];

const SOCIAL_LABELS: Record<string, string> = { twitter: 'Twitter', github: 'GitHub', linkedin: 'LinkedIn', email: 'Email' };

const external = (url: string) =>
  url.startsWith('/') || url.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' };

const Hero = () => {
  const ink = useContext(InkContext);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ink && ref.current ? ink.attachHero(ref.current) : undefined), [ink]);
  return <canvas ref={ref} className="ts-ink" aria-hidden="true" />;
};

type RowProps = {
  index: number;
  total: number;
  label?: string;
  title: string;
  note?: string;
  date: string;
  href?: string;
  detail?: string;
};

const Row = ({ index, total, label, title, note, date, href, detail }: RowProps) => {
  const ink = useContext(InkContext);
  const mark = useRef<HTMLCanvasElement>(null);
  const chip = useRef<ReturnType<Ink['addChip']> | null>(null);
  const colour = index % PALETTE.length;

  useEffect(() => {
    if (!ink || !mark.current) return;
    const handle = ink.addChip(mark.current, title, colour);
    chip.current = handle;
    return () => {
      handle.remove();
      chip.current = null;
    };
  }, [ink, title, colour]);

  const enter = () => {
    chip.current?.setOver(true);
    ink?.poke((index + 0.5) / total, colour);
  };
  const leave = () => chip.current?.setOver(false);

  const body = (
    <>
      <canvas ref={mark} className="ts-mark" aria-hidden="true" />
      <span className="ts-mono ts-cat">{label}</span>
      <span className="ts-row-text">
        <span className="ts-row-title">{title}</span>
        {note && <span className="ts-row-note">{note}</span>}
      </span>
      <span className="ts-mono ts-row-date">{date}</span>
      {detail && (
        <span className="ts-detail">
          <span>
            <span className="ts-detail-text">{detail}</span>
          </span>
        </span>
      )}
    </>
  );

  const handlers = { onPointerEnter: enter, onPointerLeave: leave, onFocus: enter, onBlur: leave };
  return href ? (
    <a className="ts-row" href={href} {...external(href)} {...handlers}>
      {body}
    </a>
  ) : (
    <div className="ts-row" tabIndex={0} {...handlers}>
      {body}
    </div>
  );
};

type Item = Omit<RowProps, 'index' | 'total' | 'label'>;

const Group = ({ id, label, items, offset, total }: { id?: string; label: string; items: Item[]; offset: number; total: number }) => (
  <section id={id} className="ts-group">
    <h2 className="ts-mono ts-group-label">{label}</h2>
    {items.map((item, i) => (
      <Row key={item.title} index={offset + i} total={total} label={i === 0 ? label : undefined} {...item} />
    ))}
  </section>
);

const postItems = (posts: BlogEntry[]): Item[] =>
  posts.map((p) => ({ title: p.title, date: monthYear(p.date), href: `/blog/${p.id}` }));

const experimentItems = (items: ExperimentEntry[]): Item[] =>
  items.map((e) => ({ title: experimentName(e.title), date: monthYear(e.date), href: `/experiments/${e.id}` }));

const Strip = () => (
  <div className="ts-strip" aria-hidden="true">
    {PALETTE.map((c) => (
      <i key={c} style={{ background: c }} />
    ))}
  </div>
);

const Landing = ({ content }: { content: ThemeContent }) => {
  const { profile } = content;
  const work: Item[] = content.experience.map((job) => ({
    title: job.company,
    note: job.role,
    date: yearRange(job.dateRange),
    href: job.url,
    detail: job.description,
  }));
  const posts = postItems(content.blog);
  const experiments = experimentItems(content.experiments);
  const total = work.length + posts.length + experiments.length;
  return (
    <>
      <section className="ts-hero">
        <div className="ts-hero-text">
          <h1>{profile.name}</h1>
          <Strip />
          <div className="ts-mono ts-role">
            {profile.role} / {profile.focus} / {profile.location}
          </div>
          <p className="ts-bio">{profile.bio}</p>
        </div>
        <Hero />
      </section>
      <div className="ts-library">
        <Group id="work" label="Work" items={work} offset={0} total={total} />
        <Group label="Writing" items={posts} offset={work.length} total={total} />
        <Group label="Experiments" items={experiments} offset={work.length + posts.length} total={total} />
      </div>
    </>
  );
};

const PageHead = ({ kicker, title, description }: { kicker: ReactNode; title: string; description?: string }) => (
  <header className="ts-head">
    <div className="ts-mono ts-role">{kicker}</div>
    <h1>{title}</h1>
    <Strip />
    {description && <p className="ts-bio">{description}</p>}
  </header>
);

const Back = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="ts-mono ts-back">
    ← {label}
  </a>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    if (!post) return <PageHead kicker="Writing" title="Post not found" />;
    return (
      <>
        <PageHead kicker={`Writing / ${monthYear(post.date)}`} title={post.title} description={post.description} />
        <ProseHtml className="ts-prose" html={post.body} />
        <Back href="/blog" label="All writing" />
      </>
    );
  }
  if (path === '/blog') {
    const posts = postItems(content.blog);
    return (
      <>
        <PageHead kicker="Index / Writing" title="Writing" />
        <div className="ts-library">
          <Group label="Writing" items={posts} offset={0} total={posts.length} />
        </div>
      </>
    );
  }
  const experimentId = path.match(/^\/experiments\/(.+)$/)?.[1];
  if (experimentId) {
    const exp = content.experiments.find((e) => e.id === experimentId);
    if (!exp) return <PageHead kicker="Experiments" title="Experiment not found" />;
    return (
      <>
        <PageHead
          kicker={
            <>
              Experiment / {exp.period ?? monthYear(exp.date)}
              {exp.github && (
                <>
                  {' / '}
                  <a href={exp.github} {...external(exp.github)}>
                    GitHub ↗
                  </a>
                </>
              )}
            </>
          }
          title={exp.title}
          description={exp.description}
        />
        {exp.body && <ProseHtml className="ts-prose" html={exp.body} />}
        <Back href="/experiments" label="All experiments" />
      </>
    );
  }
  if (path === '/experiments') {
    const items = experimentItems(content.experiments);
    return (
      <>
        <PageHead kicker="Index / Experiments" title="Experiments" />
        <div className="ts-library">
          <Group label="Experiments" items={items} offset={0} total={items.length} />
        </div>
      </>
    );
  }
  return <Landing content={content} />;
};

const SchemeToggle = ({ scheme, onToggle }: { scheme: ColorScheme; onToggle: (el: HTMLElement) => void }) => (
  <button
    type="button"
    onClick={(e) => onToggle(e.currentTarget)}
    className="ts-scheme"
    aria-label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
  >
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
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

const Nav = ({ path, toggle }: { path: string; toggle: ReactNode }) => {
  const current = section(path);
  return (
    <nav className="ts-nav">
      <a href="/" className="ts-mono ts-domain">
        reece.so
      </a>
      <span className="ts-nav-links">
        <a href="/" aria-current={current === 'index' ? 'page' : undefined}>
          Index
        </a>
        <a href="/blog" aria-current={current === 'writing' ? 'page' : undefined}>
          Writing
        </a>
        <a href="/experiments" aria-current={current === 'experiments' ? 'page' : undefined}>
          Experiments
        </a>
        {toggle}
      </span>
    </nav>
  );
};

export default function TapeSpines({ content, pathname }: ThemeComponentProps) {
  const [ink] = useState(createInk);
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'light');
  useHoverAccordion('.ts-row', '.ts-detail');
  const [shown, setShown] = useState(pathname);
  const [leaving, setLeaving] = useState(false);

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

  useLayoutEffect(() => {
    const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [shown]);

  return (
    <ContentProvider content={content}>
      <InkContext.Provider value={ink}>
        <div className="ts-page">
          <Nav
            path={shown}
            toggle={
              <SchemeToggle
                scheme={scheme}
                onToggle={(el) => swapScheme(el, () => setScheme(scheme === 'dark' ? 'light' : 'dark'))}
              />
            }
          />
          <main key={shown} className="ts-main" data-leaving={leaving || undefined}>
            <View path={shown} content={content} />
            <footer className="ts-mono ts-footer">
              {content.socials.map((s) => (
                <a key={s.name} href={s.url} {...external(s.url)}>
                  {SOCIAL_LABELS[s.name] ?? s.name}
                </a>
              ))}
            </footer>
          </main>
        </div>
      </InkContext.Provider>
    </ContentProvider>
  );
}
