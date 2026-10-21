'use client';

import { useEffect } from 'react';

/**
 * Manages the focus modality on the document root (pointer vs keyboard).
 * When user interacts via mouse/touch, sets data-focus-method="pointer" so focus rings are hidden.
 * When user navigates via keyboard (Tab / Arrow keys), sets data-focus-method="keyboard" so focus rings are shown.
 */
export function FocusModalityManager() {
  useEffect(() => {
    // Default to pointer on page load
    document.documentElement.setAttribute('data-focus-method', 'pointer');

    const handlePointerDown = () => {
      document.documentElement.setAttribute('data-focus-method', 'pointer');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Tab' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        document.documentElement.setAttribute('data-focus-method', 'keyboard');
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: true });
    window.addEventListener('mousedown', handlePointerDown, { capture: true, passive: true });
    window.addEventListener('touchstart', handlePointerDown, { capture: true, passive: true });
    window.addEventListener('keydown', handleKeyDown, { capture: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('mousedown', handlePointerDown, { capture: true });
      window.removeEventListener('touchstart', handlePointerDown, { capture: true });
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, []);

  return null;
}
