import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { themes, formatDisplayDate, type ThemeEntry } from '@/themes/manifest';

const SWIPE_STEP_PX = 28;
const SWIPE_THRESHOLD_PX = 8;
const TAP_LABEL_MS = 1600;

const oldestFirst = [...themes].reverse();

type Swipe = { pointerId: number; startX: number; startIndex: number; moved: boolean };

export default function Timeline({ currentSlug }: { currentSlug: string }) {
  const [labelSlug, setLabelSlug] = useState<string | null>(null);
  const swipe = useRef<Swipe | null>(null);
  const lastPointerType = useRef<string>('mouse');
  const tapTimer = useRef<number>(undefined);

  const currentIndex = Math.max(0, oldestFirst.findIndex((t) => t.slug === currentSlug));
  const labelled = oldestFirst.find((t) => t.slug === labelSlug);

  const go = (entry: ThemeEntry | undefined) => {
    setLabelSlug(null);
    if (entry && entry.slug !== currentSlug) window.__themeRoot?.swap(entry.slug);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === '[') go(oldestFirst[currentIndex - 1]);
      else if (e.key === ']') go(oldestFirst[currentIndex + 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => () => window.clearTimeout(tapTimer.current), []);

  const swipeIndex = (s: Swipe, clientX: number) =>
    Math.min(oldestFirst.length - 1, Math.max(0, s.startIndex + Math.round((clientX - s.startX) / SWIPE_STEP_PX)));

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    lastPointerType.current = e.pointerType;
    if (e.pointerType === 'mouse') return;
    window.clearTimeout(tapTimer.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    swipe.current = { pointerId: e.pointerId, startX: e.clientX, startIndex: currentIndex, moved: false };
    setLabelSlug(currentSlug);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.pointerId !== e.pointerId) return;
    if (Math.abs(e.clientX - s.startX) >= SWIPE_THRESHOLD_PX) s.moved = true;
    if (s.moved) setLabelSlug(oldestFirst[swipeIndex(s, e.clientX)].slug);
  };

  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.pointerId !== e.pointerId) return;
    swipe.current = null;
    if (e.type === 'pointerup' && s.moved) {
      go(oldestFirst[swipeIndex(s, e.clientX)]);
      return;
    }
    tapTimer.current = window.setTimeout(() => setLabelSlug(null), TAP_LABEL_MS);
  };

  return (
    <div
      role="group"
      aria-label="Previous versions of this site"
      className="tl tl-surface group touch-none select-none rounded-full"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onMouseLeave={() => setLabelSlug(null)}
    >
      {labelled && (
        <span className="tl-surface tl-label absolute bottom-full right-0 mb-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[var(--tl-muted)]">
          <span className={labelled.slug === currentSlug ? 'text-[var(--tl-fg)]' : ''}>{labelled.meta.name}</span> ·{' '}
          {labelled.meta.author.model}
        </span>
      )}
      {oldestFirst.map((entry) => {
        const current = entry.slug === currentSlug;
        const active = entry.slug === labelSlug;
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
            className={`h-7 px-[2.5px] grid place-items-center cursor-pointer transition-opacity duration-200 focus-visible:opacity-100 ${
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
