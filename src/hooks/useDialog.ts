import { useEffect, useRef } from 'react';

/**
 * Focuses the first control in a sheet, keeps Tab inside it, and restores
 * focus when the sheet closes.
 */
export function useDialog<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const previous = document.activeElement as HTMLElement | null;

    const focusable = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);

    const first = focusable()[0] ?? root;
    first.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        root.focus({ preventScroll: true });
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const index = active ? items.indexOf(active) : -1;
      if (index === -1) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0]).focus();
        return;
      }
      if (event.shiftKey) {
        if (index === 0) {
          event.preventDefault();
          items[items.length - 1].focus();
        }
      } else if (index === items.length - 1) {
        event.preventDefault();
        items[0].focus();
      }
    };

    // Catch focus that leaves the sheet, such as after a click on the backdrop.
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof Node && root.contains(event.target)) return;
      const first = focusable()[0] ?? root;
      first.focus({ preventScroll: true });
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      if (previous && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  return ref;
}
