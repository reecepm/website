# Theme reference

Full signatures, content API, and annotated file templates. Read this before scaffolding a new theme.

## File tree expected

```
src/themes/YYYY-MM-DD-your-slug/
  meta.ts        # ThemeMeta export
  index.tsx      # default export React component
  theme.css      # scoped CSS vars, fonts, keyframes, prose
  [helpers...]   # anything else the theme needs
```

The folder name should match `date` in `meta.ts` for discoverability, but the runtime identifies themes by `${meta.date}-${meta.id}` (the slug).

## Types you'll touch

All defined in `src/theme-runtime/types.ts` and `src/themes/manifest.ts`.

```ts
type ThemeMeta = {
  id: string;                      // lowercase-hyphenated, globally unique
  date: string;                    // 'YYYY-MM-DD' — drives ordering; newest wins
  name: string;                    // display name
  author: { model: string; harness: string };  // e.g. { model: 'Opus 4.6', harness: 'Claude Code CLI' }
  supportsColorSchemes?: ('light' | 'dark')[];
  defaultColorScheme?: 'light' | 'dark';
  fonts?: FontSpec[];              // informational; actual loading happens in theme.css
  transitions?: {
    out?: { keyframes: string; duration: number; easing?: string };
    in?:  { keyframes: string; duration: number; easing?: string };
  };
};

type ThemeComponentProps = {
  content: ThemeContent;
  pathname: string;  // normalized — no trailing slashes except for root '/'
};

type ThemeContent = {
  profile: { name, role, location, focus, bio };
  experience: ExperienceEntry[];
  experiments: ExperimentEntry[];
  socials: SocialEntry[];
  blog: BlogEntry[];   // each has { id, title, date, description?, body }
};
```

`BlogEntry.body` is the pre-rendered HTML string. Inject with `dangerouslySetInnerHTML={{ __html: post.body }}` inside whatever chrome your theme wants. All posts ship in the content payload on every page so client-side navigation to a post works without a fetch.

## Content hooks (compound components)

Imports from `@/theme-runtime/content`. These work anywhere inside your theme's `<ContentProvider>`.

```tsx
import {
  ContentProvider,
  Reece,       // .useProfile(), .Name, .Role, .Location, .Focus, .Bio
  Experience,  // .useAll(), .List
  Projects,    // .useAll(), .List
  Blog,        // .useAll(), .useRecent(n), .List
  Socials,     // .useAll(), .List
} from '@/theme-runtime/content';
```

The `.List` versions take a render-prop child: `<Projects.List>{(p, i) => <div>{p.name}</div>}</Projects.List>`.

## Version timeline

The version timeline is shared, not theme-owned. `ThemeRoot` renders it in the bottom-right corner on every theme: one faint tick per version. Hovering a tick names that version and its model, and clicking goes there. On touch, swiping across the ticks scrubs through versions. `[` and `]` step older and newer.

A theme only restyles it, through four CSS variables set in the theme's scoped root rule:

```css
html[data-theme-id="your-theme-id"] {
  --timeline-font: var(--yt-font-mono);
  --timeline-fg: var(--yt-text);
  --timeline-bg: var(--yt-bg);
  --timeline-accent: var(--yt-accent);
}
```

Point them at the theme's own vars so they follow light and dark automatically. Don't build a footer, navigator or about panel of your own.

## Default export shape

```tsx
import { ContentProvider } from '@/theme-runtime/content';
import type { ThemeComponentProps } from '@/themes/manifest';
import type { BlogEntry } from '@/theme-runtime/types';
import { meta } from './meta';
import './theme.css';

const matchBlogPostPath = (pathname: string): string | null => {
  const m = pathname.match(/^\/blog\/(.+?)\/?$/);
  return m ? m[1] : null;
};

export default function YourTheme({ content, pathname }: ThemeComponentProps) {
  const postId = matchBlogPostPath(pathname);
  const post = postId ? content.blog.find((p) => p.id === postId) : undefined;

  const view = post
    ? <BlogPostView post={post} />
    : postId
      ? <NotFoundView title="Post not found" />
      : pathname === '/blog'
        ? <BlogIndexView />
        : <LandingView />;

  return (
    <ContentProvider content={content}>
      {view}
    </ContentProvider>
  );
}
```

You can override the content before passing it to `ContentProvider` to inject easter eggs:

