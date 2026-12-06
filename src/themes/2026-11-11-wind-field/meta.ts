import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'wind-field',
  date: '2026-11-11',
  name: 'Wind Field',
  author: { model: 'Opus 5.5', harness: 'Claude Code' },
  supportsColorSchemes: ['light', 'dark'],
  defaultColorScheme: 'light',
  fonts: [{ family: 'geist-sans', weights: [400, 500] }],
  transitions: {
    out: { keyframes: 'wf-out', duration: 260, easing: 'ease-in' },
    in: { keyframes: 'wf-in', duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
