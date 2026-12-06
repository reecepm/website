import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { flushSync } from 'react-dom';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry, ColorScheme, ExperimentEntry, SocialEntry, ThemeContent } from '@/theme-runtime/types';
import Field from './Field';
import { meta } from './meta';
import './theme.css';
import { plainSchemeSwap } from '@/theme-runtime/scheme-swap';

const swapScheme = (apply: () => void) => {
  const start = (document as unknown as { startViewTransition?: (cb: () => void) => { finished: Promise<void> } })
    .startViewTransition;
  if (plainSchemeSwap(apply) || typeof start !== 'function') return;
  const root = document.documentElement;
  root.dataset.schemeSwap = 'wind-field';
  start
    .call(document, () => flushSync(apply))
    .finished.catch(() => {})
    .finally(() => delete root.dataset.schemeSwap);
};


const OUT_MS = 180;

const monthYear = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

const yearRange = (range: string) => {
  const [from, to] = range.split('–').map((s) => s.trim());
  const start = from?.match(/\d{4}/)?.[0];
  if (!start || !to) return range;
  if (to === 'now') return `${start}–now`;
  const end = to.match(/\d{4}/)?.[0];
  return end ? `${start}–${end.slice(2)}` : range;
};

const experimentName = (title: string) => title.split(': ')[0];

const socialLabel = (s: SocialEntry) => {
  if (s.url.startsWith('mailto:')) return s.url.slice('mailto:'.length);
  if (s.name === 'twitter') return `X @${s.url.split('/').pop()}`;
  if (s.name === 'github') return 'GitHub';
  if (s.name === 'linkedin') return 'LinkedIn';
  return s.name;
};

const isExternal = (url: string) => !url.startsWith('/') && !url.startsWith('#');

const Item = ({ href, title, meta, children }: { href?: string; title: string; meta: string; children?: ReactNode }) => {
  const head = (
    <>
      <span className="wf-item-title">{title}</span>
      <span className="wf-mono wf-meta">{meta}</span>
    </>
  );
  return (
    <div className="wf-item" tabIndex={href ? undefined : 0}>
      {href ? (
        <a
          className="wf-item-head"
          href={href}
          target={isExternal(href) ? '_blank' : undefined}
          rel={isExternal(href) ? 'noopener noreferrer' : undefined}
        >
          {head}
        </a>
      ) : (
        <div className="wf-item-head">{head}</div>
      )}
      {children && (
        <div className="wf-detail">
          <div>
            <p>{children}</p>
          </div>
        </div>
      )}
    </div>
  );
};

const List = ({ id, label, children }: { id?: string; label: string; children: ReactNode }) => (
  <section id={id} className="wf-list">
    <h2 className="wf-mono wf-meta">{label}</h2>
    {children}
  </section>
);

const Posts = ({ items }: { items: BlogEntry[] }) =>
  items.map((post) => <Item key={post.id} href={`/blog/${post.id}`} title={post.title} meta={monthYear(post.date)} />);

const Experiments = ({ items }: { items: ExperimentEntry[] }) =>
  items.map((exp) => (
    <Item key={exp.id} href={`/experiments/${exp.id}`} title={experimentName(exp.title)} meta={monthYear(exp.date)} />
  ));

const SchemeToggle = ({ scheme, onToggle }: { scheme: ColorScheme; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    className="wf-scheme"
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

const Nav = ({ toggle }: { toggle: ReactNode }) => (
  <nav className="wf-mono wf-nav">
    <a href="/" className="wf-mark">
      reece.so
    </a>
    <span className="wf-nav-links">
      <a href="/blog">writing</a>
      <a href="/experiments">experiments</a>
      {toggle}
    </span>
  </nav>
);

const Landing = ({ content }: { content: ThemeContent }) => {
  const { profile } = content;
  return (
    <>
      <header className="wf-hero">
        <div className="wf-mono wf-eyebrow">
          {profile.role} · {profile.location} · {profile.focus}
        </div>
        <h1>{profile.name}</h1>
        <p className="wf-bio">{profile.bio}</p>
      </header>
      <div className="wf-lists">
        <div>
          <List id="work" label="Work">
            {content.experience.map((job) => (
              <Item key={job.company} href={job.url} title={job.company} meta={`${job.role} · ${yearRange(job.dateRange)}`}>
                {job.description}
              </Item>
            ))}
          </List>
        </div>
        <div>
          <List label="Writing">
            <Posts items={content.blog} />
          </List>
          <List label="Experiments">
            <Experiments items={content.experiments} />
          </List>
        </div>
      </div>
    </>
  );
};

const Back = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="wf-mono wf-back">
    ← {label}
  </a>
);

const Article = ({ title, meta, back, children }: { title: string; meta: ReactNode; back: ReactNode; children: ReactNode }) => (
  <article className="wf-article">
    <header>
      <div className="wf-mono wf-eyebrow">{meta}</div>
      <h1>{title}</h1>
    </header>
    {children}
    {back}
  </article>
);

const Index = ({ label, children }: { label: string; children?: ReactNode }) => (
  <div className="wf-index">
    <h1>{label}</h1>
    {children && <section className="wf-list">{children}</section>}
    <Back href="/" label="home" />
  </div>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    if (!post) return <Index label="Post not found" />;
    return (
      <Article title={post.title} meta={monthYear(post.date)} back={<Back href="/blog" label="all writing" />}>
        <ProseHtml className="wf-prose" html={post.body} />
      </Article>
    );
  }
  if (path === '/blog') {
    return (
      <Index label="Writing">
        <Posts items={content.blog} />
      </Index>
    );
  }
  const experimentId = path.match(/^\/experiments\/(.+)$/)?.[1];
  if (experimentId) {
    const exp = content.experiments.find((e) => e.id === experimentId);
    if (!exp) return <Index label="Experiment not found" />;
    return (
      <Article
        title={exp.title}
        meta={
          <>
            {exp.period ?? monthYear(exp.date)}
            {exp.github && (
              <>
                {' · '}
                <a href={exp.github} target="_blank" rel="noopener noreferrer">
                  GitHub ↗
                </a>
              </>
            )}
          </>
        }
        back={<Back href="/experiments" label="all experiments" />}
      >
        {exp.description && <p className="wf-bio">{exp.description}</p>}
        {exp.body && <ProseHtml className="wf-prose" html={exp.body} />}
      </Article>
    );
  }
  if (path === '/experiments') {
    return (
      <Index label="Experiments">
        <Experiments items={content.experiments} />
      </Index>
    );
  }
  return <Landing content={content} />;
};

export default function WindField({ content, pathname }: ThemeComponentProps) {
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'light');
  useHoverAccordion('.wf-item', '.wf-detail');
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
      <div className="wf-shell">
        <Nav
          toggle={<SchemeToggle scheme={scheme} onToggle={() => swapScheme(() => setScheme(scheme === 'dark' ? 'light' : 'dark'))} />}
        />
        <Field scheme={scheme} />
        <main key={shown} className="wf-main" data-leaving={leaving || undefined}>
          <View path={shown} content={content} />
          <footer className="wf-mono wf-footer">
            {content.socials.map((s, i) => (
              <span key={s.name}>
                {i > 0 && <span className="wf-sep"> · </span>}
                <a
                  href={s.url}
                  target={s.url.startsWith('mailto:') ? undefined : '_blank'}
                  rel={s.url.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                >
                  {socialLabel(s)}
                </a>
              </span>
            ))}
          </footer>
        </main>
      </div>
    </ContentProvider>
  );
}
