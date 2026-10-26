'use client';

import React, { useRef } from 'react';
import { useTvAutoScroll } from './useTvAutoScroll';
import { cn } from '@/lib/utils';

/**
 * TV viewport container providing 1:1 crisp typography, responsive bounds,
 * and pause-aware auto-scroll when content exceeds screen height.
 */
export function AutoFitContainer({
  children,
  className = '',
  autoScroll = true,
}: {
  children: React.ReactNode;
  className?: string;
  minimumScale?: number;
  autoScroll?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useTvAutoScroll(containerRef, { enabled: autoScroll });

  return (
    <div
      ref={containerRef}
      className={cn(
        'w-full h-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden stylized-scrollbar flex flex-col items-center select-none',
        className
      )}
    >
      <div className="w-full min-h-full flex flex-col items-center shrink-0">
        {children}
      </div>
    </div>
  );
}
