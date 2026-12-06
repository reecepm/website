import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'margin-frame',
  date: '2026-12-05',
  name: 'Margin Frame',
  author: { model: 'Opus 5.5', harness: 'Claude Code' },
  supportsColorSchemes: ['dark', 'light'],
  defaultColorScheme: 'dark',
  transitions: {
    out: { keyframes: 'mf-out', duration: 260, easing: 'ease-in' },
    in: { keyframes: 'mf-in', duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
