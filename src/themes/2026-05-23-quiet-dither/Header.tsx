import { createContext, useContext } from 'react';
import type { ColorScheme } from '@/theme-runtime/types';

type SchemeToggle = { scheme: ColorScheme; toggle: () => void };

export const SchemeToggleContext = createContext<SchemeToggle | null>(null);

const LINK = 'text-[var(--qd-muted)] no-underline hover:text-[var(--qd-accent)] transition-colors';

const DITHER_DISC = ['..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..'];

const DitherIcon = ({ scheme }: { scheme: ColorScheme }) => (
  <svg width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden>
    {DITHER_DISC.flatMap((row, y) =>
      [...row].map((cell, x) => {
        if (cell !== 'X') return null;
        const solidSide = scheme === 'dark' ? x >= 4 : x < 4;
        if (!solidSide && (x + y) % 2 === 1) return null;
        return <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />;
      }),
    )}
  </svg>
);

const SchemeButton = () => {
  const ctx = useContext(SchemeToggleContext);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.toggle}
      className={`bg-transparent border-0 p-0 cursor-pointer self-center inline-grid place-items-center ${LINK}`}
      aria-label={ctx.scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <DitherIcon scheme={ctx.scheme} />
    </button>
  );
};

export default function Header() {
  return (
    <header className="flex items-baseline justify-between">
      <a href="/" className="qd-mono text-[13px] text-[var(--qd-text)] no-underline hover:text-[var(--qd-accent)] transition-colors">
        reece.so
      </a>
      <nav className="qd-mono flex items-baseline gap-4 text-[13px]">
        <a href="/experiments" className={LINK}>experiments</a>
        <a href="/blog" className={LINK}>writing</a>
        <SchemeButton />
      </nav>
    </header>
  );
}
