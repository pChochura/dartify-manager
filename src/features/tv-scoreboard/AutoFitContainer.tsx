'use client';

import React, { useEffect, useRef } from 'react';

/** Scales its content down to fit the available space so nothing is ever cut off on the TV. */
export function AutoFitContainer({
  children,
  className = '',
  minimumScale = 0.65,
}: {
  children: React.ReactNode;
  className?: string;
  minimumScale?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      const content = contentRef.current;
      if (!container || !content) return;

      // Temporarily remove transform to measure actual unscaled dimensions
      content.style.transform = 'none';
      content.style.width = '100%';

      const availableW = container.clientWidth;
      const availableH = container.clientHeight;
      const contentW = content.scrollWidth;
      const contentH = content.scrollHeight;

      if (availableW > 60 && availableH > 60 && (contentH > availableH || contentW > availableW)) {
        const scaleW = availableW / contentW;
        const scaleH = availableH / contentH;
        // Scale to fit both dimensions
        const fitScale = Math.min(1, scaleW, scaleH);
        const clampedScale = Math.max(minimumScale, fitScale);

        content.style.transform = `scale(${clampedScale})`;
        content.style.transformOrigin = 'top center';
        if (clampedScale < 1) {
          content.style.width = `${100 / clampedScale}%`;
        }
      } else {
        content.style.transform = 'none';
        content.style.width = '100%';
      }
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    if (containerRef.current) ro.observe(containerRef.current);
    if (contentRef.current) ro.observe(contentRef.current);
    window.addEventListener('resize', handleResize);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [minimumScale]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden stylized-scrollbar flex flex-col items-center ${className}`}
    >
      <div
        ref={contentRef}
        className="w-full flex flex-col items-center transition-transform duration-150"
      >
        {children}
      </div>
    </div>
  );
}
