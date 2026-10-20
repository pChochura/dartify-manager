'use client';

import React, { useEffect, useRef } from 'react';
import { useTvAutoScroll } from './useTvAutoScroll';

/** Scales its content down to fit the available space and auto-scrolls indefinitely if still overflowing on TV screens. */
export function AutoFitContainer({
  children,
  className = '',
  minimumScale = 0.65,
  autoScroll = true,
}: {
  children: React.ReactNode;
  className?: string;
  minimumScale?: number;
  autoScroll?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useTvAutoScroll(containerRef, { enabled: autoScroll });

  useEffect(() => {
    let rafId: number | null = null;
    let isAdjusting = false;

    const handleResize = () => {
      if (isAdjusting) return;
      const container = containerRef.current;
      const content = contentRef.current;
      if (!container || !content) return;

      isAdjusting = true;
      try {
        // Temporarily reset transform to measure unscaled dimensions
        content.style.transform = 'none';
        content.style.width = '100%';
        content.style.marginBottom = '0px';

        const availableW = container.clientWidth;
        const availableH = container.clientHeight;
        const contentW = content.scrollWidth;
        const contentH = content.scrollHeight;

        if (availableW > 60 && availableH > 60 && (contentH > availableH || contentW > availableW)) {
          const scaleW = availableW / contentW;
          const scaleH = availableH / contentH;
          // When autoScroll is enabled, fit to width (scaleW) and let vertical height scroll naturally!
          const fitScale = autoScroll ? Math.min(1, scaleW) : Math.min(1, scaleW, scaleH);
          const clampedScale = Math.max(minimumScale, fitScale);

          content.style.transform = `scale(${clampedScale})`;
          content.style.transformOrigin = 'top center';
          if (clampedScale < 1) {
            content.style.width = `${100 / clampedScale}%`;
            // Compensate height difference caused by CSS transform
            const heightDiff = contentH * (1 - clampedScale);
            content.style.marginBottom = `-${heightDiff}px`;
          }

          // In autoScroll mode, always allow container to scroll vertically if scaled content exceeds viewport
          const scaledH = contentH * clampedScale;
          const fitsInView = scaledH <= availableH + 2;
          container.style.overflowY = autoScroll ? 'auto' : fitsInView ? 'hidden' : 'auto';
        } else {
          content.style.transform = 'none';
          content.style.width = '100%';
          content.style.marginBottom = '0px';
          container.style.overflowY = autoScroll ? 'auto' : 'hidden';
        }
      } finally {
        rafId = requestAnimationFrame(() => {
          isAdjusting = false;
        });
      }
    };

    const scheduledResize = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(handleResize);
    };

    handleResize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(scheduledResize);
      ro.observe(containerRef.current);
    }
    window.addEventListener('resize', scheduledResize);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', scheduledResize);
    };
  }, [minimumScale, autoScroll]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full flex-1 min-h-0 ${
        autoScroll ? 'overflow-y-auto no-scrollbar' : 'overflow-y-hidden stylized-scrollbar'
      } overflow-x-hidden flex flex-col items-center ${className}`}
    >
      <div
        ref={contentRef}
        className="w-full flex flex-col items-center transition-transform duration-300 ease-out"
      >
        {children}
      </div>
    </div>
  );
}
