import { useEffect } from 'react';

/** Opens one expandable row at a time from hover or keyboard focus, marking it
 *  with `data-open`. When a row opens below a taller open row, closing that row
 *  shifts the new one up under a still cursor; the new row gets a `--hold`
 *  height (the size of that shift) that themes render as an invisible hit area
 *  beneath it, so the cursor stays inside while the layout settles. */
export const useHoverAccordion = (rowSelector: string, detailSelector: string) => {
  useEffect(() => {
    let open: HTMLElement | null = null;

    const contentHeight = (row: HTMLElement) =>
      row.querySelector(detailSelector)?.firstElementChild?.scrollHeight ?? 0;

    const set = (next: HTMLElement | null) => {
      if (next === open) return;
      const below = open && next && open.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING;
      const hold = below && open && next ? Math.max(0, contentHeight(open) - contentHeight(next)) : 0;
      if (open) {
        delete open.dataset.open;
        open.style.removeProperty('--hold');
      }
      if (next) {
        next.dataset.open = '';
        next.style.setProperty('--hold', `${hold + 8}px`);
      }
      open = next;
    };

    const rowFor = (target: EventTarget | null) => {
      const row = (target as Element | null)?.closest?.<HTMLElement>(rowSelector) ?? null;
      return row?.querySelector(detailSelector) ? row : null;
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') set(rowFor(e.target));
    };
    const onFocusIn = (e: FocusEvent) => set(rowFor(e.target));
    const onLeave = () => set(null);

    document.addEventListener('pointerover', onOver);
    document.addEventListener('focusin', onFocusIn);
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('focusin', onFocusIn);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      set(null);
    };
  }, [rowSelector, detailSelector]);
};