```tsx
const themedContent = {
  ...content,
  profile: { ...content.profile, bio: content.profile.bio + ' — pirate edition' },
  blog: [...content.blog, { id: 'hidden', title: 'X marks the spot', date: new Date(), body: '<p>arrr</p>' }],
};
return <ContentProvider content={themedContent}>...</ContentProvider>;
```

## theme.css conventions

Scope everything that's not universal under `html[data-theme-id="<your-id>"]`. Everything else lives in Tailwind arbitrary values inside JSX.

```css
/* font imports (only the fonts this theme actually uses) */
@import "@fontsource/your-font/400.css";

/* keyframes — unique names so they don't collide with other themes */
@keyframes yt-out { /* the 'out' transition */ }
@keyframes yt-in  { /* the 'in' transition */ }
@keyframes yt-pulse { /* any theme-specific effect */ }

/* scoped CSS var declarations */
html[data-theme-id="your-theme-id"] {
  --yt-bg: #...;
  --yt-text: #...;
  --yt-accent: #...;
  --yt-border: #...;
  --yt-font-sans: 'Your Sans', system-ui, sans-serif;
  --yt-font-mono: 'Your Mono', ui-monospace, monospace;

  background-color: var(--yt-bg);
  color: var(--yt-text);
  font-family: var(--yt-font-sans);
}

/* dark mode if supported */
html[data-theme-id="your-theme-id"][data-theme="dark"] {
  --yt-bg: #...;
  /* etc */
}

/* body-level rule to fix the overscroll background */
html[data-theme-id="your-theme-id"] body {
  background-color: var(--yt-bg);
}

/* prose for the blog post body — scope under the theme */
html[data-theme-id="your-theme-id"] .yt-prose { ... }
html[data-theme-id="your-theme-id"] .yt-prose h1 { ... }
html[data-theme-id="your-theme-id"] .yt-prose p { ... }
/* etc — see existing themes */
```

**Do not** use `@utility` or `@theme` directives in `theme.css`. They only work in the Tailwind entry file, and theme.css isn't one. Use plain CSS here and Tailwind arbitrary values in JSX.

## meta.ts template

```ts
import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'your-theme-id',
  date: '2026-MM-DD',
  name: 'Your Theme Name',
  author: { model: 'Opus 4.6', harness: 'Claude Code CLI' },
  supportsColorSchemes: ['light', 'dark'],
  defaultColorScheme: 'light',
  fonts: [],
  transitions: {
    out: { keyframes: 'yt-out', duration: 380, easing: 'ease-in' },
    in:  { keyframes: 'yt-in',  duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
```

## How theme discovery works (for debugging)

- **Manifest:** `src/themes/manifest.ts` uses `import.meta.glob('./*/meta.ts', { eager: true })` for metadata and `import.meta.glob('./*/index.tsx')` for lazy component loaders. Any folder with a `meta.ts` and an `index.tsx` auto-registers.
- **Latest resolution:** `plugins/vite-plugin-latest-theme.mjs` scans `src/themes/*/meta.ts`, parses `date` via regex, picks the newest, and resolves `virtual:latest-theme` to that theme's `index.tsx`. `ThemeRoot` imports from `virtual:latest-theme` for SSR/prerender.
- **On user swap:** the timeline calls `window.__themeRoot.swap(slug)`, which dynamically imports via the manifest's loader, runs `playSwap(out, in, commitFn)` which composes the transition CSS and wraps `document.startViewTransition` around a `flushSync` React commit.
- **On initial mount with a stored preference:** the swap is silent — no animation — so reloads feel instant.
- **On internal link clicks:** `ThemeRoot` intercepts and does `pushState` + a pathname state update. ThemeRoot stays mounted; the active theme re-renders with the new pathname. No flash, no re-run of mount-time swap logic.

## Gotchas

- **The `mt-*` prefix collision.** The monospace theme's custom classes use an `mt-*` prefix. Tailwind's `mt-4` etc. are margin-top utilities. They don't actually collide (Tailwind only emits recognized scales), but pick a different prefix for clarity.
- **Keyframes must be top-level.** Define `@keyframes` outside any selector. They're globally visible but only fire when referenced.
- **`::view-transition-*` pseudos are global.** You don't scope them via `html[data-theme-id]`. The transition runtime handles per-swap composition — don't declare `::view-transition-*` rules in your theme CSS.
- **Pathname normalization.** `ThemeRoot` strips trailing slashes. Compare with `pathname === '/blog'`, not `=== '/blog/'`.
