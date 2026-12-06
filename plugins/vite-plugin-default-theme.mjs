import { readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const VIRTUAL_ID = 'virtual:default-theme';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
const THEMES_DIR = 'src/themes';

/**
 * Resolves `virtual:default-theme` to a static `export { default } from '...'`
 * pointing at the theme whose `meta.ts` sets `default: true`, or else the one
 * with the most recent `date`. This is how ThemeRoot gets a statically
 * importable default for SSR/prerender without an import to update. The regex
 * parser is intentionally dumb: it reads the `date: 'YYYY-MM-DD'` and
 * `default: true` lines, which match the ThemeMeta convention.
 */
const findDefaultTheme = () => {
  const abs = resolve(THEMES_DIR);
  const folders = readdirSync(abs, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const themes = folders.flatMap((folder) => {
    const metaPath = join(abs, folder, 'meta.ts');
    try {
      const src = readFileSync(metaPath, 'utf-8');
      const match = src.match(/date\s*:\s*['"]([^'"]+)['"]/);
      if (!match) return [];
      return [{ folder, date: match[1], isDefault: /\bdefault\s*:\s*true\b/.test(src) }];
    } catch {
      return [];
    }
  });

  if (themes.length === 0) {
    throw new Error(
      '[vite-plugin-default-theme] No themes with a parseable `date` field found in src/themes/',
    );
  }

  themes.sort((a, b) => b.date.localeCompare(a.date));
  return themes.find((t) => t.isDefault) ?? themes[0];
};

export default function defaultThemePlugin() {
  return {
    name: 'vite-plugin-default-theme',

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      return null;
    },

    load(id) {
      if (id !== RESOLVED_ID) return null;
      const theme = findDefaultTheme();
      return `export { default } from '/${THEMES_DIR}/${theme.folder}/index';`;
    },

    // Invalidate the virtual module when any meta.ts changes, so dev mode
    // picks up default changes without a manual restart.
    handleHotUpdate({ file, server }) {
      if (!file.includes('/src/themes/')) return;
      if (!file.endsWith('/meta.ts')) return;
      const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
      if (mod) {
        server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      }
    },
  };
}
