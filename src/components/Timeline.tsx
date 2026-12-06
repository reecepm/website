import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { themes, formatDisplayDate, type ThemeEntry } from '@/themes/manifest';

const oldestFirst = [...themes].reverse();

export default function Timeline({ currentSlug }: { currentSlug: string }) {
  const [labelSlug, setLabelSlug] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastPointerType = useRef<string>('mouse');

  const currentIndex = Math.max(0, oldestFirst.findIndex((t) => t.slug === currentSlug));
  const labelled = open ? undefined : oldestFirst.find((t) => t.slug === labelSlug);

  const go = (entry: ThemeEntry | undefined) => {
    setLabelSlug(null);
    setOpen(false);
    if (entry && entry.slug !== currentSlug) window.__themeRoot?.swap(entry.slug);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'Escape') setOpen(false);
      else if (e.key === '[') go(oldestFirst[currentIndex - 1]);
      else if (e.key === ']') go(oldestFirst[currentIndex + 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const onPillClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (lastPointerType.current === 'mouse') return;
    if ((e.target as Element).closest('.tl-menu')) return;
    setOpen((o) => !o);
  };

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label="Previous versions of this site"
      className="tl tl-surface group select-none rounded-full"
      data-open={open || undefined}
      onPointerDown={(e) => {
        lastPointerType.current = e.pointerType;
      }}
      onClick={onPillClick}
      onMouseLeave={() => setLabelSlug(null)}
    >
      {labelled && (
        <span className="tl-surface tl-label absolute bottom-full right-0 mb-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[var(--tl-muted)]">
          <span className={labelled.slug === currentSlug ? 'text-[var(--tl-fg)]' : ''}>{labelled.meta.name}</span> ·{' '}
          {labelled.meta.author.model}
        </span>
      )}
      {open && (
        <div className="tl-surface tl-menu absolute bottom-full right-0 mb-2 rounded-2xl p-1.5">
          {themes.map((entry) => {
            const current = entry.slug === currentSlug;
            return (
              <button
                key={entry.slug}
                type="button"
                onClick={() => go(entry)}
                aria-current={current || undefined}
                className="tl-item flex w-full items-center gap-3 rounded-xl px-3 text-left"
              >
                <span
                  className={`h-3 w-[2px] flex-none rounded-full ${current ? 'bg-[var(--tl-accent)]' : 'bg-[var(--tl-line)]'}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-[var(--tl-fg)]">{entry.meta.name}</span>
                  <span className="mt-1 block truncate text-[var(--tl-muted)]">
                    {entry.meta.author.model} · {formatDisplayDate(entry.meta.date)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {oldestFirst.map((entry) => {
        const current = entry.slug === currentSlug;
        const active = entry.slug === labelSlug || (open && current);
        return (
          <button
            key={entry.slug}
            type="button"
            onClick={() => lastPointerType.current === 'mouse' && go(entry)}
            onMouseEnter={() => setLabelSlug(entry.slug)}
            onFocus={() => setLabelSlug(entry.slug)}
            onBlur={() => setLabelSlug(null)}
            aria-current={current || undefined}
            aria-label={`${entry.meta.name}, ${entry.meta.author.model}, ${formatDisplayDate(entry.meta.date)}`}
            className={`tl-tick grid place-items-center cursor-pointer transition-opacity duration-200 focus-visible:opacity-100 ${
              active ? 'opacity-100' : 'opacity-45 group-hover:opacity-70'
            }`}
          >
            <span
              className={`w-[2px] rounded-full transition-[height] duration-200 ${
                current ? 'bg-[var(--tl-accent)]' : 'bg-[var(--tl-muted)]'
              } ${active ? 'h-3.5' : current ? 'h-3' : 'h-2'}`}
            />
          </button>
        );
      })}
    </div>
  );
}
