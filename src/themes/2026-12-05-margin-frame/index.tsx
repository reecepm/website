import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry, ColorScheme, ExperimentEntry, SocialEntry, ThemeContent } from '@/theme-runtime/types';
import Field from './Field';
import { swapScheme } from './scheme-frame';
import { meta } from './meta';
import './theme.css';

const OUT_MS = 180;

const monthYear = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const dayMonthYear = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const yearRange = (range: string) => {
  const [from, to] = range.split('–').map((s) => s.trim());
  const start = from?.match(/\d{4}/)?.[0];
  if (!start || !to) return range;
  if (to === 'now') return `${start}–now`;
  const end = to.match(/\d{4}/)?.[0];
  return end ? `${start}–${end.slice(2)}` : range;
};

const experimentName = (title: string) => title.split(': ')[0];

const countLabel = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

const splitBio = (bio: string) => {
  const sentences = bio.split(/(?<=\.)\s+/);
  return sentences.length > 2
    ? { lead: sentences.slice(0, -1).join(' '), aside: sentences[sentences.length - 1] }
    : { lead: bio, aside: '' };
};

const SOCIAL_KEYS: Record<string, string> = { twitter: 'X', github: 'GH', linkedin: 'IN', email: '@' };

const socialValue = (s: SocialEntry) => {
  if (s.url.startsWith('mailto:')) return s.url.slice('mailto:'.length);
  if (s.name === 'twitter') return `@${s.url.split('/').pop()}`;
  if (s.name === 'linkedin') return 'LinkedIn';
  return s.url.replace(/^https?:\/\//, '');
};

const external = (url: string) =>
  url.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' };

const Socials = ({ items }: { items: SocialEntry[] }) => (
  <dl className="mf-mono mf-socials">
    {items.map((s) => (
      <div key={s.name}>
        <dt>{SOCIAL_KEYS[s.name] ?? s.name}</dt>
        <dd>
          <a href={s.url} {...external(s.url)}>
            {socialValue(s)}
          </a>
        </dd>
      </div>
    ))}
  </dl>
);

type Tone = 'teal' | 'pink' | 'amber';

const Section = ({ id, tone, label, children }: { id?: string; tone: Tone; label: string; children: ReactNode }) => (
  <section id={id} className="mf-section">
    <h2 className="mf-mono mf-chiphead">
      <span className={`mf-chip mf-${tone}`} />
      {label}
    </h2>
    {children}
  </section>
);

const Row = ({ href, title, note, date, detail }: { href?: string; title: string; note?: string; date: string; detail?: string }) => {
  const head = (
    <>
      <span className="mf-row-title">{title}</span>
      {note && <span className="mf-row-note">{note}</span>}
      <span className="mf-mono mf-row-date">{date}</span>
    </>
  );
  return (
    <div className="mf-row" tabIndex={href ? undefined : 0}>
      {href ? (
        <a className="mf-row-head" href={href} {...(href.startsWith('/') ? {} : external(href))}>
          {head}
        </a>
      ) : (
        <div className="mf-row-head">{head}</div>
      )}
      {detail && (
        <div className="mf-detail">
          <div>
            <p>{detail}</p>
          </div>
        </div>
      )}
    </div>
  );
};

const PostRows = ({ items }: { items: BlogEntry[] }) =>
  items.map((p) => <Row key={p.id} href={`/blog/${p.id}`} title={p.title} date={monthYear(p.date)} />);

const ExperimentRows = ({ items }: { items: ExperimentEntry[] }) =>
  items.map((e) => (
    <Row key={e.id} href={`/experiments/${e.id}`} title={experimentName(e.title)} date={monthYear(e.date)} />
  ));

const SchemeToggle = ({ scheme, onToggle }: { scheme: ColorScheme; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    className="mf-scheme"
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
  path.startsWith('/blog') ? 'writing' : path.startsWith('/experiments') ? 'experiments' : 'home';

const Nav = ({ path, toggle }: { path: string; toggle: ReactNode }) => {
  const current = section(path);
  const link = (href: string, key: string, label: string) => (
    <a href={href} aria-current={current === key ? 'page' : undefined}>
      {label}
    </a>
  );
  return (
    <nav className="mf-mono mf-nav">
      <a href="/" className="mf-mark">
        reece.so
      </a>
      <span className="mf-nav-links">
        {link('/', 'home', 'Home')}
        {link('/blog', 'writing', 'Writing')}
        {link('/experiments', 'experiments', 'Experiments')}
        {toggle}
      </span>
    </nav>
  );
};

const Landing = ({ content }: { content: ThemeContent }) => {
  const { profile } = content;
  const { lead, aside } = splitBio(profile.bio);
  const intro = useRef<HTMLDivElement>(null);
  const lists = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const left = intro.current;
    const right = lists.current;
    if (!left || !right) return;
    const sync = () => {
      if (left.offsetTop !== right.offsetTop) {
        left.style.minHeight = '';
        return;
      }
      const open = [...right.querySelectorAll<HTMLElement>('.mf-detail')].some((d) => d.getBoundingClientRect().height > 0);
      if (!open) left.style.minHeight = `${right.getBoundingClientRect().height}px`;
    };
    const observer = new ResizeObserver(sync);
    observer.observe(right);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mf-columns">
      <div ref={intro} className="mf-intro">
        <div className="mf-intro-top">
          <h1>{profile.name}</h1>
          <div className="mf-mono mf-role">
            {profile.role} <span>/</span> {profile.location} <span>/</span> {profile.focus}
          </div>
          <p className="mf-lead">{lead}</p>
          {aside && <p className="mf-aside">{aside}</p>}
        </div>
        <Socials items={content.socials} />
      </div>
      <div ref={lists} className="mf-lists">
        <Section id="work" tone="teal" label="Work">
          {content.experience.map((job) => (
            <Row
              key={job.company}
              href={job.url}
              title={job.company}
              note={job.role}
              date={yearRange(job.dateRange)}
              detail={job.description}
            />
          ))}
        </Section>
        <Section tone="pink" label="Writing">
          <PostRows items={content.blog} />
        </Section>
        <Section tone="amber" label="Experiments">
          <ExperimentRows items={content.experiments} />
        </Section>
      </div>
    </div>
  );
};

const Header = ({ meta: kicker, tone, title, description }: { meta: ReactNode; tone: Tone; title: string; description?: string }) => (
  <header className="mf-header">
    <div className={`mf-mono mf-kicker mf-text-${tone}`}>{kicker}</div>
    <h1>{title}</h1>
    {description && <p>{description}</p>}
  </header>
);

const End = ({ label, tone, children, socials }: { label: string; tone: Tone; children: ReactNode; socials: SocialEntry[] }) => (
  <div className="mf-end">
    <Section tone={tone} label={label}>
      {children}
    </Section>
    <Socials items={socials} />
  </div>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    if (!post) return <Header meta="Writing" tone="pink" title="Post not found" />;
    const others = content.blog.filter((p) => p.id !== post.id);
    return (
      <>
        <Header
          meta={
            <>
              Writing <span>/</span> {dayMonthYear(post.date)}
            </>
          }
          tone="pink"
          title={post.title}
          description={post.description}
        />
        <ProseHtml className="mf-prose" html={post.body} />
        <End label="More writing" tone="pink" socials={content.socials}>
          <PostRows items={others} />
        </End>
      </>
    );
  }
  if (path === '/blog') {
    return (
      <>
        <Header meta={countLabel(content.blog.length, 'post')} tone="pink" title="Writing" />
        <div className="mf-narrow">
          <PostRows items={content.blog} />
        </div>
      </>
    );
  }
  const experimentId = path.match(/^\/experiments\/(.+)$/)?.[1];
  if (experimentId) {
    const exp = content.experiments.find((e) => e.id === experimentId);
    if (!exp) return <Header meta="Experiments" tone="amber" title="Experiment not found" />;
    const others = content.experiments.filter((e) => e.id !== exp.id);
    return (
      <>
        <Header
          meta={
            <>
              Experiment <span>/</span> {exp.period ?? monthYear(exp.date)}
              {exp.github && (
                <>
                  {' '}
                  <span>/</span>{' '}
                  <a href={exp.github} {...external(exp.github)}>
                    GitHub ↗
                  </a>
                </>
              )}
            </>
          }
          tone="amber"
          title={exp.title}
          description={exp.description}
        />
        {exp.body && <ProseHtml className="mf-prose" html={exp.body} />}
        <End label="More experiments" tone="amber" socials={content.socials}>
          <ExperimentRows items={others} />
        </End>
      </>
    );
  }
  if (path === '/experiments') {
    return (
      <>
        <Header meta={countLabel(content.experiments.length, 'experiment')} tone="amber" title="Experiments" />
        <div className="mf-narrow">
          <ExperimentRows items={content.experiments} />
        </div>
      </>
    );
  }
  return <Landing content={content} />;
};

export default function MarginFrame({ content, pathname }: ThemeComponentProps) {
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'dark');
  useHoverAccordion('.mf-row', '.mf-detail');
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
      <div className="mf-root">
        <Field scheme={scheme} />
        <div className="mf-page">
          <Nav
            path={shown}
            toggle={<SchemeToggle scheme={scheme} onToggle={() => swapScheme(() => setScheme(scheme === 'dark' ? 'light' : 'dark'))} />}
          />
          <main key={shown} className="mf-main" data-leaving={leaving || undefined}>
            <View path={shown} content={content} />
          </main>
        </div>
      </div>
    </ContentProvider>
  );
}
