import { createContext, useContext } from 'react';
import type { ColorScheme } from '@/theme-runtime/types';

type SchemeToggle = { scheme: ColorScheme; toggle: () => void };

export const SchemeToggleContext = createContext<SchemeToggle | null>(null);

const LINK = 'text-[var(--qd-muted)] no-underline hover:text-[var(--qd-accent)] transition-colors';

const SchemeIcon = ({ scheme }: { scheme: ColorScheme }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {scheme === 'dark' ? (
      <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" />
    ) : (
      <>
        <circle cx="8" cy="8" r="2.8" />
        <path d="M8 1.6v1.2M8 13.2v1.2M1.6 8h1.2M13.2 8h1.2M3.5 3.5l.85.85M11.65 11.65l.85.85M3.5 12.5l.85-.85M11.65 4.35l.85-.85" />
      </>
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
      <SchemeIcon scheme={ctx.scheme} />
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
