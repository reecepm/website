import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'contour',
  date: '2026-12-01',
  name: 'Contour',
  author: { model: 'Opus 5.5', harness: 'Claude Code' },
  supportsColorSchemes: ['light', 'dark'],
  defaultColorScheme: 'light',
  fonts: [
    { family: 'geist-sans', weights: [400, 500] },
    { family: 'geist-mono', weights: [400] },
  ],
  transitions: {
    out: { keyframes: 'ct-out', duration: 260, easing: 'ease-in' },
    in: { keyframes: 'ct-in', duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
