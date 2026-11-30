import { createContext, useContext } from 'react';
import type { ColorScheme } from '@/theme-runtime/types';

type SchemeToggle = { scheme: ColorScheme; toggle: () => void };

export const SchemeToggleContext = createContext<SchemeToggle | null>(null);

const LINK = 'text-[var(--qd-muted)] no-underline hover:text-[var(--qd-accent)] transition-colors';

const SchemeButton = () => {
  const ctx = useContext(SchemeToggleContext);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.toggle}
      className={`bg-transparent border-0 p-0 cursor-pointer ${LINK}`}
      aria-label="Toggle light or dark"
    >
      {ctx.scheme === 'dark' ? '☾' : '☀'}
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
