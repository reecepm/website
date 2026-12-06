import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry, ColorScheme, ExperimentEntry, SocialEntry, ThemeContent } from '@/theme-runtime/types';
import { createInterference, INK_NAMES, INKS, SPREAD, type Interference } from './field';
import { swapScheme } from './scheme-ripple';
import { meta } from './meta';
import './theme.css';

const OUT_MS = 180;
const INK_KEY = 'interference-ink';

const FieldContext = createContext<Interference | null>(null);

const monthYear = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

const shortRange = (range: string) => {
  const [from, to] = range.split('–').map((s) => s.trim());
  const start = from?.match(/\d{4}/)?.[0];
  if (!start || !to) return range;
  if (to === 'now') return `${start} – now`;
  const end = to.match(/\d{4}/)?.[0];
  return end ? `${start} – ${end.slice(2)}` : range;
};

const experimentName = (title: string) => title.split(': ')[0];

const socialLabel = (s: SocialEntry) => {
  if (s.url.startsWith('mailto:')) return s.url.slice('mailto:'.length);
  if (s.name === 'linkedin') return 'LinkedIn';
  const [long, short] =
    s.name === 'twitter' ? [`X @${s.url.split('/').pop()}`, 'X'] : [s.url.replace(/^https?:\/\//, ''), 'GitHub'];
  return (
    <>
      <span className="if-long">{long}</span>
      <span className="if-short">{short}</span>
    </>
  );
};

const external = (url: string) =>
  url.startsWith('/') || url.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' };

const Strip = ({ variant }: { variant: string }) => {
  const field = useContext(FieldContext);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (field && ref.current ? field.addStrip(ref.current, variant) : undefined), [field, variant]);
  return <canvas ref={ref} className="if-strip" aria-hidden="true" />;
};

const Row = ({ href, title, note, date, detail }: { href?: string; title: string; note?: string; date: string; detail?: string }) => {
  const head = (
    <>
      <span className="if-mk" />
      <span className="if-row-title">{title}</span>
      {note && <span className="if-row-note">{note}</span>}
      <span className="if-mono if-row-date">{date}</span>
    </>
  );
  return (
    <div className="if-row" tabIndex={href ? undefined : 0}>
      {href ? (
        <a className="if-row-head" href={href} {...external(href)}>
          {head}
        </a>
      ) : (
        <div className="if-row-head">{head}</div>
      )}
      {detail && (
        <div className="if-detail">
          <div>
            <p>{detail}</p>
          </div>
        </div>
      )}
    </div>
  );
};

const Section = ({ id, index, label, variant, children }: { id?: string; index: number; label: string; variant: string; children: ReactNode }) => (
  <section id={id} className="if-section">
    <h2 className="if-head">
      <span className="if-mono">{String(index).padStart(2, '0')}</span>
      <span className="if-head-label">{label}</span>
      <Strip variant={variant} />
    </h2>
    {children}
  </section>
);

const PostRows = ({ items }: { items: BlogEntry[] }) =>
  items.map((p) => <Row key={p.id} href={`/blog/${p.id}`} title={p.title} date={monthYear(p.date)} />);

const ExperimentRows = ({ items }: { items: ExperimentEntry[] }) =>
  items.map((e) => <Row key={e.id} href={`/experiments/${e.id}`} title={experimentName(e.title)} date={monthYear(e.date)} />);

const Landing = ({ content }: { content: ThemeContent }) => {
  const { profile } = content;
  return (
    <>
      <header className="if-intro">
        <h1>{profile.name}</h1>
        <div className="if-mono if-role if-ink-text">
          <span>{profile.role}</span> · <span>{profile.location}</span> · <span>{profile.focus}</span>
        </div>
        <p className="if-bio">{profile.bio}</p>
      </header>
      <Section id="work" index={1} label="Work" variant="work">
        {content.experience.map((job) => (
          <Row key={job.company} href={job.url} title={job.company} note={job.role} date={shortRange(job.dateRange)} detail={job.description} />
        ))}
      </Section>
      <Section index={2} label="Writing" variant="writing">
        <PostRows items={content.blog} />
      </Section>
      <Section index={3} label="Experiments" variant="experiments">
        <ExperimentRows items={content.experiments} />
      </Section>
    </>
  );
};

const Back = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="if-mono if-back">
    ← {label}
  </a>
);

