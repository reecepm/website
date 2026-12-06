import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { flushSync } from 'react-dom';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry, ColorScheme, ExperienceEntry, ExperimentEntry, ThemeContent } from '@/theme-runtime/types';
import Field from './Field';
import { meta } from './meta';
import './theme.css';
import { plainSchemeSwap } from '@/theme-runtime/scheme-swap';

const swapScheme = (apply: () => void) => {
  const start = (document as unknown as { startViewTransition?: (cb: () => void) => { finished: Promise<void> } })
    .startViewTransition;
  if (plainSchemeSwap(apply) || typeof start !== 'function') return;
  const root = document.documentElement;
  root.dataset.schemeSwap = 'half-field';
  start
    .call(document, () => flushSync(apply))
    .finished.catch(() => {})
    .finally(() => delete root.dataset.schemeSwap);
};


const monthYear = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

const shortRange = (range: string) => {
  const [from, to] = range.split('–').map((s) => s.trim());
  if (!to) return range;
  if (to === 'now') return `${from} – now`;
  const start = from.match(/\d{4}/)?.[0];
  const end = to.match(/\d{4}/)?.[0];
  return start && end ? `${start} – ${end.slice(2)}` : range;
};

const experimentName = (title: string) => title.split(': ')[0];

const OUT_MS = 180;

const isExternal = (url: string) => !url.startsWith('/') && !url.startsWith('#');

const Row = ({ href, title, note, date }: { href?: string; title: string; note?: string; date: string }) => {
  const body = (
    <>
      <span className="hf-row-title">{title}</span>
      {note && <span className="hf-row-note">{note}</span>}
      <span className="hf-mono hf-row-date">{date}</span>
    </>
  );
  if (!href) return <div className="hf-row">{body}</div>;
  return (
    <a
      className="hf-row"
      href={href}
      target={isExternal(href) ? '_blank' : undefined}
      rel={isExternal(href) ? 'noopener noreferrer' : undefined}
    >
      {body}
    </a>
  );
};

const Section = ({ id, label, children }: { id?: string; label: string; children: ReactNode }) => (
  <section id={id} className="hf-section">
    <h2 className="hf-mono hf-label">{label}</h2>
    {children}
  </section>
);

const SchemeContext = createContext<{ scheme: ColorScheme; toggle: () => void }>({
  scheme: 'dark',
  toggle: () => {},
});

const SchemeToggle = () => {
  const { scheme, toggle } = useContext(SchemeContext);
  return (
    <button
      type="button"
      onClick={toggle}
      className="hf-scheme"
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
};

const Nav = () => (
  <nav className="hf-mono hf-nav">
    <a href="/" className="hf-mark">
      reece.so
    </a>
    <div className="hf-nav-links">
      <a href="/blog">writing</a>
      <a href="/experiments">experiments</a>
      <SchemeToggle />
    </div>
  </nav>
);

const WorkRows = ({ items }: { items: ExperienceEntry[] }) =>
  items.map((job) => (
    <div key={job.company} className="hf-job" tabIndex={job.url ? undefined : 0}>
      <Row href={job.url} title={job.company} note={job.role} date={shortRange(job.dateRange)} />
      <div className="hf-job-detail">
        <div>
          <p>{job.description}</p>
        </div>
      </div>
    </div>
  ));

const PostRows = ({ items }: { items: BlogEntry[] }) =>
  items.map((post) => <Row key={post.id} href={`/blog/${post.id}`} title={post.title} date={monthYear(post.date)} />);

const ExperimentRows = ({ items }: { items: ExperimentEntry[] }) =>
  items.map((exp) => (
    <Row key={exp.id} href={`/experiments/${exp.id}`} title={experimentName(exp.title)} date={monthYear(exp.date)} />
  ));

const Landing = ({ content }: { content: ThemeContent }) => {
  const { profile } = content;
  return (
    <>
      <Nav />
      <header className="hf-intro">
        <div className="hf-name">
          <h1>{profile.name}</h1>
          <span className="hf-mono">
            {profile.role} · {profile.location} · {profile.focus}
          </span>
        </div>
        <p className="hf-bio">{profile.bio}</p>
      </header>
      <Section id="work" label="work">
        <WorkRows items={content.experience} />
      </Section>
      <Section label="writing">
        <PostRows items={content.blog} />
      </Section>
      <Section label="experiments">
        <ExperimentRows items={content.experiments} />
      </Section>
      <footer id="contact" className="hf-mono hf-socials">
        {content.socials.map((s) => (
          <a
            key={s.name}
            href={s.url}
            target={s.url.startsWith('mailto:') ? undefined : '_blank'}
            rel={s.url.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
          >
            {s.name}
          </a>
        ))}
      </footer>
    </>
  );
};

const Back = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="hf-mono hf-back">
    ← {label}
  </a>
);

const Article = ({ title, meta, children }: { title: string; meta: ReactNode; children: ReactNode }) => (
  <article className="hf-article">
    <header className="hf-article-head">
      <h1>{title}</h1>
      <div className="hf-mono hf-article-meta">{meta}</div>
    </header>
    {children}
  </article>
);

const PostView = ({ post }: { post: BlogEntry }) => (
  <>
    <Nav />
    <Article title={post.title} meta={<time dateTime={post.date.toISOString()}>{monthYear(post.date)}</time>}>
      <ProseHtml className="hf-prose" html={post.body} />
    </Article>
    <Back href="/blog" label="all writing" />
  </>
);

const ExperimentView = ({ experiment }: { experiment: ExperimentEntry }) => (
  <>
    <Nav />
    <Article
      title={experiment.title}
      meta={
        <>
          <span>{experiment.period ?? monthYear(experiment.date)}</span>
          {experiment.github && (
            <a href={experiment.github} target="_blank" rel="noopener noreferrer">
              github ↗
            </a>
          )}
        </>
      }
    >
      {experiment.description && <p className="hf-bio">{experiment.description}</p>}
      {experiment.body && <ProseHtml className="hf-prose" html={experiment.body} />}
    </Article>
    <Back href="/experiments" label="all experiments" />
  </>
);

const ListView = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <Nav />
    <Section label={label}>{children}</Section>
    <Back href="/" label="home" />
  </>
);

const NotFound = ({ label }: { label: string }) => (
  <>
    <Nav />
    <p className="hf-bio">{label}</p>
    <Back href="/" label="home" />
  </>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    return post ? <PostView post={post} /> : <NotFound label="Post not found." />;
  }
  if (path === '/blog') {
    return (
      <ListView label="writing">
        <PostRows items={content.blog} />
      </ListView>
    );
  }
  const experimentId = path.match(/^\/experiments\/(.+)$/)?.[1];
  if (experimentId) {
    const experiment = content.experiments.find((e) => e.id === experimentId);
    return experiment ? <ExperimentView experiment={experiment} /> : <NotFound label="Experiment not found." />;
  }
  if (path === '/experiments') {
    return (
      <ListView label="experiments">
        <ExperimentRows items={content.experiments} />
      </ListView>
    );
  }
  return <Landing content={content} />;
};

export default function HalfField({ content, pathname }: ThemeComponentProps) {
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'dark');
  useHoverAccordion('.hf-job', '.hf-job-detail');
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
      <SchemeContext.Provider value={{ scheme, toggle: () => swapScheme(() => setScheme(scheme === 'dark' ? 'light' : 'dark')) }}>
        <Field scheme={scheme} />
        <main key={shown} className="hf-page" data-leaving={leaving || undefined}>
          <View path={shown} content={content} />
        </main>
      </SchemeContext.Provider>
    </ContentProvider>
  );
}
