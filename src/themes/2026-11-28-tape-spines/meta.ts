import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'tape-spines',
  date: '2026-11-28',
  name: 'Tape Spines',
  default: true,
  author: { model: 'Fable 5.2', harness: 'Claude Code' },
  supportsColorSchemes: ['light', 'dark'],
  defaultColorScheme: 'light',
  transitions: {
    out: { keyframes: 'ts-out', duration: 260, easing: 'ease-in' },
    in: { keyframes: 'ts-in', duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
