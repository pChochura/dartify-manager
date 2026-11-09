'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CollapsibleBannerProps extends React.HTMLAttributes<HTMLDivElement> {
  open?: boolean;
  children: React.ReactNode;
}

/**
 * Standard container that smoothly expands or collapses its content without layout snap.
 * Uses GPU-accelerated CSS grid row interpolation (0fr <-> 1fr) so surrounding content
 * glides smoothly into and out of place.
 */
export function CollapsibleBanner({
  open = true,
  children,
  className,
  ...props
}: CollapsibleBannerProps) {
  return (
    <div
      aria-hidden={!open}
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-safe:transition-all motion-reduce:transition-none',
        open
          ? 'grid-rows-[1fr] opacity-100'
          : 'grid-rows-[0fr] opacity-0 pointer-events-none',
        className
      )}
      {...props}
    >
      <div className="min-h-0 overflow-hidden">
        {children}
      </div>
    </div>
  );
}
