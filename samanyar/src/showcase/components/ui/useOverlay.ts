import { useLayoutEffect, useRef } from 'react';

const layers: HTMLElement[] = [];
let overflow = '';
let origin: HTMLElement | null = null;

export function useOverlay(open: boolean, close: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  const latest = useRef(close);
  useLayoutEffect(() => { latest.current = close; });
  useLayoutEffect(() => {
    const node = panel.current;
    if (!open || !node) return;
    const previous = document.activeElement as HTMLElement | null;
    if (!layers.length) {
      origin ??= previous;
      overflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    layers.push(node);
    const focusable = () => Array.from(node.querySelectorAll<HTMLElement>(
      'a[href],button,input,textarea,select,[tabindex],[contenteditable=true]'
    )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    if (!node.contains(previous)) (focusable()[0] ?? node).focus({preventScroll:true});
    function keyboard(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || layers.at(-1) !== node) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        latest.current();
      } else if (e.key === 'Tab') {
        const items = focusable();
        const index = items.indexOf(document.activeElement as HTMLElement);
        if (index < 0 || index === (e.shiftKey ? 0 : items.length - 1)) {
          e.preventDefault();
          (items[e.shiftKey ? items.length - 1 : 0] ?? node).focus();
        }
      }
    }
    window.addEventListener('keydown', keyboard);
    return () => {
      window.removeEventListener('keydown', keyboard);
      const top = layers.at(-1) === node;
      layers.splice(layers.indexOf(node), 1);
      const under = layers.at(-1);
      if (!under) {
        document.body.style.overflow = overflow;
        const target = origin;
        queueMicrotask(() => {
          if (layers.length) return;
          origin = null;
          if (target?.isConnected) target.focus({preventScroll:true});
        });
      } else if (top) {
        queueMicrotask(() => {
          if (layers.at(-1) === under)
            (previous && under.contains(previous) ? previous : under).focus({preventScroll:true});
        });
      }
    };
  }, [open]);
  return panel;
}
