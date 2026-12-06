import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry, ColorScheme, ExperimentEntry, SocialEntry, ThemeContent } from '@/theme-runtime/types';
import Field from './Field';
import { swapScheme } from './scheme-wave';
import { meta } from './meta';
import './theme.css';

const OUT_MS = 180;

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

const splitBio = (bio: string) => {
  const sentences = bio.split(/(?<=\.)\s+/);
  return sentences.length > 2
    ? { lead: sentences.slice(0, -1).join(' '), aside: sentences[sentences.length - 1] }
    : { lead: bio, aside: '' };
};

const socialLabel = (s: SocialEntry) => {
  if (s.url.startsWith('mailto:')) return s.url.slice('mailto:'.length);
  if (s.name === 'twitter') return `X @${s.url.split('/').pop()}`;
  if (s.name === 'linkedin') return 'LinkedIn';
  return s.url.replace(/^https?:\/\//, '');
};

const external = (url: string) =>
  url.startsWith('/') || url.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' };

const Row = ({ href, title, note, date, detail }: { href?: string; title: string; note?: string; date: string; detail?: string }) => {
  const head = (
    <>
      <span className="ct-row-text">
        <span className="ct-row-title">{title}</span>
        {note && <span className="ct-row-note">{note}</span>}
      </span>
      <span className="ct-mono ct-row-date">{date}</span>
    </>
  );
  return (
    <div className="ct-row" tabIndex={href ? undefined : 0}>
      {href ? (
        <a className="ct-row-head" href={href} {...external(href)}>
          {head}
        </a>
      ) : (
        <div className="ct-row-head">{head}</div>
      )}
      {detail && (
        <div className="ct-detail">
          <div>
            <p>{detail}</p>
          </div>
        </div>
      )}
    </div>
  );
};

const Section = ({ id, label, children }: { id?: string; label: string; children: ReactNode }) => (
  <section id={id} className="ct-section">
    <h2 className="ct-mono">{label}</h2>
    {children}
  </section>
);

const PostRows = ({ items }: { items: BlogEntry[] }) =>
  items.map((p) => <Row key={p.id} href={`/blog/${p.id}`} title={p.title} date={monthYear(p.date)} />);

const ExperimentRows = ({ items }: { items: ExperimentEntry[] }) =>
  items.map((e) => (
    <Row key={e.id} href={`/experiments/${e.id}`} title={experimentName(e.title)} date={monthYear(e.date)} />
  ));

const Landing = ({ content }: { content: ThemeContent }) => {
  const { profile } = content;
  const { lead, aside } = splitBio(profile.bio);
  return (
    <>
      <header className="ct-intro">
        <span className="ct-mono ct-kicker">
          {profile.role} · {profile.location} · {profile.focus}
        </span>
        <h1>{profile.name}</h1>
        <p className="ct-bio">{lead}</p>
        {aside && <p className="ct-aside">{aside}</p>}
      </header>
      <Section id="work" label="Work">
        {content.experience.map((job) => (
          <Row
            key={job.company}
            href={job.url}
            title={job.company}
            note={job.role}
            date={shortRange(job.dateRange)}
            detail={job.description}
          />
        ))}
      </Section>
      <Section label="Writing">
        <PostRows items={content.blog} />
      </Section>
      <Section label="Experiments">
        <ExperimentRows items={content.experiments} />
      </Section>
    </>
  );
};

const Article = ({ kicker, title, description, children, back }: { kicker: ReactNode; title: string; description?: string; children?: ReactNode; back: ReactNode }) => (
  <>
    <header className="ct-intro">
      <span className="ct-mono ct-kicker">{kicker}</span>
      <h1 className="ct-title">{title}</h1>
      {description && <p className="ct-aside">{description}</p>}
    </header>
    {children}
    {back}
  </>
);

const Back = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="ct-mono ct-back">
    ← {label}
  </a>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    if (!post) return <Article kicker="Writing" title="Post not found" back={<Back href="/blog" label="all writing" />} />;
    return (
      <Article kicker={`Writing · ${monthYear(post.date)}`} title={post.title} description={post.description} back={<Back href="/blog" label="all writing" />}>
        <ProseHtml className="ct-prose" html={post.body} />
      </Article>
    );
  }
  if (path === '/blog') {
    return (
      <Article kicker="Index · Writing" title="Writing" back={<Back href="/" label="index" />}>
        <Section label="All posts">
          <PostRows items={content.blog} />
        </Section>
      </Article>
    );
  }
  const experimentId = path.match(/^\/experiments\/(.+)$/)?.[1];
  if (experimentId) {
    const exp = content.experiments.find((e) => e.id === experimentId);
    if (!exp) return <Article kicker="Experiments" title="Experiment not found" back={<Back href="/experiments" label="all experiments" />} />;
    return (
      <Article
        kicker={
          <>
            {exp.period ?? monthYear(exp.date)}
            {exp.github && (
              <>
                {' · '}
                <a href={exp.github} {...external(exp.github)}>
                  GitHub ↗
                </a>
              </>
            )}
          </>
        }
        title={exp.title}
        description={exp.description}
        back={<Back href="/experiments" label="all experiments" />}
      >
        {exp.body && <ProseHtml className="ct-prose" html={exp.body} />}
      </Article>
    );
  }
  if (path === '/experiments') {
    return (
      <Article kicker="Index · Experiments" title="Experiments" back={<Back href="/" label="index" />}>
        <Section label="All experiments">
          <ExperimentRows items={content.experiments} />
        </Section>
      </Article>
    );
  }
  return <Landing content={content} />;
};

const SchemeToggle = ({ scheme, onToggle }: { scheme: ColorScheme; onToggle: (el: HTMLElement) => void }) => (
  <button
    type="button"
    onClick={(e) => onToggle(e.currentTarget)}
    className="ct-scheme"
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

export default function Contour({ content, pathname }: ThemeComponentProps) {
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'light');
  useHoverAccordion('.ct-row', '.ct-detail');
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

  const current = section(shown);
  const link = (href: string, key: string, label: string) => (
    <a href={href} aria-current={current === key ? 'page' : undefined}>
      {label}
    </a>
  );

  return (
    <ContentProvider content={content}>
      <div className="ct-root">
        <Field scheme={scheme} />
        <div className="ct-column">
          <nav className="ct-mono ct-nav">
            <a href="/" className="ct-domain">
              reece.so
            </a>
            <span className="ct-nav-links">
              {link('/', 'index', 'index')}
              {link('/blog', 'writing', 'writing')}
              {link('/experiments', 'experiments', 'experiments')}
              <SchemeToggle
                scheme={scheme}
                onToggle={(el) => swapScheme(el, () => setScheme(scheme === 'dark' ? 'light' : 'dark'))}
              />
            </span>
          </nav>
          <main key={shown} className="ct-main" data-leaving={leaving || undefined}>
            <View path={shown} content={content} />
            <footer className="ct-mono ct-footer">
              {content.socials.map((s) => (
                <a key={s.name} href={s.url} {...external(s.url)}>
                  {socialLabel(s)}
                </a>
              ))}
            </footer>
          </main>
        </div>
      </div>
    </ContentProvider>
  );
}
