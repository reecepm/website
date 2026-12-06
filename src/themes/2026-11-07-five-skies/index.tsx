import { useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ContentProvider, ProseHtml } from '@/theme-runtime/content';
import { useColorScheme } from '@/theme-runtime/prefs';
import { useHoverAccordion } from '@/theme-runtime/hover-accordion';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { ColorScheme, SocialEntry, ThemeContent } from '@/theme-runtime/types';
import Sky, { SKIES, type SkyConfig } from './Sky';
import { swapScheme } from './scheme-dusk';
import { meta } from './meta';
import './theme.css';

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

const countLabel = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

const socialItem = (s: SocialEntry): [string, string] => {
  if (s.url.startsWith('mailto:')) return [s.url.slice('mailto:'.length), 'Email'];
  if (s.name === 'twitter') return [`@${s.url.split('/').pop()}`, 'X'];
  if (s.name === 'github') return [s.url.replace(/^https?:\/\//, ''), 'GitHub'];
  if (s.name === 'linkedin') return ['LinkedIn', `in/${s.url.split('/').pop()}`];
  return [s.name, s.url];
};

const external = (url: string) =>
  url.startsWith('/') || url.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' };

type Item = { title: string; sub?: string; href?: string; detail?: string };

const ItemRow = ({ title, sub, href, detail }: Item) => {
  const head = (
    <>
      <b>{title}</b>
      {sub && <span>{sub}</span>}
    </>
  );
  return (
    <li className="fs-item" tabIndex={href ? undefined : 0}>
      {href ? (
        <a className="fs-item-head" href={href} {...external(href)}>
          {head}
        </a>
      ) : (
        <div className="fs-item-head">{head}</div>
      )}
      {detail && (
        <div className="fs-detail">
          <div>
            <p>{detail}</p>
          </div>
        </div>
      )}
    </li>
  );
};

const Column = ({ id, title, sky, children }: { id?: string; title: string; sky: SkyConfig; children: ReactNode }) => (
  <article id={id} className={`fs-col${sky.night ? ' fs-night' : ''}`} style={{ '--sky-accent': sky.accent } as CSSProperties}>
    <Sky sky={sky} className="fs-sky" />
    <h2 className="fs-head">{title}</h2>
    <ul>{children}</ul>
  </article>
);

const Landing = ({ content }: { content: ThemeContent }) => {
  const { profile } = content;
  return (
    <>
      <section className="fs-intro">
        <div className="fs-name">{profile.name}</div>
        <p>
          {profile.role} in {profile.location.split(',')[0]}, working on {profile.focus}.
        </p>
      </section>
      <section className="fs-grid">
        <Column title="Home" sky={SKIES.home}>
          <li className="fs-item">
            <p className="fs-bio">{profile.bio}</p>
          </li>
          <ItemRow title={profile.location} sub={`${profile.role} · ${profile.focus}`} />
        </Column>
        <Column id="work" title="Work" sky={SKIES.work}>
          {content.experience.map((job) => (
            <ItemRow key={job.company} title={job.company} sub={`${job.role} · ${yearRange(job.dateRange)}`} href={job.url} detail={job.description} />
          ))}
        </Column>
        <Column title="Writing" sky={SKIES.writing}>
          {content.blog.map((post) => (
            <ItemRow key={post.id} title={post.title} sub={monthYear(post.date)} href={`/blog/${post.id}`} />
          ))}
        </Column>
        <Column title="Experiments" sky={SKIES.experiments}>
          {content.experiments.map((e) => (
            <ItemRow key={e.id} title={experimentName(e.title)} sub={monthYear(e.date)} href={`/experiments/${e.id}`} />
          ))}
        </Column>
        <Column title="Contact" sky={SKIES.contact}>
          {content.socials.map((s) => {
            const [title, sub] = socialItem(s);
            return <ItemRow key={s.name} title={title} sub={sub} href={s.url} />;
          })}
        </Column>
      </section>
    </>
  );
};

const Banner = ({ kicker, title, description }: { kicker: ReactNode; title: string; description?: string }) => (
  <header className="fs-banner">
    <div className="fs-mono fs-kicker">{kicker}</div>
    <h1>{title}</h1>
    {description && <p className="fs-lede">{description}</p>}
  </header>
);

const Back = ({ href, label }: { href: string; label: string }) => (
  <a href={href} className="fs-mono fs-back">
    ← {label}
  </a>
);

const View = ({ path, content }: { path: string; content: ThemeContent }) => {
  const postId = path.match(/^\/blog\/(.+)$/)?.[1];
  if (postId) {
    const post = content.blog.find((p) => p.id === postId);
    if (!post) return <Banner kicker="Writing" title="Post not found" />;
    return (
      <div className="fs-page">
        <Banner kicker={`Writing · ${monthYear(post.date)}`} title={post.title} description={post.description} />
        <ProseHtml className="fs-prose" html={post.body} />
        <Back href="/blog" label="All writing" />
      </div>
    );
  }
  if (path === '/blog') {
    return (
      <div className="fs-page">
        <Banner kicker={countLabel(content.blog.length, 'post')} title="Writing" />
        <ul className="fs-list">
          {content.blog.map((post) => (
            <ItemRow key={post.id} title={post.title} sub={monthYear(post.date)} href={`/blog/${post.id}`} />
          ))}
        </ul>
      </div>
    );
  }
  const experimentId = path.match(/^\/experiments\/(.+)$/)?.[1];
  if (experimentId) {
    const exp = content.experiments.find((e) => e.id === experimentId);
    if (!exp) return <Banner kicker="Experiments" title="Experiment not found" />;
    return (
      <div className="fs-page">
        <Banner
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
        />
        {exp.body && <ProseHtml className="fs-prose" html={exp.body} />}
        <Back href="/experiments" label="All experiments" />
      </div>
    );
  }
  if (path === '/experiments') {
    return (
      <div className="fs-page">
        <Banner kicker={countLabel(content.experiments.length, 'experiment')} title="Experiments" />
        <ul className="fs-list">
          {content.experiments.map((e) => (
            <ItemRow key={e.id} title={experimentName(e.title)} sub={monthYear(e.date)} href={`/experiments/${e.id}`} />
          ))}
        </ul>
      </div>
    );
  }
  return <Landing content={content} />;
};

const SchemeToggle = ({ scheme, onToggle }: { scheme: ColorScheme; onToggle: () => void }) => (
  <button type="button" onClick={onToggle} className="fs-scheme" aria-label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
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
  path.startsWith('/blog') ? 'writing' : path.startsWith('/experiments') ? 'experiments' : 'home';

export default function FiveSkies({ content, pathname }: ThemeComponentProps) {
  const [scheme, setScheme] = useColorScheme(meta.defaultColorScheme ?? 'light');
  useHoverAccordion('.fs-item', '.fs-detail');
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
  const heading = section(pathname) === 'home' ? shown : pathname;
  const headingSection = section(heading);
  const bannerSky = headingSection === 'experiments' ? SKIES.experiments : SKIES.writing;
  const bannerProgress = /^\/(blog|experiments)\/.+/.test(heading) ? 1 : 0;
  const link = (href: string, key: string, label: string) => (
    <a href={href} aria-current={current === key ? 'page' : undefined}>
      {label}
    </a>
  );

  return (
    <ContentProvider content={content}>
      <div className="fs-wrap">
        <nav className="fs-nav">
          <a href="/" className="fs-domain">
            reece.so
          </a>
          <span className="fs-nav-links">
            {link('/blog', 'writing', 'Writing')}
            {link('/experiments', 'experiments', 'Experiments')}
            <SchemeToggle
              scheme={scheme}
              onToggle={() => {
                const next = scheme === 'dark' ? 'light' : 'dark';
                swapScheme(next === 'dark', () => setScheme(next));
              }}
            />
          </span>
        </nav>
        {current !== 'home' && (
          <div
            className="fs-banner-slot"
            data-leaving={(leaving && section(pathname) === 'home') || undefined}
            style={{ '--sky-accent': bannerSky.accent } as CSSProperties}
          >
            <Sky sky={bannerSky} progress={bannerProgress} className="fs-sky fs-banner-sky" />
          </div>
        )}
        <main key={shown} className="fs-main" data-leaving={leaving || undefined}>
          <View path={shown} content={content} />
          <footer className="fs-mono fs-footer">reece.so — {new Date().getFullYear()}</footer>
        </main>
      </div>
    </ContentProvider>
  );
}
