import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

import defaultTheme from './plugins/vite-plugin-default-theme.mjs';

export default defineConfig({
  site: 'https://reece.so',
  integrations: [react()],
  vite: {
    plugins: [defaultTheme()],
  },
});
