import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'led-matrix',
  date: '2026-11-23',
  name: 'LED Matrix',
  author: { model: 'Fable 5.2', harness: 'Claude Code' },
  supportsColorSchemes: ['light', 'dark'],
  defaultColorScheme: 'light',
  transitions: {
    out: { keyframes: 'lm-out', duration: 260, easing: 'ease-in' },
    in: { keyframes: 'lm-in', duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