const Article = ({ kicker, title, description, children, back }: { kicker: ReactNode; title: string; description?: string; children?: ReactNode; back: ReactNode }) => (
  <article className="if-article">
    <header>
      <div className="if-mono if-ink-text">{kicker}</div>
      <h1>{title}</h1>
      {description && <p className="if-lede">{description}</p>}
    </header>
    {children}
    {back}
  </article>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    if (!post) return <Article kicker="Writing" title="Post not found" back={<Back href="/blog" label="all writing" />} />;
    return (
      <Article kicker={`Writing · ${monthYear(post.date)}`} title={post.title} description={post.description} back={<Back href="/blog" label="all writing" />}>
        <ProseHtml className="if-prose" html={post.body} />
      </Article>
    );
  }
  if (path === '/blog') {
    return (
      <>
        <h1 className="if-page-title">Writing</h1>
        <Section index={2} label="All posts" variant="writing">
          <PostRows items={content.blog} />
        </Section>
      </>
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
            Experiment · {exp.period ?? monthYear(exp.date)}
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
        {exp.body && <ProseHtml className="if-prose" html={exp.body} />}
      </Article>
    );
  }
  if (path === '/experiments') {
    return (
      <>
        <h1 className="if-page-title">Experiments</h1>
        <Section index={3} label="All experiments" variant="experiments">
          <ExperimentRows items={content.experiments} />
        </Section>
      </>
    );
  }
  return <Landing content={content} />;
};

const Field = ({ onClickInk }: { onClickInk: (x: number, y: number) => void }) => {
  const field = useContext(FieldContext);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (field && ref.current ? field.attachField(ref.current) : undefined), [field]);
  return (
    <canvas
      ref={ref}
      className="if-field"
      aria-hidden="true"
      onClick={(e) => onClickInk(e.clientX + window.scrollX, e.clientY + window.scrollY)}
    />
  );
};

const Tray = ({ scheme, ink, onPick }: { scheme: ColorScheme; ink: number; onPick: (i: number, x: number, y: number) => void }) => (
  <div className="if-tray">
    {INKS[scheme].map((color, i) => (
      <button
        key={INK_NAMES[i]}
        type="button"
        data-name={INK_NAMES[i]}
        aria-label={`${INK_NAMES[i]} ink`}
        aria-pressed={i === ink}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onPick(i, r.left + r.width / 2 + window.scrollX, r.top + r.height / 2 + window.scrollY);
        }}
      >
        <i style={{ background: color }} />
      </button>
    ))}
  </div>
);

const SchemeToggle = ({ scheme, onToggle }: { scheme: ColorScheme; onToggle: (el: HTMLElement) => void }) => (
  <button
    type="button"
    onClick={(e) => onToggle(e.currentTarget)}
    className="if-scheme"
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

export default function InterferenceTheme({ content, pathname }: ThemeComponentProps) {
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'dark');
  const [ink, setInk] = useState(0);
  const [field] = useState(() => createInterference(scheme, 0));
  useHoverAccordion('.if-row', '.if-detail');
  const [shown, setShown] = useState(pathname);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const stored = Number(window.localStorage.getItem(INK_KEY));
    if (Number.isInteger(stored) && stored > 0 && stored < INK_NAMES.length) {
      setInk(stored);
      field.setInk(stored, 0, 0, true);
    }
  }, [field]);

  useEffect(() => field.setScheme(scheme), [field, scheme]);
  useEffect(() => field.setVariant(section(shown)), [field, shown]);

  const pickInk = (i: number, x: number, y: number) => {
    if (i === ink) return;
    document.querySelectorAll<HTMLElement>('.if-ink-text').forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 + window.scrollX - x, r.top + r.height / 2 + window.scrollY - y);
      el.style.transitionDelay = `${Math.round(d / SPREAD)}ms`;
    });
    field.setInk(i, x, y);
    setInk(i);
    window.localStorage.setItem(INK_KEY, String(i));
  };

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
      <FieldContext.Provider value={field}>
        <div className="if-root" style={{ '--if-ink': INKS[scheme][ink] } as CSSProperties}>
          <header className="if-top">
            <a href="/" className="if-mono if-logo if-ink-text">
              reece.so
            </a>
            <nav className="if-mono if-nav">
              {link('/', 'index', 'Index')}
              {link('/blog', 'writing', 'Writing')}
              {link('/experiments', 'experiments', 'Experiments')}
              <SchemeToggle
                scheme={scheme}
                onToggle={(el) => swapScheme(el, () => setScheme(scheme === 'dark' ? 'light' : 'dark'))}
              />
            </nav>
          </header>
          <div className="if-fieldwrap">
            <Field onClickInk={(x, y) => pickInk((ink + 1) % INK_NAMES.length, x, y)} />
            <div className="if-traywrap">
              <Tray scheme={scheme} ink={ink} onPick={pickInk} />
            </div>
          </div>
          <main key={shown} className="if-main" data-leaving={leaving || undefined}>
            <View path={shown} content={content} />
            <footer className="if-mono if-footer">
              <span className="if-links">
                {content.socials.map((s) => (
                  <a key={s.name} href={s.url} {...external(s.url)}>
                    {socialLabel(s)}
                  </a>
                ))}
              </span>
              <span>© {new Date().getFullYear()}</span>
            </footer>
          </main>
        </div>
      </FieldContext.Provider>
    </ContentProvider>
  );
}
