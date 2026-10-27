/**
 * Locks page scrolling while an overlay is open and returns the unlock function.
 *
 * The lock is applied to <html>, not <body>: html uses `overflow-x: clip`, so a
 * body overflow no longer propagates to the viewport. Locking body would turn it
 * into a scroll container and detach sticky headers from the viewport.
 */
export function lockPageScroll(): () => void {
  const root = document.documentElement;
  const original = root.style.overflow;
  root.style.overflow = 'hidden';
  return () => {
    root.style.overflow = original;
  };
}
