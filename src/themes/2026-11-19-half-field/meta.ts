import type { ThemeMeta } from '@/theme-runtime/types';

export const meta: ThemeMeta = {
  id: 'half-field',
  date: '2026-11-19',
  name: 'Half Field',
  author: { model: 'Fable 5.2', harness: 'Claude Code' },
  supportsColorSchemes: ['dark', 'light'],
  defaultColorScheme: 'dark',
  fonts: [
    { family: 'geist-sans', weights: [400, 500] },
    { family: 'geist-mono', weights: [400] },
  ],
  transitions: {
    out: { keyframes: 'hf-out', duration: 260, easing: 'ease-in' },
    in: { keyframes: 'hf-in', duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  },
};
