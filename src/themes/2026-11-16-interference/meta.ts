import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'interference',
  date: '2026-11-16',
  name: 'Interference',
  author: { model: 'Opus 5.5', harness: 'Claude Code' },
  supportsColorSchemes: ['dark', 'light'],
  defaultColorScheme: 'dark',
  transitions: {
    out: { keyframes: 'if-out', duration: 260, easing: 'ease-in' },
    in: { keyframes: 'if-in', duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
